import { SKILL_CARD_GUIDES } from './skillGestureGuides';
import { WebFileButton as FileButton, WebSegmentedControl as SegmentedControl, WebSlider as Slider } from './ui/WebUI';
import { WebButton, WebInput, WebSelect } from './ui/WebUI';
import { holdLabel } from '../../../packages/core/src/gestureTiming';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent, type FormEvent, type RefObject } from 'react';
import { Camera, Film, Music2, Pencil, Play, Plus, Sparkles, Square, Trash2 } from 'lucide-react';
import { poseOf, type Hand } from '../../../packages/core/src/controller';
import { SkillTrigger } from '../../../packages/core/src/skillTrigger';
import { deleteSkill, loadSkills, saveSkill, skillVolume, MAX_SKILL_VOLUME, SKILL_DISPLAY_LABELS, SKILL_POSE_NAMES, SKILL_POSES, type Skill, type SkillDisplayMode, type SkillPose } from './skillStorage';
import { skillGestureOf } from '../../../packages/core/src/skillMenu';
import { useGojoPhoto } from './useGojoPhoto';
import type { SkillPlayerHandle } from './SkillPlayer';
import {GesturePicker} from './GesturePicker';
import {VideoClipEditor} from './VideoClipEditor';

import { loadSkillSample, skillSamples, type SkillSample } from './skillSample';
import { api } from './accountApi';
import { loadAccountSkills, saveAccountSkill } from './skillStorage';

type CameraState = 'off' | 'loading' | 'ready' | 'error';
type Draft = Omit<Skill, 'id' | 'gesture'> & { id?: string; videoSize?: string; gesture: SkillPose | '' };
type Props = {
  holdMs: number;
  handConfidence: number;
  account: boolean;
  skills: Skill[];
  onSkillsChange: (skills: Skill[]) => void;
  retryLoad: () => void;
  loadStatus: 'loading' | 'ready' | 'error';
  player: RefObject<SkillPlayerHandle | null>;
  observation: { hands: Hand[]; at: number };
  side: Hand['side'];
  camera: {
    video: RefObject<HTMLVideoElement | null>;
    status: CameraState;
    error: string;
    connect: () => Promise<void>;
  };
};

const NEW_SKILL: Draft = { name: '', gesture: '', video: null, audio: null, displayMode: 'original', volume: 100 };
const SKILL_CARDS = SKILL_POSES.map(id => ({id, name: SKILL_POSE_NAMES[id], ...SKILL_CARD_GUIDES[id]}));
const FILE_TYPES = {
  video: { accept: '.mp4,.webm,video/mp4,video/webm', extension: /\.(mp4|webm)$/i },
  audio: { accept: '.mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*', extension: /\.(mp3|wav|ogg|m4a|aac|webm)$/i },
} as const;

