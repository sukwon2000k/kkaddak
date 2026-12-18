# 까딱

**손에 양념이 묻었을 때 영상을 멈추려면?**

요리 영상을 보면서 따라 하다 보면, 꼭 두 손에 양념이 묻었을 때 다음 장면으로 넘어갔습니다. 영상을 잠깐 멈추려고 매번 손을 씻는 게 번거로웠습니다.

개인 프로젝트 · 웹 손동작 테스트와 Windows 제어 연동

[전체 프로젝트](https://github.com/sukwon2000k/developer-portfolio)　·　[웹 체험 · EXE 다운로드](https://kkaddak.duckdns.org/)　·　[시연 영상](https://youtu.be/qSrZcw6F0Hk)

| 까딱 시작 화면 | 브라우저에서 손동작 시험 | Windows 제어 설정 |
|:---:|:---:|:---:|
| <img src="https://raw.githubusercontent.com/sukwon2000k/developer-portfolio/main/screens/kk.webp" width="284" alt="까딱 시작 화면"> | <img src="https://raw.githubusercontent.com/sukwon2000k/developer-portfolio/main/screens/ktest.webp" width="284" alt="브라우저에서 손동작 시험"> | <img src="https://raw.githubusercontent.com/sukwon2000k/developer-portfolio/main/screens/kwin.webp" width="284" alt="Windows 제어 설정"> |

## 사용 순서

1. 웹사이트에서 손동작 테스트를 열고 카메라를 허용합니다.
2. 손을 화면 안에 넣고 클릭 테스트로 인식 결과를 확인합니다.
3. 다른 프로그램까지 조작하려면 KKADDAK-Setup.exe를 내려받아 설치한 뒤 제어할 동작을 선택합니다.

## 브라우저를 벗어나서도 쓰려면

브라우저 안에서 클릭을 시험하는 것과 요리 영상이 재생되는 다른 창을 조작하는 것은 달랐습니다.

웹에서는 손 모양을 먼저 연습하고, Windows에서는 설치형 앱을 통해 PC를 제어할 수 있게 나눴습니다. 웹 화면과 설치 파일은 업데이트 시점이 다를 수 있습니다.

### 손이 카메라 밖으로 나가면

웹캠 밖에서 손가락을 펴면 앱은 그 순간을 볼 수 없습니다. 손을 다시 비췄을 때 사진이 따라오지 않도록 손이 사라지는 순간 드래그를 끝내고 다음 입력을 기다리게 했습니다. 웹에서 시험한 동작을 Windows 마우스 입력에 연결했습니다. 메모장을 열어도 제어 상태가 보이게 메뉴를 위에 띄웠습니다. 클릭은 투명한 메뉴를 통과해 아래 창으로 전달됩니다.

## 메뉴가 클릭을 가로채지 않는지 확인하기

실제 손을 쓰지 않고 브라우저에서 모의 커서로 한 번 눌러 봤습니다. 왼쪽의 1회는 위에 떠 있는 메뉴 뒤로 클릭이 한 번 전달됐다는 뜻입니다. 드래그 중 손이 사라지는 경우와 따로 검사했습니다.

<p><img src="https://raw.githubusercontent.com/sukwon2000k/developer-portfolio/main/screens/clicktest.webp" width="624" alt="메뉴 아래 버튼에 기록된 모의 클릭 1회"></p>

## AI 활용 · 손 인식과 입력 제어

AI에 커서를 움직이고 사진을 끌어 보는 웹 버전부터 요청했습니다. MediaPipe로 손끝 좌표를 읽고, 손이 사라졌을 때 버튼을 놓는 기준은 따로 정했습니다.

## 사용 기술

| 구분 | 도구와 기술 | 어디에 썼는지 |
| --- | --- | --- |
| 웹 화면 | React · TypeScript · Vite | 브라우저에서 손동작을 시험하고 제스처에 동작을 연결합니다. |
| UI 도구 | Tailwind CSS · shadcn/ui | 설정과 스킬 편집 화면에서 같은 입력 요소를 씁니다. |
| 손 인식 | MediaPipe · Web Worker | 손의 위치를 읽는 작업을 화면 처리와 분리합니다. |
| Windows | Electron · electron-builder | 웹에서 익힌 손짓을 설치형 앱의 PC 제어로 연결합니다. |
| 백엔드 | Python · FastAPI · Uvicorn | 계정과 인증 요청을 받아 처리합니다. |
| DB와 환경 | MySQL · PyMySQL · Docker Compose | 계정 정보를 저장하고 개발용 DB를 실행합니다. |

## 코드와 자료

[손 인식](apps/web/src/vision.worker.ts) · [오버레이 화면](apps/web/src/desktop/DesktopOverlay.tsx) · [Windows 창 제어](apps/desktop/overlay.cjs) · [계정 API](apps/api/app/main.py) · [DB 스키마](apps/api/migrations/001_initial.sql)

## 실행하기

Node.js 환경에서 루트의 `npm ci`와 `npm run dev`를 실행합니다. 계정 동기화에는 별도 FastAPI 서버와 MySQL이 필요합니다. 웹 소스를 수정해도 배포된 설치 파일이 자동으로 바뀌지 않습니다.

---

<details>
<summary>기존 버전별 개발 기록과 실행 참고 자료</summary>

# 인터랙티브 홈 업데이트

실행 방법과 실제 시연 자료를 넣는 위치: [홈 업데이트 안내](docs/home-interactive.md)

# 까딱 · 시안 기반 홈 화면 적용본

이번 변경은 홈 화면에만 적용했습니다. 짙은 배경과 청록색 포인트, 손동작 미리보기, 기능·스킬 소개와 Windows 다운로드 영역을 구성했습니다. 설정·스킬·설명서·로그인 화면과 제스처 엔진은 이전 Tailwind/shadcn 버전을 유지합니다.


변경 파일과 검증 내용은 `docs/home-cyber.md`에 있습니다.

---

# 까딱 · Tailwind CSS + shadcn/ui 웹 버전

Mantine 웹 버전을 기반으로 공통 UI를 Tailwind CSS 4.3.5와 shadcn/ui New York 컴포넌트로 교체했습니다. Mantine 패키지는 제거했습니다. 손 이미지, 제스처 판정과 기본 기능 흐름은 유지했습니다.

## 바로 실행하기

1. 압축 파일 전체를 새 폴더에 풉니다.
2. Node.js가 설치된 Windows에서 `start-windows.cmd`를 실행합니다.
3. 자동으로 열린 `http://127.0.0.1:5173`에서 웹을 확인합니다.

서버 없이 로컬 설정과 스킬 저장을 사용할 수 있습니다. 로그인·Google 인증·계정 동기화에는 FastAPI/MySQL 서버 설정이 필요합니다.

## 소스 개발하기

루트 폴더에서 실행합니다.

```powershell
npm.cmd ci
npm.cmd run dev
```

소스 수정 후 빌드와 기존 제스처 회귀 검증을 실행합니다.

```powershell
npm.cmd run build
npm.cmd test
```


## 파일 구성

- `components.json` — shadcn/ui 경로와 스타일 설정
- `vite.config.ts` — Tailwind Vite 플러그인과 @ 경로 별칭
- `apps/web/src/components/ui/` — 공식 소스에서 가져온 버튼·입력·선택·탭·팝업·슬라이더·스위치·카드 등
- `apps/web/src/lib/utils.ts` — 조건부 클래스와 Tailwind 충돌 정리
- `apps/web/src/ui/WebUI.tsx` — 기존 폼 이벤트와 데스크톱 경로를 보존하는 공통 UI
- `apps/web/src/ui/styles.css` — 색상 토큰, CSS 레이어와 페이지별 반응형 배치
- `docs/web-ui-tailwind-shadcn.md` — 변경 내용과 검증 범위
- `docs/shadcn-sources.json` — 공식 컴포넌트 원본 경로와 파일 SHA

기존 화면 CSS는 legacy 레이어에 두고 공통 스타일과 유틸리티가 우선하도록 구성했습니다. 실시간 인식 워커는 기존 경로로 실행됩니다.

## Windows 설치 파일과 서버


기존 서버 설정과 설치형 빌드 안내는 `docs/history/README-mantine.md`에 보관했습니다. 과거 버전 안내이므로 이번 변경의 검증 결과는 `docs/web-ui-tailwind-shadcn.md`를 기준으로 확인해주세요.

</details>
