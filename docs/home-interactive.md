# 까딱 인터랙티브 홈 업데이트

기준: KKADDAK-home-cyber.zip, 앱 버전 0.6.9.
이번 변경은 웹 홈과 테스트, 설정, 스킬, 설명서, 다운로드, 계정 화면, 실행 기록에 적용합니다.
동봉된 Windows 설치 파일은 이전 0.6.9 파일이며 웹 디자인은 동봉된 빌드 파일에서 확인할 수 있습니다.

## 실행

프로젝트 최상위에서 한 번 실행합니다.

```powershell
npm install
npm run dev
```

의존성에 motion을 추가했으므로 기존 node_modules가 있어도 최초 적용 시 npm install이 필요합니다.
단순 코드 수정마다 재설치할 필요는 없습니다.

빌드된 웹을 바로 확인하려면 기존 start-windows.cmd를 실행합니다.
Node.js가 필요하며 실제 실행 명령은 scripts/serve-built.mjs를 참고하세요.
API 서버 없이도 동봉된 설치 파일 다운로드와 홈 미리보기는 작동합니다.
로그인과 회원 데이터 연동에는 기존 API 서버가 필요합니다.

## 실제 자료를 채우는 위치

임시 이미지나 가짜 스킬 영상 대신 자료 슬롯 3곳을 비워두었습니다.
자료가 없으면 웹 화면에는 '자료 준비 중'으로 표시합니다.

| 영역 | 추가할 파일 예시 | 설정 키 |
| --- | --- | --- |
| 실제 조작 시연 | public/homepage/walkthrough.mp4 | walkthrough |
| 스킬 재생 시연 | public/homepage/skill-demo.mp4 | skills |
| 내 설정 화면 | public/homepage/settings.webp | settings |

1. 파일을 위 경로에 복사합니다.
2. apps/web/src/homepage/homepageContent.ts를 엽니다.
3. 해당 항목의 src: null을 '/homepage/walkthrough.mp4' 같은 문자열로 바꿉니다.
4. 이미지 항목은 kind: 'image', 영상 항목은 kind: 'video'를 사용합니다.
5. npm run build로 최종 배포 파일을 갱신합니다.

영상은 자동재생하지 않고, 방문자가 재생 버튼을 누릅니다. 기본 브라우저 재생 컨트롤을 제공합니다.
홈의 자료 슬롯과 앱에서 사용자가 등록하는 스킬 영상은 별개입니다.

## 코드 구조

- homepage/CyberHome.tsx: 홈 섹션 구성, 기존 페이지 이동, 다운로드 연결
- homepage/homepageContent.ts: 교체할 실제 자료 경로와 설명
- homepage/components/ControlPreview.tsx: 마우스로 조작하는 커서·클릭 목록·드래그 데모
- homepage/components/ReactionPreview.tsx: 커서 반응 슬라이더 데모
- homepage/components/HomePresentation.tsx: 섹션 등장과 공통 자료 슬롯
- homepage/vendor/: 실제 도입한 외부 컴포넌트 원본과 라이선스
- homepage/cyber-home.css: 홈 전용 디자인·반응형 스타일

## 사용한 라이브러리

- React Bits DotGrid는 홈 배경의 점을 움직이고, ClickSpark는 첫 화면을 클릭하면 빛을 퍼뜨립니다.
- React Bits SpotlightCard: 마우스 위치에 반응하는 조명과 테두리
- React Bits Magnet: 다운로드 버튼의 작은 자석 반응
- Magic UI BorderBeam: 마지막 다운로드 영역의 움직이는 테두리
- Motion for React: 스프링 커서, 창 드래그, 탭 전환, 섹션 등장
- 기존 Tailwind CSS / shadcn/ui: 공통 버튼과 기본 스타일 기반

React Bits와 Magic UI는 공식 제공 소스를 vendor 폴더로 가져와 사용합니다.
별도의 이름만 붙인 자작 대체 컴포넌트가 아닙니다.
원본 출처와 라이선스는 docs/home-libraries.md 및 vendor 폴더에 기록했습니다.

## 동작 범위와 성능

홈의 데모는 마우스로 설명을 확인하는 영역입니다. 카메라나 OS 입력을 실행하지 않습니다.
마우스로 조작하는 데모임을 화면에 표시하고 실제 웹캠 테스트 진입 버튼을 분리했습니다.
반응 슬라이더는 데모만 바꾸며 사용자의 저장된 설정을 덮어쓰지 않습니다.
움직임 줄이기 설정을 반영하고 다운로드 테두리는 화면에 보일 때만 실행합니다.
실제 손 인식 성능이나 CPU 점유율이 좋아졌다고 측정·보장한 변경은 아닙니다.

## 블루 홈 배경

홈에서 마우스를 움직이면 파란 조명과 점이 따라옵니다. 첫 화면의 배경에 파동 만들기 버튼은 터치나 키보드로도 누를 수 있습니다. 움직임 줄이기를 켜면 정적인 배경을 표시합니다. WebGL을 지원하지 않는 브라우저에서는 CSS 점 격자와 조명이 반응합니다. 배경 설정은 `homepage/components/HomeBackdrop.tsx`와 `home-backdrop.css`에 있습니다.

## 웹 페이지 공통 테마

색상과 웹 페이지 스타일은 `apps/web/src/ui/web-blue.css`에서 조정합니다. 모든 웹 화면에서 마우스를 따라 배경이 반응하고, 홈과 다운로드에서는 반응 강도가 더 높습니다. 모바일 제스처 연결 목록은 항목별로 정보를 세로 배치합니다.
