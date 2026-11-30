import { useEffect, useState } from 'react';
import { api } from '../accountApi';

type InstallerStatus = 'loading' | 'ready' | 'missing' | 'error';

/** 홈과 다운로드 화면에서 같은 설치 파일 상태와 재조회 동작을 사용합니다. */
export function useWindowsInstaller() {
  const [status, setStatus] = useState<InstallerStatus>('loading');
  const [mac, setMac] = useState({arm64: false, x64: false});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    api<{ available: boolean; mac?: typeof mac }>('/download/status', { signal: request.signal })
      .then(result => {
        if (request.signal.aborted) return;
        setMac({arm64: result?.mac?.arm64 === true, x64: result?.mac?.x64 === true});
        if (typeof result?.available !== 'boolean') setStatus('error');
        else setStatus(result.available ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('error');
      });
    return () => request.abort();
  }, [attempt]);

  function retry() {
    setStatus('loading');
    setAttempt(value => value + 1);
  }

  return { status, retry, mac };
}
