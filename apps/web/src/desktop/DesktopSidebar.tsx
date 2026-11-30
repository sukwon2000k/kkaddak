import { useState } from 'react';
import { BookOpenText, MousePointer2, LogIn, Settings, UserRound, Zap } from 'lucide-react';
import type { Account } from '../accountApi';

const pages = [
  { id: 'lab', label: '제어', icon: MousePointer2 },
  { id: 'skills', label: '스킬', icon: Zap },
  { id: 'settings', label: '설정', icon: Settings },
  { id: 'guide', label: '설명서', icon: BookOpenText },
];

type Props = {
  page: string;
  open: (id: string) => void;
  account: Account | null;
  guest: boolean;
};

/** 사진이 비어 있거나 서버에서 불러오지 못하면 기본 사용자 아이콘을 표시합니다. */
function ProfileAvatar({ avatarId }: { avatarId: string | null }) {
  const [failed, setFailed] = useState(false);
  return avatarId && !failed
    ? <img alt="" src={`/api/media/${encodeURIComponent(avatarId)}`} onError={() => setFailed(true)} />
    : <UserRound size={18} aria-hidden="true" />;
}

/** 앱 메뉴와 계정 진입점을 한 사이드바에 둡니다. */
export function DesktopSidebar({ page, open, account, guest }: Props) {
  const accountPage = account ? 'account' : 'login';
  const name = account?.nickname || account?.username || '로그인';
  return (
    <aside className="desktop-sidebar">
      <nav aria-label="Windows 앱 메뉴">
        {pages.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-current={page === id ? 'page' : undefined}
            title={label} disabled={!guest && !account} onClick={() => { if (id !== page) open(id); }}>
            <Icon size={19} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <div className="desktop-account-slot">
        <button type="button" className="desktop-account-link"
          aria-current={page === accountPage ? 'page' : undefined}
          aria-label={account ? `${name} 프로필 열기` : '로그인'}
          onClick={() => open(accountPage)}>
          <span className="desktop-account-avatar">
            {account
              ? <ProfileAvatar key={account.avatar_id} avatarId={account.avatar_id} />
              : <LogIn size={17} aria-hidden="true" />}
          </span>
          <span className="desktop-account-text">
            <strong title={name}>{name}</strong>
            {(account || guest) && <small>{account ? '내 프로필' : '게스트 모드'}</small>}
          </span>
        </button>
      </div>
    </aside>
  );
}
