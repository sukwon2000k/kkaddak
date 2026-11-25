import { DesktopLoginArt } from './desktop/DesktopLoginArt';
import { ArrowRight, BookOpen, Camera, ChevronRight, Download, ExternalLink, Hand, Image, Monitor, MousePointer2, Play, Settings2, UserRound, Upload } from 'lucide-react';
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

/** 실제 페이지 구성으로 홈을 그리고, 설명 이미지와 조작 영역을 구분합니다. */
export function HomePage({ open, practice }: {open: (page: string) => void; practice: (mode: TestMode) => void}) {
  return <>
    <section className="site-intro">
      <div className="site-intro-copy">
        <h1>카메라 하나로,<br/>손짓으로 조작</h1>
        <p>웹캠 앞에서 손을 펴고, 가리키고, 집어보세요. 익숙한 클릭과 스크롤을 손짓으로 할 수 있어요.</p>
        <div className="site-actions"><button className="button secondary" onClick={() => practice('guide')}><Play size={18}/> 웹에서 테스트</button><button className="button primary" onClick={() => open('download')}><WindowsMark/> Windows 다운로드</button></div>
      </div>
      <div className="hero-workspace" aria-label="웹캠에 손바닥을 보이고 가상 사진 갤러리를 조작하는 예시">
        <div className="hero-workspace-title"><Monitor size={18}/><b>까딱</b><span>—　□</span></div>
        <div className="hero-workspace-body">
          <div className="hero-hand-demo"><img src={asset('practice/hand-preview.webp')} alt="웹캠 앞에서 손바닥을 펼친 사용자"/><span><i/> 카메라 연결됨</span></div>
          <div className="hero-gallery-demo"><div><Image size={16}/> 사진 갤러리</div><img src={asset('practice/coast.webp')} alt="동해 바다"/><span className="hero-demo-pointer"><MousePointer2 size={29} fill="currentColor"/></span><div className="hero-mini-photos"><img src={asset('practice/mountain.webp')} alt=""/><img src={asset('practice/forest.webp')} alt=""/></div></div>
        </div>
      </div>
    </section>
    <section className="test-choices">
      <h2>어떻게 테스트할까요?</h2>
      <div className="test-choice-grid">
        <article><span className="site-icon"><BookOpen/></span><div><h3>처음 사용해요</h3><p>카메라를 켜고 기본 제스처를 순서대로 연습해요.</p><button className="button primary" onClick={() => practice('guide')}>가이드 시작 <ChevronRight size={17}/></button></div></article>
        <article><span className="site-icon"><Settings2/></span><div><h3>내 설정 테스트</h3><p>내가 설정한 동작을 골라 바로 확인해요.</p><button className="button primary" onClick={() => practice('custom')}>설정 테스트 <ChevronRight size={17}/></button></div></article>
      </div>
    </section>
    <div className="site-help-links"><button onClick={() => practice('guide')}><Camera size={20}/> 카메라 연결 <ChevronRight size={16}/></button><button onClick={() => open('guide')}><Hand size={20}/> 기본 제스처 <ChevronRight size={16}/></button></div>
  </>;
}

