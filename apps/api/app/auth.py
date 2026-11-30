"""비밀번호, 세션, Google 로그인과 이메일 계정 복구를 처리합니다."""
import hashlib
import hmac
import logging
import os
import re
import secrets
import smtplib
import threading
from collections import deque
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from time import monotonic
from urllib.parse import urlencode
from uuid import uuid4

import httpx
import pymysql
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2.id_token import verify_oauth2_token
from pydantic import BaseModel, Field

from .account_names import NameCheck, account_name, duplicate_field, name_available
from .db import database

auth = APIRouter(prefix="/auth")
ORIGIN = os.getenv("APP_ORIGIN", "http://localhost:5173").rstrip("/")
SECURE = os.getenv("SESSION_SECURE", str(int(ORIGIN.startswith("https://")))) == "1"
GOOGLE_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
SMTP = os.getenv("SMTP_HOST", "")
SESSION = "kkaddak_session"
log = logging.getLogger(__name__)
attempts: dict[str, deque[float]] = {}
attempt_lock = threading.Lock()


def rate_limit(request: Request, bucket: str, limit: int):
    """같은 주소에서 보내는 로그인·메일 요청의 순간적인 반복을 제한합니다."""
    key = f"{bucket}:{request.client.host if request.client else 'unknown'}"
    now = monotonic()
    with attempt_lock:
        if len(attempts) >= 10000:
            for entry in tuple(attempts):
                if attempts[entry][-1] < now - 600:
                    del attempts[entry]
        if len(attempts) >= 10000 and key not in attempts:
            raise HTTPException(429, "잠시 후 다시 시도해주세요.")
        queue = attempts.setdefault(key, deque())
        while queue and queue[0] < now - 600:
            queue.popleft()
        if len(queue) >= limit:
            raise HTTPException(429, "시도 횟수가 많아요. 잠시 후 다시 시도해주세요.")
        queue.append(now)


def utc_after(**delta):
    return datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(**delta)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(password: str, salt=None) -> str:
    """개별 무작위 salt와 scrypt 해시를 저장합니다."""
    salt = salt or secrets.token_bytes(16)
    key = hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=96 * 1024**2)
    return f"{salt.hex()}:{key.hex()}"


DUMMY_HASH = hash_password("invalid-account-reference")


def check_password(password: str, encoded: str) -> bool:
    actual = hash_password(password, bytes.fromhex(encoded.split(":")[0]))
    return hmac.compare_digest(actual, encoded)


def public_user(user: dict) -> dict:
    return {key: user[key] for key in ("id", "username", "email", "nickname", "avatar_id")}


def current_user(request: Request) -> dict:
    token = request.cookies.get(SESSION, "")
    if not token:
        raise HTTPException(401, "로그인이 필요해요.")
    with database() as cursor:
        cursor.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id "
            "WHERE s.token_hash=%s AND s.expires_at>UTC_TIMESTAMP()", (digest(token),)
        )
        user = cursor.fetchone()
    if not user:
        raise HTTPException(401, "다시 로그인해주세요.")
    return user


def make_session(response: Response, user_id: str, previous_token=""):
    """세션 원문은 HttpOnly 쿠키에 두고 서버에는 해시만 보관합니다."""
    token = secrets.token_urlsafe(32)
    with database() as cursor:
        cursor.execute("DELETE FROM sessions WHERE expires_at<=UTC_TIMESTAMP()")
        if previous_token:
            cursor.execute("DELETE FROM sessions WHERE token_hash=%s", (digest(previous_token),))
        cursor.execute("INSERT INTO sessions VALUES (%s,%s,%s)", (digest(token), user_id, utc_after(days=7)))
    response.set_cookie(SESSION, token, max_age=604800, secure=SECURE, httponly=True, samesite="lax")


class Signup(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_]{4,40}$")
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)
    nickname: str = Field(min_length=2, max_length=30)
    password: str = Field(min_length=8, max_length=128)


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=128)


class Recovery(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)


class Reset(BaseModel):
    token: str = Field(min_length=32, max_length=96)
    password: str = Field(min_length=8, max_length=128)


@auth.get("/options")
def options():
    return {"google": bool(GOOGLE_ID and GOOGLE_SECRET), "mail": bool(SMTP)}


@auth.post("/availability")
def availability(data: NameCheck, request: Request):
    """회원가입 양식에서 아이디 또는 닉네임 한 개의 사용 가능 여부를 확인한다."""
    rate_limit(request, "name-check", 90)
    with database() as cursor:
        return {"available": name_available(cursor, data)}


