# 까딱 웹 UI · Mantine 적용본

기준 소스는 v0.6.9입니다. React 웹 화면의 버튼·입력창·선택 목록·음량과 반응 슬라이더·손 선택·이미지 전체 보기 팝업을 Mantine 8.3.9로 구성했습니다. 홈, 테스트, 설정, 스킬, 설명서와 계정 화면에 같은 색상과 글자 크기를 적용했습니다.

## 바로 확인하기

1. 압축 파일 전체를 새 폴더에 풉니다.
2. Node.js가 설치된 Windows에서 `start-windows.cmd`를 실행합니다.
3. 자동으로 열린 `http://127.0.0.1:5173`에서 웹 화면을 확인합니다.

빌드한 `dist`를 포함하므로 화면 확인에는 npm 설치가 필요하지 않습니다. 로그인·계정 동기화는 FastAPI/MySQL 서버와 인증 설정이 필요합니다. 서버 없이 브라우저 내부 테스트, 로컬 설정과 스킬 저장을 확인할 수 있습니다. 실제 카메라 권한과 손 인식은 사용자 PC에서 확인해주세요.

## 소스 수정하기

루트 폴더에서 다음을 실행합니다.

```powershell
npm.cmd ci
npm.cmd run dev
```

소스 수정 후 배포용 화면을 갱신할 때 실행합니다.

```powershell
npm.cmd run build
npm.cmd test
```

- `apps/web/src/ui/theme.ts` — 공통 색상·글꼴·Mantine 기본 설정
- `apps/web/src/ui/WebUI.tsx` — 공통 버튼·입력·선택 요소와 설치형 호환 처리
- `apps/web/src/ui/web-theme.css` — 웹 페이지 배치와 화면 크기별 조정
- `apps/web/src/main.tsx` — 웹에 MantineProvider 연결
- `docs/web-ui-mantine.md` — 변경 범위, 검증과 제한

## 포함된 설치 파일

`apps/desktop/release/KKADDAK-Setup.exe`는 기존 v0.6.9 설치 파일을 그대로 동봉했습니다. 이번 작업에서는 Windows 설치 파일을 새로 빌드하지 않았습니다. `start-windows.cmd`로 연 사이트에서는 이 파일을 내려받을 수 있습니다. 운영 배포에서는 API 서버의 설치 파일 제공 경로를 설정해주세요.

---

아래는 기준 소스에 포함되어 있던 서버·설치형 운영 안내입니다. 이번 웹 변경의 검증 범위는 위 안내와 `docs/web-ui-mantine.md`를 기준으로 봐주세요.

# 까딱 KKADDAK 0.6.9

웹캠으로 손동작을 인식해 웹에서 연습하고 Windows에서 마우스를 제어하는 앱입니다. 웹과 Windows 앱이 기존 MediaPipe 인식 엔진을 공유합니다.

## 웹 둘러보기

압축 전체를 푼 다음 Windows에서 `start-windows.cmd`를 더블 클릭하세요. Node.js가 설치돼 있으면 포함된 웹 빌드를 `http://127.0.0.1:5173`에서 열 수 있습니다. 홈의 **웹에서 체험**을 누르고 카메라 권한을 허용하면 로그인 없이 가이드·내 설정 테스트를 사용할 수 있어요. **Windows 다운로드**에는 동봉된 v0.6.9 설치 파일이 연결돼 있어요. 계정 서버를 사용하려면 아래 순서로 실행하세요.

## 계정과 스킬까지 로컬에서 실행

v0.6.5의 스크롤 자세 발동 옵션과 150% 음량을 계정에 저장하려면 API 소스를 교체하고 아래의 초기 스키마 명령을 다시 실행한 뒤 API를 재시작하세요. 이전 스킬은 스크롤 발동 옵션이 꺼진 상태로 유지됩니다.

v0.6.3의 계정 스킬 음량과 새 영상 표시 방식을 저장하려면 API 소스를 업데이트하고 아래의 초기 스키마 명령을 다시 실행한 뒤 API를 재시작하세요. 기존 스킬의 초기 음량은 100%입니다.

Node.js, Python 3.11 이상과 MySQL 8.4가 필요합니다. 프로젝트 폴더에서 PowerShell로 실행하세요.

1. `.env.example`을 `.env`로 복사하고 MySQL 비밀번호를 입력합니다. API가 웹 빌드를 직접 서빙하는 아래 예제에서는 `APP_ORIGIN=http://127.0.0.1:8000`으로 설정합니다.
2. 기존 MySQL을 쓰는 경우 `kkaddak` 데이터베이스와 해당 DB 권한이 있는 사용자를 만들고 `.env`에 접속 정보를 설정합니다. Docker가 있으면 아래 명령으로 로컬 MySQL을 띄울 수 있습니다.

   ```powershell
   docker compose --env-file .env -f apps/api/compose.yaml up -d
   ```

