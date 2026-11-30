"""가입과 프로필에서 같은 조건으로 사용할 수 있는 계정 이름을 확인한다."""
import re
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field


class NameCheck(BaseModel):
    field: Literal["username", "nickname"]
    value: str = Field(min_length=1, max_length=40)


def account_name(field: str, value: str) -> str:
    """아이디는 소문자로, 닉네임은 앞뒤 공백을 제거한 값으로 검증해 반환한다."""
    if field == "username":
        if not re.fullmatch(r"[a-zA-Z0-9_]{4,40}", value):
            raise HTTPException(422, "아이디는 영문·숫자·밑줄로 4~40자를 입력해주세요.")
        return value.lower()
    value = value.strip()
    if not 2 <= len(value) <= 30:
        raise HTTPException(422, "닉네임은 앞뒤 공백을 빼고 2~30자를 입력해주세요.")
    return value


def name_available(cursor, data: NameCheck, owner=None) -> bool:
    """DB 인덱스와 같은 비교 규칙을 사용하며 프로필 변경 시 본인 레코드는 제외한다."""
    column = "username" if data.field == "username" else "nickname"
    query = f"SELECT 1 FROM users WHERE {column}=%s"
    params = [account_name(column, data.value)]
    if owner is not None:
        query += " AND id<>%s"
        params.append(owner)
    cursor.execute(query + " LIMIT 1", params)
    return cursor.fetchone() is None


def duplicate_field(error) -> str | None:
    """MySQL의 중복 키 오류를 필드명으로 변환한다. 다른 무결성 오류는 호출자가 처리한다."""
    if not error.args or error.args[0] != 1062:
        return None
    key = str(error.args[-1]).rsplit("'", 2)[-2].split(".")[-1] if "'" in str(error.args[-1]) else ""
    return {"uq_users_nickname": "닉네임", "username": "아이디", "email": "이메일"}.get(key)
