"""요청 단위로 MySQL을 연결하고, 실패한 작업은 되돌립니다."""
import os
from contextlib import contextmanager
from pathlib import Path

import pymysql
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / ".env")
MEDIA = Path(os.environ.get("KKADDAK_MEDIA_DIR", str(ROOT / "data" / "media")))


@contextmanager
def database():
    """커서를 제공하고 블록 전체가 성공했을 때만 커밋합니다."""
    options = {
        "host": os.getenv("MYSQL_HOST", "127.0.0.1"),
        "port": int(os.getenv("MYSQL_PORT", "3306")),
        "user": os.getenv("MYSQL_USER", "kkaddak"),
        "password": os.getenv("MYSQL_PASSWORD", ""),
        "database": os.getenv("MYSQL_DATABASE", "kkaddak"),
        "charset": "utf8mb4",
        "cursorclass": pymysql.cursors.DictCursor,
        "connect_timeout": 5,
        "read_timeout": 10,
        "write_timeout": 10,
    }
    if certificate := os.getenv("MYSQL_SSL_CA"):
        options.update(ssl_ca=certificate, ssl_verify_cert=True, ssl_verify_identity=True)
    connection = pymysql.connect(**options)
    try:
        with connection.cursor() as cursor:
            yield cursor
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()


if __name__ == "__main__":
    # 초기 스키마는 재실행해도 기존 데이터를 보존합니다.
    migrations = ROOT / "apps" / "api" / "migrations"
    with database() as cursor:
        for path in sorted(migrations.glob("*.sql")):
            for statement in path.read_text(encoding="utf-8").split(";"):
                if statement.strip():
                    cursor.execute(statement)
        # 이전 DB에는 기본 음량을 추가하고 기존 레코드는 그대로 씁니다.
        cursor.execute("SHOW COLUMNS FROM skills LIKE 'volume'")
        if cursor.fetchone() is None:
            cursor.execute("ALTER TABLE skills ADD COLUMN volume TINYINT UNSIGNED NOT NULL DEFAULT 100")
        cursor.execute("SHOW COLUMNS FROM skills LIKE 'scroll_fallback'")
        if cursor.fetchone() is None:
            cursor.execute("ALTER TABLE skills ADD COLUMN scroll_fallback BOOLEAN NOT NULL DEFAULT FALSE")
    print("까딱 MySQL 초기 스키마 적용 완료")