3. API 의존성을 설치하고 초기 스키마를 적용한 뒤 웹과 API를 함께 엽니다.

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r apps/api/requirements.txt
   $env:PYTHONPATH = "apps/api"
   .\.venv\Scripts\python.exe -m app.db
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. `http://127.0.0.1:8000`에서 회원가입·로그인·스킬 저장을 시험합니다. 기존 브라우저 설정은 게스트 모드에 남아 있습니다. 필요하면 설정 JSON으로 내보낸 뒤 로그인해서 가져올 수 있어요.

개발 모드는 API를 먼저 띄우고 루트에서 `npm.cmd ci`, `npm.cmd run dev`를 실행합니다. 이때 브라우저 주소와 `APP_ORIGIN`을 둘 다 `http://localhost:5173`으로 맞춥니다.

## Windows 설치형 테스트

포함된 `apps/desktop/release/KKADDAK-Setup.exe`는 64비트 Windows용이며 로컬 API `http://127.0.0.1:8000`에 연결됩니다. 위 API를 실행하고 설치형에서 같은 계정으로 로그인하세요. 카메라 연결 후 시작 버튼을 누르고 시작 자세를 3초 유지합니다. `Ctrl+Alt+F12`로 즉시 중지할 수 있어요.

- Windows 설치 파일은 코드 서명 전 테스트 빌드입니다.
- Windows 기본 커서·클릭·더블클릭·우클릭·드래그·스크롤, 브라우저 확대·축소, Win+D 입력 경로가 들어 있습니다. 추가 단축키는 설정에 등록할 수 있으며 실제 실행은 후속 범위입니다.
- 스킬은 웹과 설치형 앱 화면에서 재생합니다. 다른 앱 위에 효과를 띄우는 별도 데스크톱 오버레이는 후속 범위입니다.
- 바탕화면 표시는 Win+D 토글입니다. 외부에서 창 상태를 변경하면 복귀 상태는 Windows가 결정합니다.

## 운영 설정과 설치 파일 재빌드

- API를 HTTPS 뒤에 두고 `APP_ORIGIN`을 실제 서비스 출처로 맞춘 뒤 `SESSION_SECURE=1`로 설정합니다. API가 받는 요청 본문이 최대 46MB를 넘지 않게 프록시에도 같은 제한을 설정합니다.
- Google OAuth 클라이언트의 승인된 리디렉션 URI는 `{APP_ORIGIN}/api/auth/google/callback`입니다. `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`을 설정하면 버튼이 나타납니다.
- 아이디·비밀번호 찾기는 `SMTP_HOST`, `SMTP_FROM` 및 필요한 SMTP 인증 정보를 설정하면 열립니다.
- 영상·음향 원본과 프로필 이미지는 `KKADDAK_MEDIA_DIR`의 영구 저장소에 둡니다. MySQL에는 파일 ID, 소유자, 재생 구간과 표시 방식을 저장합니다.
- Windows x64 설치 파일은 루트에서 `npm.cmd ci`와 `npm.cmd run build`를 실행한 뒤, `apps/desktop`에서 `npm.cmd ci`와 `npm.cmd run dist`를 실행해 만듭니다. NSIS의 `makensis`가 PATH에 있어야 합니다. 운영 배포용 빌드 전 PowerShell에서 `$env:KKADDAK_API_ORIGIN = "https://실제서비스주소"`를 설정합니다.
- 공개 설치 파일은 `KKADDAK_INSTALLER_PATH`에 지정하거나 `apps/desktop/release/KKADDAK-Setup.exe` 경로에 둡니다. 이 릴리스에 포함된 파일은 로컬 확인용입니다.

기존 웹 실험실의 제스처 변경 이력은 `docs/web-lab-history.md`에 있습니다.

## Windows 앱에서 확인할 동작

1. 서버 없이 실행한 뒤 **게스트로 시작**을 눌러 카메라를 연결합니다.
2. **제어 시작**을 누르고 설정한 시작 제스처를 설정 시간만큼 유지합니다. **제어 시작 후 창 숨기기**를 켰다면 앱 창이 숨겨지고 다른 앱 위에 작은 조작 상태가 뜹니다. 작업 표시줄의 알림 영역에서 까딱 아이콘을 누르면 창을 다시 열 수 있습니다.
3. 실제 커서 위치에서 주먹을 쥔 뒤 검지만 펴서 게이지와 원형 메뉴를 확인합니다. 집어서 드래그한 상태에서 손을 카메라 밖으로 뺀 뒤 드래그가 풀리는지 확인합니다. 선택한 손의 이동 자세를 다시 보이면 제어가 이어집니다.
4. 스킬 탭에서 로컬 영상이나 음향을 등록하고, 앱 창을 숨긴 뒤 스킬을 발동합니다. 영상은 실제 커서가 있는 모니터 위에 표시됩니다. **전체 화면**과 **원본 크기**를 각각 확인합니다.
5. 해제 제스처를 설정 시간만큼 유지하거나 **Ctrl + Alt + F12**를 눌러 제어와 효과가 함께 멈추는지 확인합니다.

Windows에서 설치 파일을 생성한 뒤 `apps/desktop/release/KKADDAK-Setup.exe`를 실행합니다. Windows 제어는 게스트 또는 기존 로그인 경로로 들어갈 수 있습니다.
