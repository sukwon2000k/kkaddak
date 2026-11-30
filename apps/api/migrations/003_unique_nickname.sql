-- 기존 닉네임은 유지한다. 중복이 있으면 MySQL이 인덱스 추가를 중단한다.
SET @kkaddak_nickname_ddl = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics
            WHERE table_schema = DATABASE() AND table_name = 'users'
              AND index_name = 'uq_users_nickname' AND non_unique = 0),
    'SELECT 1',
    'ALTER TABLE users ADD UNIQUE INDEX uq_users_nickname (nickname)'
);
PREPARE kkaddak_nickname_migration FROM @kkaddak_nickname_ddl;
EXECUTE kkaddak_nickname_migration;
DEALLOCATE PREPARE kkaddak_nickname_migration;
