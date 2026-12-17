# 까딱 작업 안내

“손에 양념이 묻었을 때 영상을 멈추려면”라는 고민에서 출발한 사용 흐름을 유지한다.

기술은 React · TypeScript · Vite · Tailwind CSS · shadcn/ui · MediaPipe · Web Worker · Electron · electron-builder · Python · FastAPI · Uvicorn · MySQL · PyMySQL · Docker Compose를 사용한다.

실제 화면만 연결하고 팀 기여와 AI 활용 범위를 구분한다. 개인 정보, 비밀 키, 비공개 링크를 올리지 않는다. 문서 변경 시 기존 실행 절차와 테스트 기록을 보존한다.

## 실행과 확인

Node.js 환경에서 루트의 `npm ci`와 `npm run dev`를 실행합니다. 계정 동기화에는 별도 FastAPI 서버와 MySQL이 필요합니다. 웹 소스를 수정해도 배포된 설치 파일이 자동으로 바뀌지 않습니다.

루트에서 `npm test`와 `npm run build`를 사용한다.
