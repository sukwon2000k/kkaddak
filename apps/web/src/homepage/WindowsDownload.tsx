import { ArrowUpRight, Monitor } from "lucide-react";
import { useWindowsInstaller } from "./useWindowsInstaller";
import { InstallerAction } from "./InstallerAction";
import { MacDownloads } from "./MacDownloads";

/** 다운로드 카드에서 Windows와 각 Mac 설치본을 고르고 설치 안내를 열 수 있다. */
export function WindowsDownload({ installHelp }: { installHelp: () => void }) {
  const installer = useWindowsInstaller();
  return <section className="kk-install-panel" aria-labelledby="kk-install-title">
    <header className="kk-install-heading">
      <Monitor size={22} strokeWidth={1.6} aria-hidden="true" />
      <h2 id="kk-install-title">데스크톱 설치</h2>
      <span>v0.6.9</span>
    </header>
    <InstallerAction installer={installer} className="kk-windows-action" />
    {installer.status === "missing" &&
      <p className="kk-download-notice" role="status">Windows 설치 파일을 준비하고 있어요.</p>}
    <MacDownloads available={installer.mac} />
    <footer className="kk-install-footer">
      <span>게스트로 시작 가능</span>
      <button type="button" onClick={installHelp}>설치 안내<ArrowUpRight size={14} aria-hidden="true" /></button>
    </footer>
  </section>;
}