@auth.post("/signup", status_code=201)
def signup(data: Signup, request: Request, response: Response):
    rate_limit(request, "signup", 8)
    user = dict(id=str(uuid4()), username=account_name("username", data.username), email=data.email.lower(),
                nickname=account_name("nickname", data.nickname), avatar_id=None)
    try:
        with database() as cursor:
            cursor.execute("INSERT INTO users (id,username,email,nickname,password_hash) VALUES (%s,%s,%s,%s,%s)",
                           (user["id"], user["username"], user["email"], user["nickname"], hash_password(data.password)))
    except pymysql.err.IntegrityError as error:
        field = duplicate_field(error)
        if field:
            raise HTTPException(409, f"이미 사용 중인 {field}입니다.") from error
        raise
    make_session(response, user["id"], request.cookies.get(SESSION, ""))
    return public_user(user)


@auth.post("/login")
def login(data: Login, request: Request, response: Response):
    rate_limit(request, "login", 15)
    with database() as cursor:
        cursor.execute("SELECT * FROM users WHERE username=%s", (data.username.lower(),))
        user = cursor.fetchone()
    encoded = user["password_hash"] if user and user["password_hash"] else DUMMY_HASH
    if not check_password(data.password, encoded) or not user or not user["password_hash"]:
        raise HTTPException(401, "아이디나 비밀번호를 확인해주세요.")
    make_session(response, user["id"], request.cookies.get(SESSION, ""))
    return public_user(user)


@auth.get("/me")
def me(user=Depends(current_user)):
    return public_user(user)


@auth.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    if token := request.cookies.get(SESSION):
        with database() as cursor:
            cursor.execute("DELETE FROM sessions WHERE token_hash=%s", (digest(token),))
    response.delete_cookie(SESSION, secure=SECURE, httponly=True, samesite="lax")


def send_recovery(address: str, subject: str, body: str):
    """복구용 메일을 SMTP로 전송하고 주소나 토큰은 로그에 남기지 않습니다."""
    message = EmailMessage()
    message["From"] = os.getenv("SMTP_FROM") or os.getenv("SMTP_USER", "")
    message["To"] = address
    message["Subject"] = subject
    message.set_content(body)
    try:
        port = int(os.getenv("SMTP_PORT", "587"))
        transport = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
        with transport(SMTP, port, timeout=12) as server:
            if port != 465:
                server.starttls()
            if login_name := os.getenv("SMTP_USER"):
                server.login(login_name, os.getenv("SMTP_PASSWORD", ""))
            server.send_message(message)
    except (OSError, smtplib.SMTPException):
        log.warning("까딱 계정 복구 메일 전송 실패")


@auth.post("/recover/{kind}", status_code=202)
def recover(kind: str, data: Recovery, request: Request, tasks: BackgroundTasks):
    if kind not in {"username", "password"}:
        raise HTTPException(404)
    if not SMTP:
        raise HTTPException(503, "계정 복구 메일 서비스가 아직 연결되지 않았어요.")
    rate_limit(request, "recovery", 5)
    with database() as cursor:
        cursor.execute("SELECT id, username, password_hash FROM users WHERE email=%s FOR UPDATE", (data.email.lower(),))
        user = cursor.fetchone()
        if user and kind == "username":
            tasks.add_task(send_recovery, data.email, "까딱 아이디 찾기", f"가입하신 아이디는 {user['username']}입니다.")
        if user and kind == "password" and user["password_hash"]:
            token = secrets.token_urlsafe(32)
            cursor.execute("DELETE FROM password_resets WHERE user_id=%s OR expires_at<=UTC_TIMESTAMP()", (user["id"],))
            cursor.execute("INSERT INTO password_resets VALUES (%s,%s,%s)", (digest(token), user["id"], utc_after(minutes=20)))
            url = f"{ORIGIN}/#reset?{urlencode({'token': token})}"
            tasks.add_task(send_recovery, data.email, "까딱 비밀번호 재설정", f"20분 내에 이 링크를 열어주세요.\n{url}")
    return {"message": "가입 정보와 일치하면 입력한 이메일로 안내를 보냈어요."}


@auth.post("/reset", status_code=204)
def reset(data: Reset, request: Request):
    rate_limit(request, "reset", 8)
    with database() as cursor:
        cursor.execute("SELECT user_id FROM password_resets WHERE token_hash=%s AND expires_at>UTC_TIMESTAMP() FOR UPDATE",
                       (digest(data.token),))
        match = cursor.fetchone()
        if not match:
            raise HTTPException(400, "링크가 만료되었거나 이미 사용됐어요.")
        cursor.execute("UPDATE users SET password_hash=%s WHERE id=%s", (hash_password(data.password), match["user_id"]))
        cursor.execute("DELETE FROM password_resets WHERE token_hash=%s", (digest(data.token),))
        cursor.execute("DELETE FROM sessions WHERE user_id=%s", (match["user_id"],))


