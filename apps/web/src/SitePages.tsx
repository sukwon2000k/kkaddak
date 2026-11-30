import { WebButton, WebInput } from './ui/WebUI';
import { CheckedNameField } from './account/CheckedNameField';
import { DesktopLoginArt } from './desktop/DesktopLoginArt';
import { ExternalLink, UserRound, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, jsonRequest, type Account } from './accountApi';

export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
export type TestMode = 'guide' | 'custom';
export const photos = [
  ['mountain', '설악산 풍경'], ['coast', '동해 바다'], ['forest', '숲속 산책로'],
  ['field', '봄날의 들판'], ['lake', '호수 풍경'], ['sunset', '일출의 순간'],
  ['blossom', '봄의 벚꽃'], ['lighthouse', '바닷가 등대'], ['waves', '해변의 파도'],
] as const;

export function WindowsMark() {
  return <span className="windows-mark" aria-hidden="true"><i/><i/><i/><i/></span>;
}

type AuthProps = {
  page: string;
  account: Account | null;
  onAccount: (user: Account | null) => void;
  open: (page: string) => void;
  onGuestStart?: () => void;
};

export function AccountPage({ page, account, onAccount, open, onGuestStart }: AuthProps) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState({ google: false, mail: false });
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState(false);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const query = new URLSearchParams(location.hash.split('?')[1]);
  const missingToken = page === 'reset' && !query.get('token');
  const desktop = window.kkaddakDesktop;
  const loginTimer = useRef<AbortController | null>(null);
  useEffect(() => () => loginTimer.current?.abort(), []);

  /** 운영체제의 기본 브라우저에서 Google 인증을 진행하고 앱에서 세션을 받습니다. */
  async function googleOnDesktop() {
    if (!desktop || busy) return;
    const timer = new AbortController();
    loginTimer.current = timer;
    setBusy(true); setMessage('기본 브라우저에서 Google 로그인을 완료해주세요.');
    const hex = (values: Uint8Array) => Array.from(values, value => value.toString(16).padStart(2,'0')).join('');
    const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
    try {
      const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      if (!await desktop.google(challenge)) throw Error('Google 로그인을 열 수 없어요.');
      for (let attempt = 0; attempt < 95 && !timer.signal.aborted; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 2500));
        if (timer.signal.aborted) return;
        const user = await api<Account | {pending: true}>('/auth/desktop/exchange', {
          ...jsonRequest('POST', {verifier}), signal: timer.signal,
        });
        if (!('pending' in user)) { onAccount(user); open('lab'); return; }
      }
      if (!timer.signal.aborted) setMessage('Google 로그인 시간이 지났어요. 다시 시도해주세요.');
    } catch (error) {
      if (!timer.signal.aborted) setMessage(error instanceof Error ? error.message : 'Google 로그인에 실패했어요.');
    } finally { if (!timer.signal.aborted) setBusy(false); }
  }
  useEffect(() => {
    const request = new AbortController();
    setOptionsLoading(true);
    setOptionsError(false);
    api<typeof options>('/auth/options', { signal: request.signal })
      .then(value => { if (!request.signal.aborted) setOptions(value); })
      .catch(() => { if (!request.signal.aborted) setOptionsError(true); })
      .finally(() => { if (!request.signal.aborted) setOptionsLoading(false); });
    return () => request.abort();
  }, [optionsAttempt]);
  useEffect(() => {
    if (!photo) { setPhotoUrl(''); return; }
    const url = URL.createObjectURL(photo); setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  /** 계정 양식마다 필요한 필드만 전송하고, 사진은 인증 직후 별도로 업로드합니다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || submitted || missingToken) return;
    const data = new FormData(event.currentTarget);
    const fields = Object.fromEntries(data);
    setBusy(true); setMessage(''); setFailed(false);
    try {
      if (page === 'login' || page === 'signup') {
        let user = await api<Account>(`/auth/${page}`, jsonRequest('POST', fields));
        if (photo && page === 'signup') {
          const body = new FormData();
          body.set('nickname', user.nickname); body.set('avatar', photo);
          try { user = await api<Account>('/profile', { method: 'PATCH', body }); }
          catch { onAccount(user); setSubmitted(true); setMessage('가입했어요. 프로필 사진은 내 계정에서 다시 올려주세요.'); return; }
        }
        onAccount(user); open(desktop ? 'lab' : 'settings');
      } else if (page === 'account') {
        if (photo) data.set('avatar', photo);
        onAccount(await api<Account>('/profile', { method: 'PATCH', body: data }));
        setPhoto(null);
        setMessage('프로필을 저장했어요.');
      } else if (page === 'reset') {
        await api('/auth/reset', jsonRequest('POST', { ...fields, token: query.get('token') ?? '' }));
        setSubmitted(true);
        setMessage('비밀번호를 변경했어요. 새 비밀번호로 로그인해주세요.');
      } else {
        const result = await api<{message: string}>(`/auth/recover/${page === 'find-id' ? 'username' : 'password'}`, jsonRequest('POST', fields));
        setMessage(result.message + (desktop ? '' : ' 받은편지함과 스팸함을 확인해주세요.'));
      }
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : '다시 시도해주세요.'); }
    finally { setBusy(false); }
  }

  const login = page === 'login', signup = page === 'signup', profile = page === 'account';
  const title = ({login: '로그인', signup: '회원가입', 'find-id': '아이디 찾기', 'find-password': '비밀번호 찾기', reset: '새 비밀번호 설정', account: '내 계정'} as Record<string, string>)[page];
  const guestEntry = Boolean(desktop && login && onGuestStart);
  const avatarField = (signup || profile) && (
    <div className="avatar-field">
      <span>프로필 사진 미리보기 <small>(선택)</small></span>
      <div className="avatar-preview">
        {photoUrl || account?.avatar_id
          ? <img alt="선택한 프로필 사진" src={photoUrl || `/api/media/${account?.avatar_id}`} />
          : <UserRound size={38} role="img" aria-label="기본 프로필 이미지" />}
      </div>
      <label className="avatar-select">
        <Upload size={16} aria-hidden="true" /> 프로필 사진 선택
        <WebInput type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          if (file && file.size > 4 * 1024 ** 2) {
            event.target.value = '';
            setFailed(true); setMessage('사진은 4MB 이하로 선택해주세요.');
            return;
          }
          setPhoto(file ?? null);
          setFailed(false); setMessage('');
        }} />
      </label>
    </div>
  );

  return <section className={`account-page ${profile ? 'profile-page' : ''} ${signup ? 'signup-page' : ''} ${guestEntry ? 'desktop-sign-in' : ''}`} aria-labelledby="account-title">
    {guestEntry && <DesktopLoginArt />}
    <div className="account-card">
      {!desktop && <img className="account-brand" src={asset('brand/kkaddak-desktop-logo.png')} alt="까딱 KKADDAK"/>}
      <h1 id="account-title">{title}</h1>
      {login && <p>까딱 계정으로 로그인하고 내 설정을 불러오세요.</p>}
      {signup && <p>제스처 설정과 스킬을 계정에 저장해요.</p>}
      {page.startsWith('find-') && <p>가입할 때 사용한 이메일을 입력하세요. {page === 'find-id' ? '아이디 안내' : '비밀번호 재설정 링크'}를 보내드려요.</p>}
      {profile && account && <dl className="profile-identity">
        <div><dt>아이디</dt><dd>{account.username}</dd></div>
        <div><dt>이메일</dt><dd>{account.email}</dd></div>
      </dl>}
      {!submitted && !missingToken && <form onSubmit={submit}>
        {(desktop || profile) && avatarField}
        {login && <label>아이디<WebInput name="username" autoComplete="username" required maxLength={40} placeholder="아이디 입력"/></label>}
        {signup && <CheckedNameField field="username"/>}
        {(signup || page.startsWith('find-')) && <label>이메일<WebInput name="email" type="email" autoComplete="email" required maxLength={254} placeholder="name@example.com"/></label>}
        {(login || signup || page === 'reset') && <label>비밀번호<WebInput name="password" type="password" minLength={login ? 1 : 8} maxLength={128} autoComplete={login ? 'current-password' : 'new-password'} required placeholder={login ? '비밀번호 입력' : '8자 이상'}/></label>}
        {(signup || profile) && <CheckedNameField field="nickname" currentNickname={profile ? account?.nickname : undefined}/>}
        {!desktop && !profile && avatarField}
        {login && <div className="account-recovery"><WebButton type="button" onClick={() => open('find-id')}>아이디 찾기</WebButton><WebButton type="button" onClick={() => open('find-password')}>비밀번호 찾기</WebButton></div>}
        <WebButton type="submit" className="button primary" disabled={busy || (page.startsWith('find-') && !options.mail)}>{busy ? '처리 중…' : profile ? '프로필 저장' : page.startsWith('find-') ? '이메일 보내기' : title}</WebButton>
      </form>}
      {submitted && signup && <WebButton className="button primary" onClick={() => open('account')}>내 프로필 열기</WebButton>}
      {missingToken && <div className="account-notice">
        <p role="alert">재설정 링크가 필요해요. 받은 이메일의 링크를 열거나 새 링크를 요청하세요.</p>
        <WebButton className="button secondary" onClick={() => open('find-password')}>재설정 메일 요청</WebButton>
      </div>}
      {login && query.has('error') && <p role="alert">Google 로그인을 완료하지 못했어요. 가입한 방식으로 다시 시도해주세요.</p>}
      {page.startsWith('find-') && !optionsError && !options.mail && <p role="status">{optionsLoading ? '메일 서비스 연결을 확인하고 있어요.' : '계정 복구 메일 서비스가 아직 연결되지 않았어요.'}</p>}
      {optionsError && page.startsWith('find-') && <div className="account-notice">
        <p role="status">메일 서버의 연결 상태를 확인하지 못했어요.</p>
        <WebButton className="button secondary" onClick={() => setOptionsAttempt(value => value + 1)}>연결 다시 확인</WebButton>
      </div>}
      {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
      {(login || signup) && <div className="account-alternatives">
        {login && onGuestStart && (
          <div className="desktop-guest-actions">
            <span>또는</span>
            <WebButton type="button" className="button secondary" disabled={busy} onClick={onGuestStart}>게스트로 시작</WebButton>
            <small>게스트 설정과 스킬은 이 PC에 저장돼요.</small>
          </div>
        )}
        {options.google && desktop && <WebButton className="button secondary" disabled={busy} onClick={()=>void googleOnDesktop()}><b className="google-g">G</b> Google로 계속하기 <ExternalLink size={14}/></WebButton>}
        {options.google && !desktop && <a className="button secondary" href="/api/auth/google"><b className="google-g">G</b> Google로 계속하기 <ExternalLink size={14}/></a>}
        <WebButton className="text-button" onClick={() => open(login ? 'signup' : 'login')}>{login ? '계정이 없나요? 회원가입' : '이미 가입했나요? 로그인'}</WebButton>
      </div>}
      {!login && !signup && !profile && <WebButton className="text-button" onClick={() => open('login')}>로그인으로 돌아가기</WebButton>}
      {profile && <WebButton className="text-button" onClick={async () => {
        try { await api('/auth/logout', {method: 'POST'}); onAccount(null); open(desktop ? 'login' : 'home'); }
        catch { setFailed(true); setMessage('로그아웃하지 못했어요. 다시 시도해주세요.'); }
      }}>로그아웃</WebButton>}
    </div>
  </section>;
}