export function DownloadPage({ practice }: {practice: () => void}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => { api<{available: boolean}>('/download/status').then(result => setAvailable(result.available)).catch(() => setAvailable(false)); }, []);
  return <section className="download-page">
    <div className="site-intro">
      <div className="site-intro-copy"><h1>Windows용 까딱</h1><p>웹캠으로 손짓을 인식하고 Windows에서 마우스를 제어해요.</p>
        <div className="site-actions">{available ? <a className="button primary" href="/api/download/windows"><Download size={18}/> Windows 설치 파일 받기 <small>.exe</small></a> : <button className="button primary" disabled><Download size={18}/> {available === null ? '설치 파일 확인 중' : '설치 파일 준비 중'}</button>}
        <button className="button secondary" onClick={practice}><Play size={18}/> 설치 없이 웹에서 테스트</button></div>
      </div>
      <div className="download-preview"><img src={asset('brand/kkaddak-logo.png')} alt="까딱 KKADDAK"/><img src={asset('practice/hand-preview.webp')} alt="손 인식 미리보기"/><span><Camera size={17}/> 카메라 연결</span></div>
    </div>
    <h2>설치 및 시작 방법</h2><ol className="install-steps"><li><b>설치 파일 실행</b><p>받은 .exe 파일을 열고 설치를 완료해요.</p></li><li><b>까딱 계정으로 로그인</b><p>웹에서 저장한 설정과 스킬을 불러와요.</p></li><li><b>카메라 연결 후 제어 시작</b><p>사용할 손을 선택하고 시작 제스처를 보여주세요.</p></li></ol>
  </section>;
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
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState({ google: false, mail: false });
  const query = new URLSearchParams(location.hash.split('?')[1]);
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
  useEffect(() => { api<typeof options>('/auth/options').then(setOptions).catch(() => {}); }, []);
  useEffect(() => {
    if (!photo) { setPhotoUrl(''); return; }
    const url = URL.createObjectURL(photo); setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  /** 계정 양식마다 필요한 필드만 전송하고, 사진은 인증 직후 별도로 업로드합니다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const fields = Object.fromEntries(data);
    setBusy(true); setMessage('');
    try {
      if (page === 'login' || page === 'signup') {
        let user = await api<Account>(`/auth/${page}`, jsonRequest('POST', fields));
        if (photo && page === 'signup') {
          const body = new FormData();
          body.set('nickname', user.nickname); body.set('avatar', photo);
          try { user = await api<Account>('/profile', { method: 'PATCH', body }); }
          catch { onAccount(user); setMessage('가입했어요. 프로필 사진은 내 계정에서 다시 올려주세요.'); return; }
        }
        onAccount(user); open(desktop ? 'lab' : 'settings');
      } else if (page === 'account') {
        if (photo) data.set('avatar', photo);
        onAccount(await api<Account>('/profile', { method: 'PATCH', body: data }));
        setMessage('프로필을 저장했어요.');
      } else if (page === 'reset') {
        await api('/auth/reset', jsonRequest('POST', { ...fields, token: query.get('token') ?? '' }));
        setMessage('비밀번호를 변경했어요. 새 비밀번호로 로그인해주세요.');
      } else {
        const result = await api<{message: string}>(`/auth/recover/${page === 'find-id' ? 'username' : 'password'}`, jsonRequest('POST', fields));
        setMessage(result.message);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : '다시 시도해주세요.'); }
    finally { setBusy(false); }
  }

  const login = page === 'login', signup = page === 'signup', profile = page === 'account';
  const title = ({login: '로그인', signup: '회원가입', 'find-id': '아이디 찾기', 'find-password': '비밀번호 찾기', reset: '새 비밀번호 설정', account: '내 계정'} as Record<string, string>)[page];
  const guestEntry = Boolean(desktop && login && onGuestStart);
  return <section className={`account-page ${signup ? 'signup-page' : ''} ${guestEntry ? 'desktop-sign-in' : ''}`} aria-labelledby="account-title">
    {guestEntry && <DesktopLoginArt />}
    <div className="account-card">
      {!desktop && <img className="account-brand" src={asset('brand/kkaddak-logo.png')} alt="까딱 KKADDAK"/>}
      <h1 id="account-title">{title}</h1>
      {login && <p>까딱 계정으로 로그인하고 내 설정을 불러오세요.</p>}
      {signup && <p>제스처 설정과 스킬을 계정에 저장해요.</p>}
      {page.startsWith('find-') && <p>가입할 때 사용한 이메일 주소를 입력해주세요.</p>}
      {profile && account && <p>{account.username} · {account.email}</p>}
      <form onSubmit={submit}>
        {(signup || profile) && <div className="avatar-field"><span>프로필 사진 미리보기</span><div className="avatar-preview">{(photoUrl || account?.avatar_id) ? <img alt="선택한 프로필 사진" src={photoUrl || `/api/media/${account?.avatar_id}`}/> : <UserRound size={38}/>}</div><label className="avatar-select"><Upload size={16} aria-hidden="true"/> 프로필 사진 선택<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          if (file && file.size > 4 * 1024 ** 2) { setMessage('사진은 4MB 이하로 선택해주세요.'); return; }
          setPhoto(file ?? null);
        }}/></label></div>}
        {(login || signup) && <label>아이디<input name="username" autoComplete="username" required maxLength={40} pattern={signup ? '[a-zA-Z0-9_]{4,40}' : undefined} placeholder={signup ? '영문·숫자·밑줄 4자 이상' : '아이디 입력'}/></label>}
        {(signup || page.startsWith('find-')) && <label>이메일<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="name@example.com"/></label>}
        {(signup || profile) && <label>닉네임<input name="nickname" minLength={2} maxLength={30} required autoComplete="nickname" defaultValue={profile ? account?.nickname : undefined}/></label>}
        {(login || signup || page === 'reset') && <label>비밀번호<input name="password" type="password" minLength={login ? 1 : 8} maxLength={128} autoComplete={login ? 'current-password' : 'new-password'} required placeholder={login ? '비밀번호 입력' : '8자 이상'}/></label>}
        {login && <div className="account-recovery"><button type="button" onClick={() => open('find-id')}>아이디 찾기</button><button type="button" onClick={() => open('find-password')}>비밀번호 찾기</button></div>}
        <button className="button primary" disabled={busy || (page.startsWith('find-') && !options.mail)}>{busy ? '처리 중…' : profile ? '프로필 저장' : page.startsWith('find-') ? '이메일 보내기' : title}<ArrowRight size={17}/></button>
      </form>
      {login && query.has('error') && <p role="alert">Google 로그인을 완료하지 못했어요. 가입한 방식으로 다시 시도해주세요.</p>}
      {page.startsWith('find-') && !options.mail && <p role="status">계정 복구 메일 서비스가 아직 연결되지 않았어요.</p>}
      {message && <p role="status">{message}</p>}
      {(login || signup) && <div className="account-alternatives">
        {login && onGuestStart && (
          <div className="desktop-guest-actions">
            <span>또는</span>
            <button type="button" className="button secondary" disabled={busy} onClick={onGuestStart}>게스트로 시작</button>
            <small>게스트 설정과 스킬은 이 PC에 저장돼요.</small>
          </div>
        )}
        {options.google && desktop && <button className="button secondary" disabled={busy} onClick={()=>void googleOnDesktop()}><b className="google-g">G</b> Google로 계속하기 <ExternalLink size={14}/></button>}
        {options.google && !desktop && <a className="button secondary" href="/api/auth/google"><b className="google-g">G</b> Google로 계속하기 <ExternalLink size={14}/></a>}
        <button className="text-button" onClick={() => open(login ? 'signup' : 'login')}>{login ? '계정이 없나요? 회원가입' : '이미 가입했나요? 로그인'}</button>
      </div>}
      {!login && !signup && !profile && <button className="text-button" onClick={() => open('login')}>로그인으로 돌아가기</button>}
      {profile && <button className="text-button" onClick={async () => {
        try { await api('/auth/logout', {method: 'POST'}); onAccount(null); open(desktop ? 'login' : 'home'); }
        catch { setMessage('로그아웃하지 못했어요. 다시 시도해주세요.'); }
      }}>로그아웃</button>}
    </div>
  </section>;
}
