"""웹과 설치형 앱이 사용하는 설정·스킬 API입니다."""
import json
import math
import os
import re
import shutil
from pathlib import Path
from uuid import uuid4

import pymysql
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .auth import ORIGIN, auth, current_user, public_user
from .account_names import NameCheck, account_name, duplicate_field, name_available
from .db import MEDIA, ROOT, database

app = FastAPI(title="KKADDAK")
api = APIRouter(prefix="/api")
api.include_router(auth)
DIST = ROOT / "dist"
ALLOWED = {
    "video": {".mp4": "video/mp4", ".webm": "video/webm"},
    "audio": {".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
              ".m4a": "audio/mp4", ".aac": "audio/aac", ".webm": "audio/webm"},
    "avatar": {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"},
}
LIMITS = {"video": 32 * 1024**2, "audio": 12 * 1024**2, "avatar": 4 * 1024**2}
SIGNATURES = {
    ".png": lambda b: b.startswith(b"\x89PNG\r\n\x1a\n"),
    ".jpg": lambda b: b.startswith(b"\xff\xd8\xff"),
    ".jpeg": lambda b: b.startswith(b"\xff\xd8\xff"),
    ".webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
    ".wav": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WAVE",
    ".mp4": lambda b: b[4:8] == b"ftyp",
    ".m4a": lambda b: b[4:8] == b"ftyp",
    ".webm": lambda b: b.startswith(b"\x1a\x45\xdf\xa3"),
    ".ogg": lambda b: b.startswith(b"OggS"),
    ".aac": lambda b: b.startswith(b"ID3") or (len(b) > 1 and b[0] == 255 and b[1] & 0xF6 == 0xF0),
    ".mp3": lambda b: b.startswith(b"ID3") or (len(b) > 1 and b[0] == 255 and b[1] & 0xe0 == 0xe0),
}


@app.middleware("http")
async def api_headers(request: Request, next_handler):
    """계정 API의 교차 사이트 쓰기를 차단하고 응답 캐시를 금지합니다."""
    if request.url.path.startswith("/api/"):
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            origin = request.headers.get("origin")
            local = ORIGIN in {"http://localhost:5173", "http://127.0.0.1:5173"}
            allowed = origin == ORIGIN or (local and origin in {"http://localhost:5173", "http://127.0.0.1:5173"})
            if (origin and not allowed) or request.headers.get("sec-fetch-site") == "cross-site":
                return JSONResponse({"detail": "이 주소에서는 요청할 수 없어요."}, status_code=403)
            size = request.headers.get("content-length")
            if size and (not size.isdecimal() or int(size) > 46 * 1024**2):
                return JSONResponse({"detail": "업로드가 너무 커요."}, status_code=413)
        response = await next_handler(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
    return await next_handler(request)


@app.exception_handler(pymysql.err.OperationalError)
def unavailable(request, error):
    return JSONResponse({"detail": "MySQL에 연결할 수 없어요. 서버 설정을 확인해주세요."}, status_code=503)


def media_values(kind: str, upload: UploadFile):
    """허용 확장자, 파일 시그니처, 실제 크기를 확인합니다."""
    filename = Path((upload.filename or "").replace("\\", "/")).name[:255]
    ext = Path(filename).suffix.lower()
    mime = ALLOWED[kind].get(ext)
    signature = upload.file.read(16)
    upload.file.seek(0, 2)
    size = upload.file.tell()
    upload.file.seek(0)
    if not mime or not SIGNATURES[ext](signature):
        raise HTTPException(415, "지원하는 파일 형식을 확인해주세요.")
    if not 0 < size <= LIMITS[kind]:
        raise HTTPException(413, f"파일은 {LIMITS[kind] // 1024**2}MB 이하로 등록해주세요.")
    return filename, mime, size


def store_asset(cursor, owner: str, kind: str, upload: UploadFile, created: list[Path], duration=None):
    """파일을 저장한 뒤 같은 DB 트랜잭션에 파일 정보를 기록합니다."""
    filename, mime, size = media_values(kind, upload)
    asset_id = str(uuid4())
    MEDIA.mkdir(parents=True, exist_ok=True)
    path = MEDIA / asset_id
    with path.open("xb") as destination:
        created.append(path)
        shutil.copyfileobj(upload.file, destination)
    cursor.execute("INSERT INTO media_assets (id,owner_id,kind,filename,mime,byte_size,duration_seconds) "
                   "VALUES (%s,%s,%s,%s,%s,%s,%s)", (asset_id, owner, kind, filename, mime, size, duration))
    return asset_id


def detach_asset(cursor, owner: str, asset: str | None):
    """다른 스킬이 쓰지 않는 파일의 DB 행을 잠근 사용자 범위에서 해제합니다."""
    if not asset:
        return None
    cursor.execute("DELETE FROM media_assets WHERE id=%s AND owner_id=%s "
                   "AND NOT EXISTS (SELECT 1 FROM skills WHERE owner_id=%s AND (video_id=%s OR audio_id=%s))",
                   (asset, owner, owner, asset, asset))
    return asset if cursor.rowcount else None


def cleanup(paths):
    for path in paths:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            # 커밋 결과는 유효하므로 운영 로그로 정리 실패를 전달합니다.
            import logging
            logging.getLogger(__name__).warning("미디어 파일 정리 실패: %s", path.name)


@api.get("/health")
def health():
    return {"service": "KKADDAK"}


def mac_installer(arch: str) -> Path:
    """허용한 두 아키텍처의 고정된 설치 파일만 배포한다."""
    if arch not in {"arm64", "x64"}:
        raise HTTPException(404, "지원하지 않는 Mac 기종이에요.")
    return ROOT / "apps/desktop/release" / f"KKADDAK-mac-{arch}.dmg"


@api.get("/download/mac/{arch}")
def download_mac(arch: str):
    path = mac_installer(arch)
    if not path.is_file():
        raise HTTPException(404, "Mac 설치 파일이 아직 등록되지 않았어요.")
    return FileResponse(path, filename=path.name, media_type="application/x-apple-diskimage")


@api.get("/download/status")
def installer_status():
    path = Path(os.getenv("KKADDAK_INSTALLER_PATH", str(ROOT / "apps/desktop/release/KKADDAK-Setup.exe")))
    return {"available": path.is_file(), "mac": {arch: mac_installer(arch).is_file() for arch in ("arm64", "x64")}}


@api.get("/download/windows")
def installer():
    path = Path(os.getenv("KKADDAK_INSTALLER_PATH", str(ROOT / "apps/desktop/release/KKADDAK-Setup.exe")))
    if not path.is_file():
        raise HTTPException(404, "설치 파일이 아직 등록되지 않았어요.")
    return FileResponse(path, filename="KKADDAK-Setup.exe", media_type="application/octet-stream")


@api.get("/media/{asset_id}")
def media(asset_id: str, user=Depends(current_user)):
    with database() as cursor:
        cursor.execute("SELECT id, filename, mime FROM media_assets WHERE id=%s AND owner_id=%s", (asset_id, user["id"]))
        asset = cursor.fetchone()
    if not asset or not (MEDIA / asset["id"]).is_file():
        raise HTTPException(404, "파일을 찾을 수 없어요.")
    return FileResponse(MEDIA / asset["id"], media_type=asset["mime"], filename=asset["filename"], content_disposition_type="inline")


@api.post("/profile/nickname-availability")
def profile_availability(data: NameCheck, user=Depends(current_user)):
    """저장된 내 닉네임은 프로필에서 계속 사용할 수 있다."""
    if data.field != "nickname":
        raise HTTPException(422, "닉네임만 변경할 수 있어요.")
    with database() as cursor:
        return {"available": name_available(cursor, data, user["id"])}


@api.patch("/profile")
def profile(nickname: str = Form(..., min_length=2, max_length=30), avatar: UploadFile | None = File(None),
            user=Depends(current_user)):
    name = account_name("nickname", nickname)
    created = []
    stale = None
    try:
        with database() as cursor:
            cursor.execute("SELECT * FROM users WHERE id=%s FOR UPDATE", (user["id"],))
            locked = cursor.fetchone()
            avatar_id = store_asset(cursor, user["id"], "avatar", avatar, created) if avatar else locked["avatar_id"]
            cursor.execute("UPDATE users SET nickname=%s,avatar_id=%s WHERE id=%s", (name, avatar_id, user["id"]))
            if avatar:
                stale = detach_asset(cursor, user["id"], locked["avatar_id"])
    except pymysql.err.IntegrityError as error:
        cleanup(created)
        if duplicate_field(error) == "닉네임":
            raise HTTPException(409, "이미 사용 중인 닉네임입니다.") from error
        raise
    except BaseException:
        cleanup(created)
        raise
    if stale:
        cleanup([MEDIA / stale])
    return public_user({**user, "nickname": name, "avatar_id": avatar_id})


class Preferences(BaseModel):
    settings: dict
    bindings: list[dict] = Field(max_length=150)


@api.get("/settings")
def read_settings(user=Depends(current_user)):
    with database() as cursor:
        cursor.execute("SELECT data FROM user_settings WHERE user_id=%s", (user["id"],))
        item = cursor.fetchone()
    return json.loads(item["data"]) if item else None


@api.put("/settings", status_code=204)
def save_settings(data: Preferences, user=Depends(current_user)):
    payload = data.model_dump_json()
    if len(payload) > 100000:
        raise HTTPException(413, "설정 데이터가 너무 커요.")
    with database() as cursor:
        cursor.execute("INSERT INTO user_settings VALUES (%s,%s) ON DUPLICATE KEY UPDATE data=%s",
                       (user["id"], payload, payload))


class SkillForm(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    name: str = Field(min_length=1, max_length=40)
    gesture: str = Field(pattern="^(victory|hook|point|fist|palm|pinch|gojo)$")
    displayMode: str = Field(pattern="^(original|fullscreen|contain|corner|translucent)$")
    volume: int = Field(default=100, ge=0, le=150)
    scrollFallback: bool = False
    videoId: str | None = Field(default=None, max_length=36)
    audioId: str | None = Field(default=None, max_length=36)
    start: float | None = Field(default=None, ge=0)
    end: float | None = Field(default=None, gt=0)
    duration: float | None = Field(default=None, gt=0)


def skill_json(row):
    return dict(id=row["id"], name=row["name"], gesture=row["gesture"], displayMode=row["display_mode"], volume=row["volume"],
                scrollFallback=row["gesture"] == "gojo" and bool(row["scroll_fallback"]),
                videoId=row["video_id"], audioId=row["audio_id"], videoName=row["video_name"], audioName=row["audio_name"],
                videoClip={"start": row["clip_start"], "end": row["clip_end"]} if row["clip_end"] is not None else None)


SKILL_SELECT = ("SELECT s.*, v.filename AS video_name, a.filename AS audio_name FROM skills s "
                "LEFT JOIN media_assets v ON s.video_id=v.id LEFT JOIN media_assets a ON s.audio_id=a.id ")


@api.get("/skills")
def list_skills(user=Depends(current_user)):
    with database() as cursor:
        cursor.execute(SKILL_SELECT + "WHERE s.owner_id=%s ORDER BY s.name,s.id", (user["id"],))
        return [skill_json(row) for row in cursor.fetchall()]


@api.put("/skills/{skill_id}")
def upsert_skill(skill_id: str, metadata: str = Form(..., max_length=4096),
                 video: UploadFile | None = File(None), audio: UploadFile | None = File(None),
                 user=Depends(current_user)):
    if not re.fullmatch(r"[\w-]{1,36}", skill_id, flags=re.ASCII):
        raise HTTPException(422, "올바른 스킬 ID가 아니에요.")
    try:
        info = SkillForm.model_validate_json(metadata)
    except ValidationError as error:
        raise HTTPException(422, "스킬 설정을 확인해주세요.") from error
    if not info.name.strip() or not (video or audio or info.videoId or info.audioId):
        raise HTTPException(422, "스킬 이름과 영상 또는 음향이 필요해요.")
    if ((info.start is None) != (info.end is None) or
            (info.end is not None and (info.end <= info.start or (info.duration and not math.isfinite(info.duration))))):
        raise HTTPException(422, "재생 구간을 확인해주세요.")
    owner, created, stale = user["id"], [], []
    try:
        with database() as cursor:
            cursor.execute("SELECT id FROM users WHERE id=%s FOR UPDATE", (owner,))
            cursor.execute("SELECT * FROM skills WHERE owner_id=%s AND id=%s", (owner, skill_id))
            old = cursor.fetchone() or {}
            video_id = store_asset(cursor, owner, "video", video, created, info.duration) if video else info.videoId
            audio_id = store_asset(cursor, owner, "audio", audio, created) if audio else info.audioId
            if (info.videoId and info.videoId != old.get("video_id")) or (info.audioId and info.audioId != old.get("audio_id")):
                raise HTTPException(403, "이 스킬에 저장된 파일만 다시 연결할 수 있어요.")
            end = info.end
            if video_id:
                cursor.execute("SELECT duration_seconds FROM media_assets WHERE id=%s", (video_id,))
                duration = cursor.fetchone()["duration_seconds"]
                if duration and end and end > duration + .05:
                    raise HTTPException(422, "영상 길이 안에서 재생 구간을 선택해주세요.")
            if not video_id and end:
                raise HTTPException(422, "영상이 있는 경우에만 재생 구간을 저장할 수 있어요.")
            args = (info.name.strip(), info.gesture, info.displayMode, video_id, audio_id, info.start, end, info.volume,
                    info.gesture == "gojo" and info.scrollFallback)
            if old:
                cursor.execute("UPDATE skills SET name=%s,gesture=%s,display_mode=%s,video_id=%s,audio_id=%s,"
                               "clip_start=%s,clip_end=%s,volume=%s,scroll_fallback=%s WHERE owner_id=%s AND id=%s", (*args, owner, skill_id))
            else:
                cursor.execute("INSERT INTO skills (id,owner_id,name,gesture,display_mode,video_id,audio_id,clip_start,clip_end,volume,scroll_fallback) "
                               "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", (skill_id, owner, *args))
            for previous, current in ((old.get("video_id"), video_id), (old.get("audio_id"), audio_id)):
                if previous != current and (detached := detach_asset(cursor, owner, previous)):
                    stale.append(MEDIA / detached)
            cursor.execute(SKILL_SELECT + "WHERE s.owner_id=%s AND s.id=%s", (owner, skill_id))
            result = skill_json(cursor.fetchone())
    except pymysql.err.IntegrityError as error:
        cleanup(created)
        raise HTTPException(409, "이 제스처는 이미 다른 스킬에 연결돼 있어요.") from error
    except BaseException:
        cleanup(created)
        raise
    cleanup(stale)
    return result


@api.delete("/skills/{skill_id}", status_code=204)
def remove_skill(skill_id: str, user=Depends(current_user)):
    owner, stale = user["id"], []
    with database() as cursor:
        cursor.execute("SELECT id FROM users WHERE id=%s FOR UPDATE", (owner,))
        cursor.execute("SELECT video_id,audio_id FROM skills WHERE owner_id=%s AND id=%s", (owner, skill_id))
        item = cursor.fetchone()
        if item:
            cursor.execute("DELETE FROM skills WHERE owner_id=%s AND id=%s", (owner, skill_id))
            for asset in item.values():
                if detached := detach_asset(cursor, owner, asset):
                    stale.append(MEDIA / detached)
    cleanup(stale)


app.include_router(api)
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="web")
