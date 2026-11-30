import { WebButton } from "../ui/WebUI";
import { Play } from "lucide-react";
import type { TestMode } from "../SitePages";
import { WindowsDownload } from "./WindowsDownload";
import { CyberHome } from "./CyberHome";

/** 서비스 소개와 설명용 조작 체험을 보여주는 웹 홈입니다. */
export function HomePage({
  open,
  practice,
}: {
  open: (page: string) => void;
  practice: (mode: TestMode) => void;
}) {
  return <CyberHome open={open} practice={practice} />;
}

export function DownloadPage({
  practice,
  installHelp,
}: {
  practice: () => void;
  installHelp: () => void;
}) {
  return (
    <div className="kk-home web-download-page">
      <section className="home-download" aria-labelledby="download-title">
        <div className="home-hero-copy">
          <h1 id="download-title">까딱 다운로드</h1>
          <p className="home-description">
            Windows PC 또는 Mac과 웹캠이 필요해요. 설치 후 게스트로 시작해서 바로 손으로
            조작할 수 있어요.
          </p>
          <WebButton
            className="button secondary"
            type="button"
            onClick={practice}
          >
            <Play size={17} aria-hidden="true" /> 웹에서 체험
          </WebButton>
        </div>
        <WindowsDownload installHelp={installHelp} />
      </section>
      <section className="home-gestures" aria-labelledby="install-title">
        <div className="home-section-copy">
          <h2 id="install-title">설치하고 시작하기</h2>
        </div>
        <ol className="home-install-steps">
          <li>
            <b>설치 파일 실행</b>
            <p>Windows에서는 EXE를 실행하고, Mac에서는 DMG를 열어 까딱을 응용 프로그램으로 옮겨요.</p>
          </li>
          <li>
            <b>게스트로 시작 또는 로그인</b>
            <p>게스트 설정은 이 PC에 저장돼요.</p>
          </li>
          <li>
            <b>카메라 연결 후 제어 시작</b>
            <p>조작할 손을 고르고 제어 시작 안내를 따라 해요.</p>
          </li>
        </ol>
      </section>
    </div>
  );
}