@auth.get("/google")
def google_start(desktop: str = ""):
    if not GOOGLE_ID or not GOOGLE_SECRET:
        raise HTTPException(503, "Google 로그인이 아직 연결되지 않았어요.")
    if desktop and not re.fullmatch(r"[0-9a-f]{64}", desktop):
        raise HTTPException(422, "로그인 요청 형식이 올바르지 않아요.")
    state, nonce = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    query = urlencode(dict(client_id=GOOGLE_ID, redirect_uri=f"{ORIGIN}/api/auth/google/callback",
                           response_type="code", scope="openid email profile", state=state, nonce=nonce))
    response = RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{query}")
    response.set_cookie("kkaddak_google", f"{state}.{nonce}.{desktop}", max_age=600, secure=SECURE, httponly=True, samesite="lax")
    return response


@auth.get("/google/callback")
def google_finish(request: Request, code: str = "", state: str = ""):
    expected, nonce, desktop = (request.cookies.get("kkaddak_google", "").split(".") + ["", "", ""])[:3]
    failure = RedirectResponse(f"{ORIGIN}/#login?error=google")
    failure.delete_cookie("kkaddak_google", secure=SECURE, httponly=True, samesite="lax")
    if not GOOGLE_ID or not GOOGLE_SECRET or not code or not nonce or not hmac.compare_digest(state, expected):
        return failure
    try:
        exchange = httpx.post("https://oauth2.googleapis.com/token", data=dict(
            code=code, client_id=GOOGLE_ID, client_secret=GOOGLE_SECRET,
            grant_type="authorization_code", redirect_uri=f"{ORIGIN}/api/auth/google/callback"), timeout=10)
        exchange.raise_for_status()
        claims = verify_oauth2_token(exchange.json()["id_token"], GoogleRequest(), GOOGLE_ID)
        if claims.get("nonce") != nonce or claims.get("email_verified") is not True:
            return failure
        email, subject = claims["email"].lower(), claims["sub"]
        with database() as cursor:
            cursor.execute("SELECT id FROM users WHERE google_subject=%s", (subject,))
            existing = cursor.fetchone()
            if existing:
                user_id = existing["id"]
            else:
                user_id = str(uuid4())
                # Google 표시 이름은 중복될 수 있다. 최초 가입 때만 짧은 접미사를 붙인다.
                base = str(claims.get("name") or "").strip()[:30]
                if len(base) < 2:
                    base = "까딱 사용자"
                nickname = base
                for attempt in range(3):
                    try:
                        cursor.execute(
                            "INSERT INTO users (id,username,email,nickname,google_subject) VALUES (%s,%s,%s,%s,%s)",
                            (user_id, f"google_{user_id[:12].replace('-', '')}", email, nickname, subject),
                        )
                        break
                    except pymysql.err.IntegrityError as error:
                        if duplicate_field(error) != "닉네임" or attempt == 2:
                            raise
                        nickname = f"{base[:23]}_{secrets.token_hex(3)}"
    except (httpx.HTTPError, ValueError, KeyError, pymysql.err.IntegrityError):
        # 기존 비밀번호 계정은 이메일만 같다는 이유로 자동 연결하지 않습니다.
        return failure
    if desktop:
        with database() as cursor:
            cursor.execute("DELETE FROM desktop_signins WHERE expires_at<=UTC_TIMESTAMP()")
            cursor.execute("INSERT IGNORE INTO desktop_signins VALUES (%s,%s,%s)", (desktop,user_id,utc_after(minutes=3)))
        response = RedirectResponse(f"{ORIGIN}/#desktop-linked")
        response.delete_cookie("kkaddak_google", secure=SECURE, httponly=True, samesite="lax")
        return response
    response = RedirectResponse(f"{ORIGIN}/#home")
    response.delete_cookie("kkaddak_google", secure=SECURE, httponly=True, samesite="lax")
    make_session(response, user_id, request.cookies.get(SESSION, ""))
    return response


class DesktopExchange(BaseModel):
    verifier: str = Field(pattern=r"^[0-9a-f]{64}$")


@auth.post("/desktop/exchange")
def desktop_exchange(data: DesktopExchange, request: Request, response: Response):
    """시스템 브라우저에서 완료한 로그인을 원래 앱에서 한 번만 수령합니다."""
    rate_limit(request, "desktop-exchange", 120)
    challenge = digest(data.verifier)
    with database() as cursor:
        cursor.execute("SELECT u.* FROM desktop_signins d JOIN users u ON u.id=d.user_id "
                       "WHERE d.challenge=%s AND d.expires_at>UTC_TIMESTAMP() FOR UPDATE", (challenge,))
        user = cursor.fetchone()
        if not user:
            return JSONResponse({"pending": True}, status_code=202)
        cursor.execute("DELETE FROM desktop_signins WHERE challenge=%s", (challenge,))
    make_session(response, user["id"], request.cookies.get(SESSION, ""))
    return public_user(user)
