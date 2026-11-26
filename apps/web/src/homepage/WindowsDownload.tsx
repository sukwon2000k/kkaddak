import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../accountApi';
import { WindowsMark } from '../SitePages';

/** 홈과 다운로드 화면에서 설치 파일의 등록 상태를 확인합니다. */
export function WindowsDownload({ installHelp }: { installHelp: () => void }) {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    const request = new AbortController();
    api<{ available: boolean }>('/download/status', { signal: request.signal })
      .then(result => setAvailable(result.available))
      .catch(() => {
        if (!request.signal.aborted) setAvailable(false);
      });
    return () => request.abort();
  }, []);

  return (
    <section className="product-download-card" aria-labelledby="windows-download-title">
      <div className="product-download-icon"><WindowsMark /></div>
      <h2 id="windows-download-title">Windows용 까딱</h2>
      <p className="product-download-meta">v0.6.9 · 64비트 · .exe</p>
      {available ? (
        <a className="button primary" href="/api/download/windows" download>
          <Download size={19} aria-hidden="true" /> Windows 다운로드
        </a>
      ) : (
        <button className="button primary" type="button" disabled>
          <Download size={19} aria-hidden="true" /> {available === null ? '설치 파일 확인 중' : '설치 파일 준비 중'}
        </button>
      )}
      {available === false && <p className="product-download-status" role="status">현재 등록된 설치 파일이 없어요.</p>}
      <button type="button" className="product-help-link" onClick={installHelp}>설치 방법 보기</button>
    </section>
  );
}
