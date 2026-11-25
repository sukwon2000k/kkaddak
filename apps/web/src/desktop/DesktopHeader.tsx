import { Moon, Sun } from 'lucide-react';

type Props = {
  live: boolean;
  loading: boolean;
  handVisible: boolean;
  running: boolean;
  dark: boolean;
  onToggleTheme: () => void;
};

/** 카메라 상태와 비상 정지 키를 모든 Windows 앱 화면에 표시합니다. */
export function DesktopHeader({ live, loading, handVisible, running, dark, onToggleTheme }: Props) {
  const status = loading ? '카메라 연결 중'
    : !live ? '카메라 꺼짐'
    : running && handVisible ? '조작 중'
    : handVisible ? '손 인식됨' : '손 인식 대기';

  return (
    <div className="desktop-header-tools">
      <span className="desktop-header-status" data-live={live} role="status">{status}</span>
      <span className="desktop-emergency">
        <span>비상 정지</span><kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>F12</kbd>
      </span>
      <button type="button" className="icon-button desktop-theme-button" onClick={onToggleTheme}
        aria-label={dark ? '라이트 모드로 전환' : '다크 모드로 전환'}>
        {dark ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </div>
  );
}
