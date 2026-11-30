# 까딱 0.6.9 운영 배포 및 Mac 테스트

Windows 운영 빌드에서는 PowerShell 환경 변수 KKADDAK_API_ORIGIN을 현재 운영 HTTPS 주소로 지정합니다.

## Mac에서 먼저 확인하기
Apple 메뉴 → 이 Mac에 관하여에서 칩을 확인하세요. Apple M 시리즈는 arm64, Intel은 x64입니다. macOS 13 이상에서 해당 DMG를 열고 KKADDAK을 Applications로 드래그합니다. 카메라와 손쉬운 사용 권한을 허용한 뒤 앱을 다시 열어 게스트 제어와 기존 계정 로그인을 각각 확인합니다. 커서 이동, 짧은 클릭과 더블 클릭, 드래그 후 놓기, 스크롤, 제어 해제, 스킬 재생과 Esc 종료를 시험하세요.

이번 DMG에는 개발용 임시 서명이 들어 있습니다. macOS에서 첫 실행을 차단할 수 있습니다. 일반 공개 전에는 실제 Mac 테스트와 Developer ID 서명·Apple 공증을 마치세요. 보안 설정 전체를 해제할 필요는 없습니다. 이 테스트판의 계정 로그인은 기존 운영 API를 사용합니다. 새 중복 확인은 아래 API 업데이트가 필요합니다.

## 운영에 반영하는 순서
1. 로컬 프로젝트에 변경 파일을 합칩니다. EC2에 올리기 전 기존 운영 소스, 웹 빌드와 DB 복구 지점을 확인합니다. EC2의 환경 파일과 기존 설치 파일을 보존합니다.
2. EC2에서 기존과 같은 인증서와 DB 관리자 계정으로 kkaddak 데이터베이스에 연결합니다. 아래 조회 결과가 있으면 해당 계정의 닉네임을 사용자와 협의해 정리한 뒤 진행합니다.

```sql
-- 같은 닉네임을 쓰는 기존 계정 수를 가입 정보 변경 없이 확인합니다.
SELECT nickname, COUNT(*) AS account_count
FROM users GROUP BY nickname HAVING COUNT(*) > 1;
```

3. apps/api/migrations/003_unique_nickname.sql을 EC2의 같은 경로에 전송합니다. MySQL 관리자 셸에서 아래와 같이 적용합니다. 앱 계정에는 ALTER 권한을 부여할 필요가 없습니다.

```sql
USE kkaddak;
SOURCE /home/ubuntu/kkaddak/apps/api/migrations/003_unique_nickname.sql
SHOW INDEX FROM users WHERE Key_name = 'uq_users_nickname';
```

4. apps/api/app의 세 파일(account_names.py, auth.py, main.py)을 기존 서버의 같은 위치에 배치하고, 저장소 루트에서 npm ci와 npm run build를 실행해 생성한 dist 내용을 ~/kkaddak/dist에 반영한 뒤 sudo systemctl restart kkaddak-api로 서비스를 재시작합니다. 홈페이지에서 아이디·닉네임 중복 확인, 가입, 프로필 사진 원형 미리보기와 기존 로그인 동작을 확인합니다. Windows 설치형의 새 회원 화면은 최신 dist를 포함해 기존 Windows 빌드 절차로 EXE를 다시 만들어야 합니다.
5. Mac 실기기 검증·공개용 서명을 마친 후 최종 설치 파일을 각각 ~/kkaddak/apps/desktop/release/KKADDAK-mac-arm64.dmg와 KKADDAK-mac-x64.dmg에 배치하세요. 임시 이름으로 전송한 뒤 체크섬을 비교하고 이름을 바꾸면 다운로드 중 불완전한 파일이 노출되지 않습니다. /api/download/status가 두 아키텍처의 상태를 반환하면 웹의 다운로드 영역에서 각각 내려받아 다시 검사합니다.

## Mac에서 재빌드
Xcode Command Line Tools와 프로젝트용 Node/npm이 있는 Mac의 저장소 루트에서 실행합니다. 운영 API를 변경할 때는 HTTPS 출처를 KKADDAK_API_ORIGIN에 지정합니다. 서명·공증 자격 증명은 소스에 저장하지 않습니다.

```bash
# 현재 소스로 각 CPU에 맞는 DMG를 apps/desktop/release에 생성합니다.
bash apps/desktop/installer/build-macos.sh arm64
bash apps/desktop/installer/build-macos.sh x64
```

## 검증 범위
웹 프로덕션 빌드와 기존 테스트 119개를 통과했습니다. 브라우저에서 모의 API로 프로필 배경, 360px 화면 너비, 사진 모서리 반경, 중복·사용 가능·수정 후 재확인을 점검했습니다. 두 DMG를 다시 추출해 파일시스템 일치, 앱 본체와 입력 도구, CPU 종류, 운영 API 주소를 확인했습니다. 운영 DB 변경, 실기기 손 제어, Apple 공증과 홈페이지 게시가 남아 있습니다.
