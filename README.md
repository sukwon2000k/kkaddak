# 인터랙티브 홈 업데이트

실행 방법과 실제 시연 자료를 넣는 위치: [홈 업데이트 안내](docs/home-interactive.md)

# 까딱 · 시안 기반 홈 화면 적용본

이번 변경은 홈 화면에만 적용했습니다. 짙은 배경과 청록색 포인트, 손동작 미리보기, 기능·스킬 소개와 Windows 다운로드 영역을 구성했습니다. 설정·스킬·설명서·로그인 화면과 제스처 엔진은 이전 Tailwind/shadcn 버전을 유지합니다.

압축 전체를 새 폴더에 풀고 `start-windows.cmd`를 실행하면 바로 확인할 수 있습니다. 동봉한 Windows 설치 파일은 기존 v0.6.9이며 이번 작업에서 재빌드하지 않았습니다.

변경 파일과 검증 내용은 `docs/home-cyber.md`에 있습니다.

---

# 까딱 · Tailwind CSS + shadcn/ui 웹 버전

Mantine 웹 버전을 기반으로 공통 UI를 Tailwind CSS 4.3.5와 shadcn/ui New York 컴포넌트로 교체했습니다. Mantine 패키지는 제거했습니다. 손 이미지, 제스처 판정과 기본 기능 흐름은 유지했습니다.

## 바로 실행하기

1. 압축 파일 전체를 새 폴더에 풉니다.
2. Node.js가 설치된 Windows에서 `start-windows.cmd`를 실행합니다.
3. 자동으로 열린 `http://127.0.0.1:5173`에서 웹을 확인합니다.

빌드 결과인 `dist`를 포함하므로 화면 확인에는 npm 설치가 필요하지 않습니다. 서버 없이 로컬 설정과 스킬 저장을 사용할 수 있습니다. 로그인·Google 인증·계정 동기화에는 FastAPI/MySQL 서버 설정이 필요합니다.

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

`npm.cmd run dev`에서도 실제 동봉 설치 파일의 다운로드 상태를 확인할 수 있습니다. 설치 파일이 없으면 준비 중으로 표시합니다. 회원 기능의 `/api` 요청은 기존처럼 `http://127.0.0.1:8000`의 API 서버로 전달합니다.

## 파일 구성

- `components.json` — shadcn/ui 경로와 스타일 설정
- `vite.config.ts` — Tailwind Vite 플러그인과 @ 경로 별칭
- `apps/web/src/components/ui/` — 공식 소스에서 가져온 버튼·입력·선택·탭·팝업·슬라이더·스위치·카드 등
- `apps/web/src/lib/utils.ts` — 조건부 클래스와 Tailwind 충돌 정리
- `apps/web/src/ui/WebUI.tsx` — 기존 폼 이벤트와 데스크톱 경로를 보존하는 공통 UI
- `apps/web/src/ui/styles.css` — 색상 토큰, CSS 레이어와 페이지별 반응형 배치
- `scripts/vite-local-download.ts` — 개발 중 실제 동봉 설치 파일 제공
- `docs/web-ui-tailwind-shadcn.md` — 변경 내용과 검증 범위
- `docs/shadcn-sources.json` — 공식 컴포넌트 원본 경로와 파일 SHA

기존 화면 CSS는 legacy 레이어에 두고 공통 스타일과 유틸리티가 우선하도록 구성했습니다. 실시간 인식 워커는 기존 경로로 실행됩니다.

## Windows 설치 파일과 서버

`apps/desktop/release/KKADDAK-Setup.exe`는 기존 v0.6.9 설치 파일을 그대로 동봉했습니다. 이번 작업에서 새 EXE를 만들지는 않았습니다. 웹 UI 변경을 설치형에 적용하려면 별도 Windows 빌드·실기기 검증이 필요합니다.

기존 서버 설정과 설치형 빌드 안내는 `docs/history/README-mantine.md`에 보관했습니다. 과거 버전 안내이므로 이번 변경의 검증 결과는 `docs/web-ui-tailwind-shadcn.md`를 기준으로 확인해주세요.