/** 스킬 설정, 같은 카메라의 손 인식, 기기에 저장된 효과 파일 재생을 관리합니다. */
export function Skills({ account, observation, side, camera, skills, onSkillsChange, loadStatus, retryLoad, player, holdMs, handConfidence }: Props) {
  const desktop = Boolean(window.kkaddakDesktop);
  const [workspace, setWorkspace] = useState<'edit' | 'create' | 'test'>('edit');
  // 생성 양식과 기존 스킬 편집값은 탭을 오갈 때 서로 덮어쓰지 않습니다.
  const [creation, setCreation] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<Draft>(NEW_SKILL);
  const draft = workspace === 'create' ? creation ?? NEW_SKILL : editing;
  const setDraft = workspace === 'create' ? setCreationDraft : setEditing;
  function setCreationDraft(next: Draft | ((previous: Draft) => Draft)) {
    setCreation(previous => typeof next === 'function' ? next(previous ?? NEW_SKILL) : next);
  }
  const [videoReady, setVideoReady] = useState(false);
  const [videoRevision, setVideoRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const saved = loadStatus === 'ready';
  const localStorageLabel = window.kkaddakDesktop ? '이 PC에 저장' : '이 브라우저에 저장';
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState('');
  const [dropTarget, setDropTarget] = useState<'video' | 'audio' | null>(null);
  const [message, setMessage] = useState('');
  const [armed, setArmed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  const trigger = useRef<SkillTrigger | null>(null);
  const preview = useRef<HTMLVideoElement>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const live = camera.status === 'ready';
  const gojoPhoto = useGojoPhoto(live && armed && skills.some(skill => skill.gesture === 'gojo'));
  const conflict = skills.find(skill => skill.id !== draft.id && skill.gesture === draft.gesture);
  const sideName = side === 'Right' ? '오른손' : '왼손';

  // 실험실이 이미 연결한 카메라를 함께 보여줍니다. 스킬 화면에서 카메라를 한 번 더 열지 않습니다.
  useEffect(() => {
    const element = preview.current;
    if (!element) return;
    element.srcObject = live ? camera.video.current?.srcObject ?? null : null;
    return () => { element.srcObject = null; };
  }, [camera.video, live, workspace]);

  /** 시험 재생을 요청하고 스킬 목록에서 재생 상태를 표시합니다. */
  const play = useCallback((skill: Skill) => {
    if (player.current?.play(skill, status => {
      playingRef.current = false;
      setPlaying(false);
      setMessage(status);
    })) {
      playingRef.current = true;
      setPlaying(true);
      setMessage(`‘${skill.name}’ 재생 중`);
    }
  }, [player]);

  const finish = useCallback((status: string) => {
    if (playingRef.current) player.current?.stop();
    setMessage(status);
  }, [player]);

  useEffect(() => {
    function stopWhenHidden(event: KeyboardEvent | Event) {
      if (event.type === 'keydown' ? (event as KeyboardEvent).key !== 'Escape' : !document.hidden) return;
      if (trigger.current || playingRef.current) {
        trigger.current = null;
        setArmed(false);
        finish('제스처 테스트를 멈췄어요.');
      }
    }
    window.addEventListener('keydown', stopWhenHidden);
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      window.removeEventListener('keydown', stopWhenHidden);
      document.removeEventListener('visibilitychange', stopWhenHidden);
    };
  }, [finish]);

  useEffect(() => {
    const active = trigger.current;
    if (!active) return;
    if (!live) {
      trigger.current = null;
      setArmed(false);
      finish('카메라가 꺼져 제스처 테스트를 멈췄어요.');
      return;
    }
    const hands = observation.hands.filter(hand => hand.score >= handConfidence);
    const selected = new Set(hands.map(hand => hand.side)).size === hands.length
      ? hands.find(hand => hand.side === side) : undefined;
    const pose = selected ? poseOf(selected.points) : 'other';
    const scrollFallback = skills.some(skill => skill.gesture === 'gojo' && skill.scrollFallback === true);
    const scrollReady = active.canUseScroll(Boolean(selected), pose === 'scroll', playingRef.current);
    const detected = skillGestureOf(pose, gojoPhoto(camera.video.current, selected, pose, observation.at),
      scrollFallback, scrollReady);
    const skill = skills.find(item => item.gesture === detected);
    if (active.push(observation.at, skill?.id ?? null, Boolean(selected), playingRef.current) && skill) play(skill);
  }, [live, observation, side, handConfidence, skills, play, finish, gojoPhoto, camera.video]);

  /** 실제 제스처 테스트는 클릭으로 켜며, 카메라 입력은 현재 선택 손만 확인합니다. */
  function toggleTest() {
    if (armed) {
      trigger.current = null;
      setArmed(false);
      finish('제스처 테스트를 멈췄어요.');
      return;
    }
    trigger.current = new SkillTrigger(performance.now(), holdMs);
    setArmed(true);
    setMessage(`${sideName}으로 등록한 자세를 ${holdLabel(holdMs)} 유지해보세요.`);
  }

  /** 선택한 파일은 양식에만 반영하고 저장 버튼을 누를 때 브라우저에 기록합니다. */
  function pickFile(kind: 'video' | 'audio', file: File | undefined) {
    if (!file) return;
    const hasSpecificType = file.type && file.type !== 'application/octet-stream';
    if (hasSpecificType ? !file.type.startsWith(kind + '/') : !FILE_TYPES[kind].extension.test(file.name)) {
      setFormMessage(kind === 'video' ? 'MP4 또는 WebM 영상을 선택해주세요.' : '음향 파일을 선택해주세요.');
      return;
    }
    if (kind === 'video') {
      cancelSample();
      setVideoReady(false);
      setVideoRevision(n => n + 1);
      setDraft(value => ({ ...value, video: file, videoClip: undefined, videoDuration: undefined }));
    } else {
      setDraft(value => ({ ...value, audio: file }));
    }
    setFormMessage('');
  }

  /** 파일을 영역에 내려놓으면 파일 선택기와 동일한 형식 검사와 저장 경로를 사용합니다. */
  function dropFile(kind: 'video' | 'audio', event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDropTarget(null);
    if (event.dataTransfer.files.length > 1) {
      setFormMessage('영상과 음향은 각각의 영역에 파일을 하나씩 놓아주세요.');
      return;
    }
    pickFile(kind, event.dataTransfer.files[0]);
  }

  /** 스킬 이름과 제스처는 필수이며 영상과 음향 중 하나 이상을 등록합니다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sampleLoading || !saved) return;
    const { name, gesture, video, audio, displayMode } = draft;
    if (!name.trim() || !gesture || (!video && !audio)) {
      setFormMessage('이름과 제스처를 지정하고 영상이나 음향 파일을 추가해주세요.');
      return;
    }
    if (video && !videoReady) {
      setFormMessage('영상 재생 구간을 확인해주세요.');
      return;
    }
    if (conflict) {
      setFormMessage(`‘${conflict.name}’에 이미 연결된 제스처예요.`);
      return;
    }
    const skill: Skill = { id: draft.id ?? crypto.randomUUID(), name: name.trim(), gesture, video, audio, displayMode, volume: skillVolume(draft.volume), scrollFallback: gesture === 'gojo' && draft.scrollFallback === true, videoClip: video ? draft.videoClip : undefined, videoDuration: video ? draft.videoDuration : undefined };
    setBusy(true);
    try {
      if (account) {
        const row = await saveAccountSkill(skill);
        onSkillsChange([...skills.filter(item => item.id !== skill.id), {...skill, videoClip: row.videoClip ?? undefined}]);
      } else {
        await saveSkill(skill);
        onSkillsChange(await loadSkills());
      }
      setEditing(skill);
      if (workspace === 'create') setCreation(null);
      setWorkspace('edit');
      setFormMessage(`‘${skill.name}’ 스킬을 저장했어요.`);
    } catch (error) {
      setFormMessage(error instanceof DOMException && error.name === 'ConstraintError'
        ? '다른 스킬에 이미 연결된 제스처예요.'
        : account && error instanceof Error ? error.message : '저장하지 못했어요. 브라우저 저장 공간을 확인해주세요.');
    } finally {
      setBusy(false);
    }
  }

  /** 확인을 누른 스킬만 파일과 연결을 함께 삭제합니다. */
  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      if (account) await api(`/skills/${encodeURIComponent(id)}`, {method: 'DELETE'});
      else await deleteSkill(id);
      const remaining = account ? await loadAccountSkills(skills) : await loadSkills();
      onSkillsChange(remaining);
      if (!remaining.length) {
        trigger.current = null;
        setArmed(false);
      }
      if (editing.id === id) setEditing(NEW_SKILL);
      setFormMessage('스킬과 저장된 효과 파일을 삭제했어요.');
    } catch {
      setFormMessage('스킬을 삭제하지 못했어요. 다시 시도해주세요.');
    } finally {
      setBusy(false);
      setConfirmDelete(null);
    }
  }

  /** 작업 탭을 바꿀 때 테스트를 멈추고 해당 양식의 영상 길이를 다시 확인합니다. */
  function openWorkspace(next: typeof workspace) {
    if (next === workspace) return;
    cancelSample();
    if (armed) toggleTest();
    else if (playingRef.current) player.current?.stop();
    setWorkspace(next);
    setConfirmDelete(null);
    setVideoReady(false);
    setVideoRevision(value => value + 1);
    setFormMessage('');
    setMessage('');
  }

  function createSkill() {
    if (!creation) setCreation(NEW_SKILL);
    openWorkspace('create');
    // 작은 창에서도 새로 열린 생성 양식으로 키보드 입력을 바로 이어갑니다.
    if (desktop) requestAnimationFrame(() => {
      editorHeading.current?.closest('section')?.querySelector<HTMLInputElement>('input:not([type="file"])')?.focus();
    });
  }

  /** 저장된 항목을 선택할 때만 편집 탭에 값을 불러옵니다. */
  function editSkill(skill: Draft) {
    cancelSample();
    openWorkspace('edit');
    if (workspace === 'edit' && (editing.id !== skill.id || editing.video !== skill.video)) {
      setVideoReady(false);
      setVideoRevision(value => value + 1);
    }
    setEditing(skill);
    setFormMessage('');
    setConfirmDelete(null);
  }

  const [sample, setSample] = useState(skillSamples[0]);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState('');
  const sampleRequest = useRef<AbortController | null>(null);
  useEffect(() => () => sampleRequest.current?.abort(), []);

  /** 작업 대상이 바뀌면 이전 요청의 결과가 새 초안으로 들어가지 않게 합니다. */
  function cancelSample() {
    sampleRequest.current?.abort();
    sampleRequest.current = null;
    setSampleLoading(false);
    setSampleError('');
  }

  /** 목록에서는 새 스킬을 시작하고, 편집기에서는 선택한 영상과 구간만 바꿉니다. */
  async function useSample(choice: SkillSample, inEditor: boolean) {
    if (busy || !saved || (!inEditor && creation?.video)) return;
    cancelSample();
    const request = new AbortController();
    sampleRequest.current = request;
    setSampleLoading(true);
    try {
      const video = await loadSkillSample(choice, request.signal);
      if (request.signal.aborted) return;
      const media = {video, videoClip: {start: 0, end: choice.duration}, videoDuration: undefined, videoSize: undefined};
      if (inEditor) {
        setDraft(value => ({...value, ...media, name: value.name.trim() || choice.name}));
      } else {
        const gesture = SKILL_POSES.find(pose => !skills.some(skill => skill.gesture === pose)) ?? '';
        setCreation(previous => {
          const value = previous ?? NEW_SKILL;
          return {...value, ...media, gesture: value.gesture || gesture, name: value.name.trim() || choice.name,
            displayMode: choice.id === 'prism-pulse' ? value.displayMode : 'fullscreen'};
        });
        openWorkspace('create');
        requestAnimationFrame(() => editorHeading.current?.focus());
      }
      setVideoReady(false);
      setVideoRevision(n => n + 1);
    } catch {
      if (!request.signal.aborted) {
        const error = '기본 영상을 불러오지 못했어요. 다시 선택해주세요.';
        if (inEditor) setFormMessage(error);
        else setSampleError(error);
      }
    } finally {
      if (sampleRequest.current === request && !request.signal.aborted) {
        sampleRequest.current = null;
        setSampleLoading(false);
      }
    }
  }

  const library = (
    <section className="panel skill-library" aria-labelledby="skill-library-title">
      <div className="panel-header">
        <h2 id="skill-library-title">내 스킬 <span className="count-badge">{skills.length}</span></h2>
        <span className="soft-tag">{account ? '계정에 저장' : localStorageLabel}</span>
      </div>
      {!skills.length && (
        <p className="skill-empty">
          {loadStatus === 'loading' ? '저장된 스킬을 불러오고 있어요.'
            : loadStatus === 'error' ? '저장된 스킬을 불러오지 못했어요.'
            : '등록된 스킬이 없어요.'}
        </p>
      )}
      {loadStatus === 'error' && <WebButton type="button" className="button secondary" onClick={retryLoad}>내 스킬 다시 불러오기</WebButton>}
      {skills.length > 0 && <ul className="skill-list">
        {skills.map(skill => {
          const selected = workspace === 'edit' && editing.id === skill.id;
          return (
            <li key={skill.id} data-selected={selected}>
              <WebButton type="button" className={desktop ? 'desktop-skill-row' : 'web-skill-row'}
                aria-pressed={selected} disabled={busy} onClick={() => {
                  editSkill(skill);
                  requestAnimationFrame(() => {
                    editorHeading.current?.focus({ preventScroll: true });
                    editorHeading.current?.scrollIntoView({ block: 'nearest' });
                  });
                }}>
                <img src={`${import.meta.env.BASE_URL}gestures/${SKILL_CARD_GUIDES[skill.gesture].image}`} alt="" />
                <span><b>{skill.name}</b><small>{SKILL_POSE_NAMES[skill.gesture]}{skill.video ? ' · 영상' : ''}{skill.audio ? ' · 음향' : ''}</small></span>
              </WebButton>
              <div className="skill-actions">
                <WebButton type="button" className="button secondary" disabled={!!playing} title={desktop ? "미리보기" : undefined}
                  aria-label={`${skill.name} 미리보기`} onClick={() => play(skill)}>
                  <Play size={15} aria-hidden="true" /><span className={desktop ? "desktop-preview-label" : undefined}>미리보기</span>
                </WebButton>
              </div>
            </li>
          );
        })}
      </ul>}
      <div className="kk-skill-sample">
        <label className="skill-preset-label">기본 영상
          <WebSelect aria-label="기본 영상 선택" value={sample.id} onChange={event => {
            cancelSample();
            setSample(skillSamples.find(item => item.id === event.target.value) ?? skillSamples[0]);
          }}>
            {skillSamples.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </WebSelect>
        </label>
        <video key={sample.id} controls playsInline preload="none" poster={sample.poster}
          src={sample.video} aria-label={sample.name + ' 미리보기'}/>
        <p>{sample.description} · {sample.duration}초</p>
        <WebButton type="button" className="button secondary" disabled={sampleLoading || busy || !saved || !!creation?.video}
          onClick={() => void useSample(sample, false)}><Plus size={15}/>{sampleLoading ? '영상 준비 중…' : '이 영상으로 스킬 만들기'}</WebButton>
        {creation?.video && <small>생성 탭에 영상이 있는 초안이 있어요.</small>}
        {sampleError && <p role="alert">{sampleError}</p>}
      </div>
    </section>
  );

  return (
    <div className={`skill-page${desktop ? '' : ' web-skill-page'}`}>
      <header className={desktop ? 'desktop-skill-toolbar' : 'web-skill-heading'}>
        <div><h1>{desktop ? '내 스킬' : '스킬'}</h1><p>손동작에 영상이나 음향을 연결하고 카메라에서 시험해 보세요.</p></div>
        <WebButton type="button" className="button primary" disabled={busy || !saved} onClick={createSkill}>
          <Plus size={17} /> 새 스킬
        </WebButton>
      </header>
      {library}
      <div className="skill-grid">
        {desktop ? (<div className={desktop ? 'desktop-work-tabs' : 'web-skill-tabs'} role="group" aria-label="스킬 작업 모드">
          <WebButton type="button" aria-pressed={workspace === 'edit'} disabled={busy}
            onClick={() => openWorkspace('edit')}><Pencil size={16} /> 편집</WebButton>
          {creation && <WebButton type="button" aria-pressed={workspace === 'create'} disabled={busy}
            onClick={() => openWorkspace('create')}><Plus size={16} /> 생성</WebButton>}
          <WebButton type="button" aria-pressed={workspace === 'test'} disabled={busy}
            onClick={() => openWorkspace('test')}><Camera size={16} /> 카메라 테스트</WebButton>
        </div>) : (
          <SegmentedControl aria-label="스킬 작업 모드" value={workspace}
            disabled={busy} onChange={value => openWorkspace(value as typeof workspace)}
            data={[
              { value: 'edit', label: '편집' },
              ...(creation ? [{ value: 'create', label: '생성' }] : []),
              { value: 'test', label: '카메라 테스트' },
            ]} />
        )}
        {workspace === 'edit' && !draft.id && <div className={desktop ? 'desktop-skill-empty' : 'web-skill-empty'}>
          <Pencil size={22} aria-hidden="true" />
          <h2>편집할 스킬을 선택하세요</h2>
          <p>{skills.length ? '내 스킬 목록에서 스킬을 고르세요.' : '새 스킬을 만들면 내 스킬 목록에 나타나요.'}</p>
          {!skills.length && <WebButton type="button" className="button secondary" disabled={busy || !saved} onClick={createSkill}>
            <Plus size={16} /> 스킬 만들기
          </WebButton>}
          {formMessage && <p role="status">{formMessage}</p>}
        </div>}
        {(workspace !== 'test' && (workspace === 'create' || draft.id)) &&
        <section className="panel skill-registration" aria-labelledby="skill-register-title">
          <div className="panel-header skill-editor-header"><h2 id="skill-register-title" ref={editorHeading} tabIndex={-1}>
            <Sparkles size={19}/> {draft.id ? '스킬 편집' : '새 스킬 만들기'}
          </h2>
            {workspace === 'edit' && draft.id &&
              <WebButton type="button" className="button secondary skill-delete-trigger"
                aria-expanded={confirmDelete === draft.id} disabled={busy}
                onClick={() => setConfirmDelete(draft.id ?? null)}><Trash2 size={16} /> 삭제</WebButton>}
          </div>
          {draft.id && confirmDelete === draft.id && (
            <div className="skill-delete-confirm" role="group" aria-label="스킬 삭제 확인">
              <p><b>‘{skills.find(skill => skill.id === draft.id)?.name ?? draft.name}’</b> 스킬을 삭제할까요?</p>
              <div>
                <WebButton type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDelete(null)}>취소</WebButton>
                <WebButton type="button" className="button danger" disabled={busy} onClick={() => {
                  if (draft.id) void remove(draft.id);
                }}>삭제 확인</WebButton>
              </div>
            </div>
          )}
          <form className="skill-form" onSubmit={submit}>
            <label>스킬 이름<WebInput value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="스킬 이름을 입력하세요" maxLength={40} required/></label>
            <p className="skill-note">발동 제스처는 스킬 목록이 열린 뒤에 사용해요.</p>
            <GesturePicker label="발동 제스처" value={draft.gesture} options={SKILL_CARDS} desktopGrid
              onChange={gesture => setDraft(current => ({ ...current, gesture }))}/>
            {draft.gesture === 'gojo' && <>
              <p className="skill-note">{SKILL_CARD_GUIDES.gojo.guide}</p>
              <label className="skill-scroll-fallback">
                <input type="checkbox" checked={draft.scrollFallback ?? false}
                  onChange={event => setDraft(value => ({ ...value, scrollFallback: event.target.checked }))} />
                <span><b>스크롤 자세로도 발동</b>
                  <small>스킬 목록과 카메라 테스트에서만 적용돼요. 손을 한 번 풀고 스크롤 자세를 취해 유지하세요.</small>
                </span>
              </label>
            </>}
            {conflict && <p role="alert" className="skill-conflict">‘{conflict.name}’에 이미 연결된 제스처예요.</p>}
            <label>기본 영상 불러오기<WebSelect value="" disabled={busy || !saved} onChange={event => {
              const choice = skillSamples.find(item => item.id === event.target.value);
              if (choice) { setFormMessage(''); void useSample(choice, true); }
            }}>
              <option value="">{sampleLoading ? '영상 준비 중…' : draft.video ? '교체할 영상 선택' : '효과 선택'}</option>
              {skillSamples.map(item => <option key={item.id} value={item.id}>{item.name} · {item.duration}초</option>)}
            </WebSelect></label>
            <div className="skill-files">
              {(['video', 'audio'] as const).map(kind => (
                <div className={`skill-file desktop-media-file ${dropTarget === kind ? 'drag-over' : ''}`} key={kind}
                  onDragOver={event => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'copy';
                    setDropTarget(kind);
                  }}
                  onDragLeave={event => {
                    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropTarget(null);
                  }}
                  onDrop={event => dropFile(kind, event)}>
                  <label><span>{kind === 'video' ? <Film size={16}/> : <Music2 size={16}/>} {kind === 'video' ? '영상 파일' : '음향 파일'}</span>
                    <small>파일을 여기에 끌어다 놓기</small>
                    {desktop && <span className="desktop-file-label">파일 선택</span>}
                    {desktop ? <input type="file" aria-label={kind === 'video' ? '영상 파일 선택' : '음향 파일 선택'}
                      className={desktop ? 'desktop-file-input' : undefined}
                      accept={FILE_TYPES[kind].accept} onChange={event => {
                      pickFile(kind, event.currentTarget.files?.[0]);
                      event.currentTarget.value = '';
                    }}/> : <FileButton key={kind + (draft[kind]?.name ?? 'empty')} accept={FILE_TYPES[kind].accept}
                      onChange={file => pickFile(kind, file ?? undefined)}>
                      {props => <WebButton {...props} type="button" className="button secondary web-media-select">
                        {kind === 'video' ? '영상 파일 선택' : '음향 파일 선택'}
                      </WebButton>}
                    </FileButton>}
                  </label>
                  {draft[kind] && <div className="skill-selected-file"><span>{draft[kind].name}{kind === 'video' && draft.videoDuration != null
                    && <small> · {draft.videoDuration.toFixed(1)}초{draft.videoSize && ` · ${draft.videoSize}`}</small>}</span><WebButton type="button" className="text-button" onClick={() => setDraft({ ...draft, [kind]: null })}>제거</WebButton></div>}
                </div>
              ))}
            </div>
            {draft.video && <VideoClipEditor key={videoRevision} file={draft.video} value={draft.videoClip}
              onChange={videoClip => setDraft(value => ({...value, videoClip}))} onReady={(ready, duration, size) => { setVideoReady(ready); if (ready) setDraft(value => ({...value, videoDuration: duration, videoSize: size})); }}/>}
            {desktop ? <fieldset className="desktop-display-modes">
              <legend>영상 표시 방식</legend>
              {Object.entries(SKILL_DISPLAY_LABELS).map(([mode, label]) => (
                <label key={mode} data-selected={draft.displayMode === mode}>
                  <input type="radio" name="display-mode" value={mode}
                    checked={draft.displayMode === mode}
                    onChange={() => setDraft(value => ({ ...value, displayMode: mode as SkillDisplayMode }))} />
                  <span className={`desktop-display-preview display-${mode}`} aria-hidden="true"><i /></span>
                  <b>{label}</b>
                </label>
              ))}
            </fieldset> :
            <label>영상 표시 방식<WebSelect value={draft.displayMode} onChange={event => setDraft({ ...draft, displayMode: event.target.value as SkillDisplayMode })}>
              {Object.entries(SKILL_DISPLAY_LABELS).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
            </WebSelect></label>}
            <p className="skill-note">원본 크기는 화면보다 클 때만 줄여요. 전체 화면 채우기는 가장자리가 잘릴 수 있어요. 비율 유지는 영상 전체를 화면 안에 맞춰요.</p>
            <p className="skill-note">영상과 음향 중 하나 이상을 추가하세요. 영상은 지정한 구간만 재생돼요. 별도 음향은 구간 시작에 맞춰 처음부터 나오고, 음향만 등록하면 최대 5초 재생돼요.</p>
            <label className="skill-volume">
              <span>음량 <output>{skillVolume(draft.volume)}%</output></span>
              {desktop ? (
                <input type="range" min="0" max={MAX_SKILL_VOLUME} step="1" aria-label="음량"
                aria-valuetext={skillVolume(draft.volume) + '%'}
                style={{ '--slider-fill': (skillVolume(draft.volume) / MAX_SKILL_VOLUME * 100) + '%' } as CSSProperties}
                value={skillVolume(draft.volume)}
                onChange={event => setDraft(value => ({ ...value, volume: event.target.valueAsNumber }))} />) : (
                <Slider thumbLabel="음량" min={0} max={MAX_SKILL_VOLUME} step={1}
                  value={skillVolume(draft.volume)} label={value => value + '%'}
                  onChange={value => setDraft(previous => ({ ...previous, volume: value }))} />
              )}
            </label>
            <div className="skill-actions desktop-skill-footer">
              <WebButton type="button" className="button secondary" onClick={() => {
                if (workspace === 'create') {
                  setCreation(null);
                  openWorkspace('edit');
                } else {
                  editSkill(skills.find(skill => skill.id === draft.id) ?? NEW_SKILL);
                }
              }}>취소</WebButton>
              <WebButton type="button" className="button secondary"
                disabled={!!playing || (!draft.video && !draft.audio) || (!!draft.video && !videoReady)}
                onClick={() => {
                  play({ ...draft, id: draft.id ?? 'preview', name: draft.name || '미리보기',
                    gesture: draft.gesture || 'fist' });
                }}><Play size={15} /> 미리보기</WebButton>
              <WebButton className="button primary" type="submit" disabled={busy || sampleLoading || !saved || !!conflict || (!!draft.video && !videoReady)}>
                {draft.id ? '변경 저장' : '스킬 만들기'}
              </WebButton>
            </div>
            {message && <p role="status" className="skill-note">{message}</p>}
            {(formMessage || loadStatus === 'error') && <p className="skill-message" role="status">{formMessage || (account ? '계정 스킬을 불러오지 못했어요. 서버 연결을 확인해주세요.' : '브라우저에서 스킬 저장 공간을 열 수 없어요.')}</p>}
          </form>
        </section>}
        <section hidden={workspace !== 'test'} className="panel skill-camera" aria-labelledby="skill-camera-title">
          <div className="panel-header"><h2 id="skill-camera-title"><Camera size={19}/> 제스처 테스트</h2><span className="soft-tag">{sideName}</span></div>
          <div className={`camera-frame skill-camera-frame ${live ? 'live' : ''}`}>
            <video ref={preview} autoPlay playsInline muted aria-label="스킬 테스트 카메라"/>
            {!live && <div className="camera-placeholder">
              <p>{camera.status === 'loading' ? '카메라를 연결하고 있어요.' : '스킬을 저장한 뒤 카메라에서 시험해보세요.'}</p>
              <WebButton type="button" className="camera-connect" disabled={camera.status === 'loading'} onClick={() => void camera.connect()}><Camera size={16}/> 카메라 연결</WebButton>
            </div>}
          </div>
          <div className="skill-test-controls">
            <WebButton type="button" className={`button ${armed ? 'secondary' : 'primary'}`} disabled={!live || !skills.length} onClick={toggleTest}>
              {armed ? <Square size={16}/> : <Play size={16}/>} {armed ? '제스처 테스트 중지' : '제스처 테스트 시작'}
            </WebButton>
            {camera.error && <p role="alert" className="skill-conflict">{camera.error}</p>}
            <p className="skill-note" role="status">{message || `저장한 자세를 ${holdLabel(holdMs)} 유지하면 효과가 한 번 재생돼요.`}</p>
          </div>
        </section>
      </div>

    </div>
  );
}
