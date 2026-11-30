import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Camera, ChevronRight, LogOut, Pencil, SlidersHorizontal, Sparkles, UserRound } from 'lucide-react';
import { api, type Account } from '../accountApi';
import { listAccountSkills, SKILL_POSE_NAMES, type SkillSummary } from '../skillStorage';
import { SKILL_CARD_GUIDES } from '../skillGestureGuides';
import { skillSample } from '../skillSample';
import { CheckedNameField } from './CheckedNameField';

export type ControlSummary = { hand: string; holdMs: number; customCount: number } | 'loading' | 'error';

/** 저장된 계정과 편집 중인 닉네임·사진을 구분해 보여주고 명시적으로 저장한다. */
export function ProfilePage({ account, onAccount, open, controlSummary }: {
  controlSummary: ControlSummary; account: Account; onAccount: (user: Account | null) => void; open: (page: string) => void;
}) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [nickname, setNickname] = useState(account.nickname);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [skills, setSkills] = useState<SkillSummary[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const editButton = useRef<HTMLButtonElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  // 계정이 바뀌거나 화면을 떠나면 이전 요청의 응답을 버린다.
  useEffect(() => {
    const request = new AbortController();
    setSkills(null);
    setLoadError(false);
    listAccountSkills(request.signal).then(rows => {
      if (!request.signal.aborted) setSkills(rows);
    }).catch(() => {
      if (!request.signal.aborted) setLoadError(true);
    });
    return () => request.abort();
  }, [account.id, attempt]);
  useEffect(() => {
    if (editing) formHeading.current?.focus();
  }, [editing]);
  function closeEditor() {
    reset(account.nickname);
    setEditing(false);
    editButton.current?.focus();
  }
  const fileInput = useRef<HTMLInputElement>(null);
  const changed = Boolean(photo) || nickname.trim() !== account.nickname;
  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const avatar = preview || (account.avatar_id ? '/api/media/' + account.avatar_id : '');

  /** 취소하거나 저장을 마치면 사진과 중복 확인 상태를 실제 계정 값에 맞춘다. */
  function reset(value: string) {
    setPhoto(null); setNickname(value); setRevision(n => n + 1);
    if (fileInput.current) fileInput.current.value = '';
    setError(false); setNotice('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || busy) return;
    const body = new FormData(event.currentTarget);
    if (photo) body.set('avatar', photo);
    setBusy(true); setNotice(''); setError(false);
    try {
      const user = await api<Account>('/profile', {method: 'PATCH', body});
      onAccount(user); reset(user.nickname); setEditing(false); editButton.current?.focus(); setNotice('프로필을 저장했어요.');
    } catch (e) { setError(true); setNotice(e instanceof Error ? e.message : '프로필을 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { await api('/auth/logout', {method: 'POST'}); onAccount(null); open(window.kkaddakDesktop ? 'login' : 'home'); }
    catch { setBusy(false); setError(true); setNotice('로그아웃하지 못했어요. 다시 시도해주세요.'); }
  }
  return <section className="kk-profile" aria-labelledby="profile-title">
    <header className="kk-profile-cover">
      <div className="kk-profile-avatar">{avatar ? <img src={avatar} alt="프로필 사진 미리보기"/> : <UserRound size={40}/>}
      </div>
      <div className="kk-profile-identity"><span>내 정보</span><h1 id="profile-title">{account.nickname}</h1>
        <p>@{account.username}</p></div>
      <div className="kk-profile-tools">
        <button ref={editButton} type="button" disabled={busy} aria-expanded={editing}
          onClick={() => editing ? closeEditor() : setEditing(true)}><Pencil size={15}/>프로필 편집</button>
        <button type="button" disabled={busy} onClick={logout}><LogOut size={15}/>로그아웃</button>
      </div>
    </header>
    {editing && <section className="kk-profile-sheet kk-profile-edit">
      <h2 tabIndex={-1} ref={formHeading}>프로필 편집</h2>
      <form onSubmit={save}><fieldset disabled={busy}>
          <div className="kk-profile-photo"><button type="button" onClick={() => fileInput.current?.click()}><Camera size={15}/>사진 변경</button>
            <span>JPG · PNG · WebP / 최대 4MB</span></div>
          <input ref={fileInput} hidden type="file" aria-label="프로필 사진 선택" accept="image/png,image/jpeg,image/webp" onChange={e => {
            const file=e.currentTarget.files?.[0]; e.currentTarget.value='';
            if (!file) return;
            if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 4*1024**2) {
              setError(true); setNotice('JPG, PNG, WebP 형식의 4MB 이하 사진을 선택해주세요.'); return;
            }
            setPhoto(file); setError(false); setNotice('사진을 선택했어요. 저장하면 프로필에 반영돼요.');
          }}/>
          <CheckedNameField key={revision} field="nickname" currentNickname={account.nickname} onValueChange={value => {
            setNickname(value); setError(false); setNotice('');
          }}/>
          <div className="kk-profile-actions">
            <button type="button" onClick={closeEditor}>취소</button>
            <button className="kk-profile-save" type="submit" disabled={!changed || busy}>{busy ? '처리 중…' : '변경 저장'}</button>
          </div>
        </fieldset></form>
    </section>}
    {notice && <p className="kk-profile-feedback" role={error ? 'alert' : 'status'}>{notice}</p>}
    <div className="kk-profile-grid">
      <section className="kk-profile-sheet kk-profile-collection">
        <header className="kk-profile-section-title"><h2><Sparkles size={18}/>내 스킬 {skills && <small>{skills.length}</small>}</h2>
          <button onClick={() => open('skills')}>스킬 관리 <ArrowUpRight size={15}/></button></header>
        {loadError ? <div className="kk-profile-empty" role="status"><p>스킬 목록을 불러오지 못했어요.</p>
          <button onClick={() => setAttempt(n => n + 1)}>다시 불러오기</button></div>
        : skills === null ? <p role="status">스킬을 불러오는 중이에요.</p>
        : skills.length ? <ul className="kk-profile-skill-list">{skills.slice(0, 5).map(skill => {
          const guide = SKILL_CARD_GUIDES[skill.gesture];
          return <li key={skill.id}>
            {guide && <img src={import.meta.env.BASE_URL + 'gestures/' + guide.image} alt=""/>}
            <div><strong>{skill.name}</strong><span>{SKILL_POSE_NAMES[skill.gesture] ?? skill.gesture}</span></div>
            <small>{[skill.videoId && '영상', skill.audioId && '음향'].filter(Boolean).join(' · ')}</small>
          </li>;
        })}</ul> : <div className="kk-profile-empty-skill">
          <img src={skillSample.poster} alt="" />
          <div><h3>첫 스킬 만들기</h3><p>{skillSample.name} 영상에 손동작을 연결해 보세요.</p>
            <button onClick={() => open('skills')}>체험 영상 열기 <ChevronRight size={15}/></button></div>
        </div>}
        {skills && skills.length > 5 && <button className="kk-all-skills" onClick={() => open('skills')}>전체 {skills.length}개 보기 <ChevronRight size={15}/></button>}
        {skills && skills.length > 0 && <div className="kk-profile-sampler">
          <div><strong>기본 스킬 체험</strong><span>{skillSample.name} · {skillSample.duration}초 · 효과음 포함</span></div>
          <video controls playsInline preload="none" poster={skillSample.poster} src={skillSample.video}
            aria-label={skillSample.name+" 기본 스킬 재생"}/>
        </div>}
      </section>
      <div className="kk-profile-side">
        <section className="kk-profile-sheet"><header className="kk-profile-section-title">
          <h2><SlidersHorizontal size={17}/>내 조작 설정</h2><button onClick={() => open('settings')}>설정 열기 <ArrowUpRight size={15}/></button></header>
          {typeof controlSummary === 'object' ? <dl><div><dt>제어하는 손</dt><dd>{controlSummary.hand}</dd></div>
            <div><dt>스킬 유지 시간</dt><dd>{controlSummary.holdMs / 1000}초</dd></div>
            <div><dt>추가 기능 연결</dt><dd>{controlSummary.customCount}개</dd></div></dl> :
            <p role="status">{controlSummary === 'error' ? '설정 화면에서 다시 불러올 수 있어요.' : '설정을 불러오는 중이에요.'}</p>}
        </section>
        <section className="kk-profile-sheet"><header className="kk-profile-section-title"><h2><UserRound size={17}/>계정 정보</h2></header>
          <dl><div><dt>아이디</dt><dd>{account.username}</dd></div><div><dt>이메일</dt><dd>{account.email}</dd></div></dl>
        </section>
      </div>
    </div>
  </section>;
}
