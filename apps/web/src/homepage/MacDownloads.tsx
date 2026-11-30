import { Download } from "lucide-react";
import type { useWindowsInstaller } from "./useWindowsInstaller";
import "./download-controls.css";

const builds = [
  { arch: "arm64", chip: "Apple M 시리즈" },
  { arch: "x64", chip: "Intel 프로세서" },
] as const;

/** 서버에 등록된 DMG만 보여 주며 각 버튼에서 해당 칩의 설치 파일을 바로 받는다. */
export function MacDownloads({ available }: { available: ReturnType<typeof useWindowsInstaller>["mac"] }) {
  const ready = builds.filter(({ arch }) => available[arch]);
  if (!ready.length) return null;

  return <div className="mac-downloads" role="group" aria-label="Mac용 DMG 다운로드">
    <span className="mac-downloads-label">DMG</span>
    <div className="mac-downloads-links">
      {ready.map(({ arch, chip }) =>
        <a key={arch} href={`/api/download/mac/${arch}`} download
          aria-label={`macOS.${arch} 다운로드 (${chip})`} title={`${chip} Mac용 설치 파일 다운로드`}>
          macOS.{arch}<Download size={13} strokeWidth={1.8} aria-hidden="true" />
        </a>
      )}
    </div>
  </div>;
}
