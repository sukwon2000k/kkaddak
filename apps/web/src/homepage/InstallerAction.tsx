import { Download, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { useWindowsInstaller } from './useWindowsInstaller';

const labels = {
  loading: '설치 파일 확인 중',
  missing: '설치 파일 준비 중',
  error: '다운로드 연결 다시 확인',
};

/** 조회 실패는 재시도할 수 있고, 파일이 확인되면 일반 다운로드 링크로 전환됩니다. */
export function InstallerAction({ installer, className }: {
  installer: ReturnType<typeof useWindowsInstaller>;
  className: string;
}) {
  const { status, retry } = installer;
  if (status === 'ready') {
    return <Button asChild className={className}>
      <a href="/api/download/windows" download><Download size={18} /> Windows.x64 다운로드</a>
    </Button>;
  }
  return <Button className={className} disabled={status !== 'error'} onClick={retry}>
    {status === 'error' ? <RotateCw size={18} /> : <Download size={18} />}
    {labels[status]}
  </Button>;
}
