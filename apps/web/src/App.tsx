import { WebButton } from './ui/WebUI';
import { SettingsTransfer } from './SettingsTransfer';
import { Handbook } from './desktop/Handbook';
import { holdLabel, holdTime } from '../../../packages/core/src/gestureTiming';
import {ReactionSettings} from './ReactionSettings';
import { useEffect, useRef, useState } from 'react';
import { Hand as HandIcon, MousePointer2, Camera, BookOpen, List, Play, Square, ArrowUpRight, ArrowRight, ScanLine, ShieldCheck, RotateCcw, Download, X, ChevronDown, Check, Move, Maximize2, Minimize2, CircleHelp, Grip, Sparkles, Crosshair, Pause, VideoOff, ChevronRight, ArrowDown, CheckCircle2, Wand2, SlidersHorizontal, CheckCheck, Zap, FileText } from 'lucide-react';
import { Controller, DEFAULTS, validateSettings, controlConflict, controlPoses, controlGestureName, isPairedControl, POSE_NAMES, type Settings, type Point, type InputEvent, type State, poseOf, normalizeHandSides, migrateHandednessSettings, migrateScrollSettings } from '../../../packages/core/src/controller';
import { desktopToggleRequired } from '../../../packages/core/src/twoHandMotion';
import { useVision } from './useVision';
import { FunctionSettings, loadExtraBindings } from './FunctionSettings';
import { Skills } from './Skills';
import { useGojoPhoto } from './useGojoPhoto';
import { SkillPlayer, type SkillPlayerHandle } from './SkillPlayer';
import { SkillSelectionMenu } from './SkillSelectionMenu';
import { loadAccountSkills, loadSkills, type Skill } from './skillStorage';
import { ControlEditor, type ControlEditorPanel } from './ControlEditor';
import { DirectionalMenu } from './DirectionalMenu';
import { ACTION_OPTIONS, DEFAULT_CLICK_ITEMS, DEFAULT_SKILL_OPENER, SKILL_OPENERS, orderedSkills } from '../../../packages/core/src/controlMenus';
import { FUNCTIONS, readBindings } from '../../../packages/core/src/catalog';
import type { Hand, ExtraBinding } from '../../../packages/core/src/controller';
import { ApiError, api, jsonRequest, type Account } from './accountApi';
import { AccountPage, asset, type TestMode } from './SitePages';
import { DownloadPage, HomePage } from './homepage/HomePage';
import { HomeBackdrop } from './homepage/components/HomeBackdrop';
import { PracticeGallery, PRACTICE_STEPS } from './PracticeGallery';
import { useDesktopMedia } from './desktop/useDesktopMedia';
import { DesktopHeader } from './desktop/DesktopHeader';
import { DesktopSidebar } from './desktop/DesktopSidebar';
import { DesktopControl } from './desktop/DesktopControl';
import './desktopBridge';
const ROUTES = ['home','lab','skills','guide','settings','logs','download','login','signup','find-id','find-password','reset','account','desktop-linked'];
// 세 화면은 같은 카메라 입력을 사용하므로 화면 사이를 이동할 때 연결을 유지합니다.
const CAMERA_PAGES = ['lab', 'skills', 'settings'];
const ACCOUNT_ROUTES = ['login','signup','find-id','find-password','reset','account'];
function currentPage() {
  const route = location.hash.slice(1).split('?')[0];
  return ROUTES.includes(route) ? route : window.kkaddakDesktop ? 'login' : 'home';
}
const STORAGE = 'kkaddak.settings.v3.5';
const commandNames = { click: '일반 클릭', double: '더블클릭', right: '우클릭', dragStart: '드래그 시작', dragEnd: '드래그 놓기', zoomIn: '확대', zoomOut: '축소', desktop: '바탕화면 표시·복귀 후보', scroll: '스크롤', shortcut: '추가 기능', skill: '스킬 효과' };
type Log = { time: string; action: string; result: string; source: string; at?: number; x?: number; y?: number };
function loadSettings(): Settings {
  try { const v = JSON.parse(localStorage.getItem(STORAGE) || 'null'); if(v&&!validateSettings(v))return v;
    // 예전 상하 쓸기 후보는 제거됐습니다. 새 창 메뉴를 한 번 켜고 나머지 설정을 보존합니다.
    const previousMotion=migrateScrollSettings(JSON.parse(localStorage.getItem('kkaddak.settings.v3.2')||'null'));
    if(previousMotion)return {...previousMotion,desktopCandidate:true};
    const recent=migrateScrollSettings(JSON.parse(localStorage.getItem('kkaddak.settings.v3.1')||'null'));
    if(recent)return {...recent,desktopCandidate:true};
    const previous=migrateScrollSettings(JSON.parse(localStorage.getItem('kkaddak.settings.v3')||'null'));
    if(previous)return {...migrateHandednessSettings(previous),desktopCandidate:true};
    // 구버전의 메뉴·해제 동작은 새 기준과 다릅니다. 손 선택·커서 감도만 유효한 범위에서 옮깁니다.
    const old=JSON.parse(localStorage.getItem('kkaddak.settings.v1')||'null');
    const next={...structuredClone(DEFAULTS),...(old?{side:old.side,smoothing:old.smoothing,sensitivity:old.sensitivity}:{})};
    return !validateSettings(next)?next:structuredClone(DEFAULTS); }
  catch { return structuredClone(DEFAULTS); }
}
/** 파일 다운로드는 사용자 기기에서만 생성합니다. 실행 로그에 영상·계정 정보는 포함하지 않습니다. */
function saveFile(name: string, data: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** 웹 테스트 어댑터와 UI입니다. 입력 대상은 stage 내부로 제한됩니다. */
export default function App() {
  const desktop = window.kkaddakDesktop;
  const systemName = desktop?.platform === 'darwin' ? 'macOS' : 'Windows';
  const [dark, setDark] = useState(() => Boolean(desktop) && localStorage.getItem('kkaddak.desktop.theme') !== 'light');
  useEffect(() => {
    if (!desktop) return;
    localStorage.setItem('kkaddak.desktop.theme', dark ? 'dark' : 'light');
    desktop.setTheme?.(dark);
  }, [desktop, dark]);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoading, setAccountLoading] = useState(!desktop);
  const [guest, setGuest] = useState(false);
  const [hideOnStart, setHideOnStart] = useState(() => localStorage.getItem('kkaddak.desktop.hide-on-start') !== 'false');
  const desktopMedia = useDesktopMedia(desktop);
  const [starting, setStarting] = useState(false);
  const startAttempt = useRef(0);
  const [sync, setSync] = useState('');
  const [settingsOwner, setSettingsOwner] = useState<string | null>(null);
  const cloudReady = !!account && settingsOwner === account.id;
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [syncError, setSyncError] = useState<'load' | 'save' | null>(null);
  const [skillAttempt, setSkillAttempt] = useState(0);
  const desktopSignalAt = useRef(0);
  const remoteSnapshot = useRef('');
  const saveSequence = useRef<Promise<unknown>>(Promise.resolve());
  const [testMode, setTestMode] = useState<TestMode>('guide');
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [practiceDone, setPracticeDone] = useState(false);
  const [stepSuccess, setStepSuccess] = useState(false);
  const approach = PRACTICE_STEPS[step];
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillLoad, setSkillLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const skillPlayer = useRef<SkillPlayerHandle>(null);
  const [extras,setExtras]=useState<ExtraBinding[]>(loadExtraBindings);
  const [observation,setObservation]=useState<{hands:Hand[];at:number}>({hands:[],at:0});
  const navRef=useRef(currentPage());
  const [shortcutPreview,setShortcutPreview]=useState('추가 기능을 연결하면 이름과 명령이 이곳에 표시돼요.');
  const [desktopDirty,setDesktopDirty]=useState(false);
  const scrollArea=useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const dispatch = useRef<(e: InputEvent) => void>(() => {}), engine = useRef<Controller | null>(null);
  if (!engine.current) engine.current = new Controller(settings, e => dispatch.current(e));
  engine.current.extras=extras;
  const skillOpener = settings.menus?.skillOpener ?? DEFAULT_SKILL_OPENER;
  const prayerOpener = skillOpener === DEFAULT_SKILL_OPENER;
  const skillOpenerName = SKILL_OPENERS.find(item => item.id === skillOpener)?.name;
  const menuSkills = orderedSkills(skills, settings.menus);
  engine.current.skillBindings=menuSkills;
  const controls = controlPoses(settings);
  const startHold = holdLabel(holdTime(settings, 'startHold'));
  const releaseHold = holdLabel(holdTime(settings, 'releaseHold'));
  const skillHold = holdTime(settings, 'skillHold');
  const showScrollImage = ['scroll','point','victory'].includes(controls.scroll);
  const scrollDirectionLabel = showScrollImage ? '손끝' : '제어 손의 손바닥';
  const [view, setView] = useState<State>({ ...engine.current.state });
  const [selectedHandVisible, setSelectedHandVisible] = useState(false);
  const [controlEditorPanel, setControlEditorPanel] = useState<ControlEditorPanel>('custom');
  const [settingsSection, setSettingsSection] = useState('기능·제스처');
  const [nav, setNav] = useState(currentPage), [test, setTest] = useState('move'), [help, setHelp] = useState(false);
  const [warning, setWarning] = useState(''), [notice, setNotice] = useState('카메라를 연결하고 시작 제스처를 보여주세요.'), [logs, setLogs] = useState<Log[]>([]);
  const [counts, setCounts] = useState({ click: 0, double: 0, right: 0, drop: 0, manual: 0 });
  const [card, setCard] = useState<Point>({ x: .07, y: .38 }), [dragging, setDragging] = useState(false), [context, setContext] = useState(false), [scale, setScale] = useState(1), [minimized, setMinimized] = useState(false), [finished, setFinished] = useState(false);
  const stage = useRef<HTMLDivElement>(null), dragElement = useRef<HTMLDivElement>(null), zone = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ offset: Point; source: string } | null>(null), pointer = useRef<Point>({ x: .5, y: .5 }), lastUI = useRef(0), mounted = useRef(true);
  const addLog = (action: string, result: string, source = '손 인식', e?: InputEvent) => {
    const item: Log = { time: new Date().toISOString(), action, result, source, ...(e ? { at: e.at, x: +e.x.toFixed(4), y: +e.y.toFixed(4) } : {}) };
    setLogs(v => [item, ...v].slice(0, 200)); setNotice(`${action} · ${result}`);
  };
  const stop = () => {
    startAttempt.current++;
    desktopMedia.stop();
    desktop?.stop();
    const controller = engine.current!;
    controller.stop();
    skillPlayer.current?.stop();
    if (dragRef.current) endDrag(true);
    if (mounted.current) {
      setStarting(false);
      setView({ ...controller.state, pointer: { ...controller.state.pointer } });
    }
  };

  useEffect(() => {
    // 설치형은 실행할 때마다 로그인 카드에서 계정 또는 게스트 모드를 선택합니다.
    if (desktop) return;
    let cancelled = false;
    api<Account>('/auth/me').then(user => { if (!cancelled) setAccount(user); }).catch(() => {}).finally(() => {
      if (!cancelled) setAccountLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const accountId = account?.id;
  const saveOwner = useRef(accountId);
  saveOwner.current = accountId;
  const desktopMode = accountId ? 'account' : guest ? 'guest' : null;

  function startGuest() {
    setGuest(true);
    openNav('lab');
  }

  function updateAccount(user: Account | null) {
    setGuest(false);
    setAccount(user);
  }

  // 미디어는 손동작 실행 또는 편집에 처음 진입할 때 읽습니다. 홈 방문만으로 영상 전체를 받지 않습니다.
  const [mediaRequested, setMediaRequested] = useState(false);
  useEffect(() => {
    if (CAMERA_PAGES.includes(nav)) setMediaRequested(true);
  }, [nav]);

  useEffect(() => {
    if (!mediaRequested || accountLoading) return;
    let cancelled = false;
    setSkillLoad('loading');
    setSkills([]);
    (accountId ? loadAccountSkills() : loadSkills()).then(items => {
      if (!cancelled) { setSkills(items); setSkillLoad('ready'); }
    }).catch(() => { if (!cancelled) setSkillLoad('error'); });
    return () => { cancelled = true; };
  }, [mediaRequested, accountLoading, accountId, skillAttempt]);

  useEffect(() => {
    let cancelled = false;
    setSettingsOwner(null);
    setSync('');
    setSyncError(null);
    if (accountId) {
      api<{settings: Settings; bindings: ExtraBinding[]} | null>('/settings').then(value => {
        if (cancelled) return;
        if (value && validateSettings(value.settings)) throw Error('계정 설정의 형식을 확인할 수 없어요. 다시 불러와주세요.');
        const next = value?.settings ?? structuredClone(DEFAULTS);
        const bindings = value ? readBindings(value.bindings) : [];
        stop(); setSettings(next); setExtras(bindings); engine.current!.settings = structuredClone(next);
        remoteSnapshot.current = JSON.stringify({settings: next, bindings});
        setSettingsOwner(accountId);
      }).catch(error => { if (!cancelled) { setSyncError('load'); setSync(error.message); } });
    } else {
      const next = loadSettings();
      setSettings(next); setExtras(loadExtraBindings()); engine.current!.settings = next;
    }
    return () => { cancelled = true; };
  }, [accountId, loadAttempt]);

  useEffect(() => {
    if (!accountId || !cloudReady) return;
    const payload = JSON.stringify({settings, bindings: extras});
    let cancelled = false;
    // 저장 요청을 순서대로 보내 마지막 편집이 이전 편집에 덮이지 않게 합니다.
    const timer = setTimeout(() => {
      saveSequence.current = saveSequence.current.catch(() => {}).then(async () => {
        if (cancelled) return;
        if (payload === remoteSnapshot.current) {
          setSyncError(null);
          setSync('계정 설정 동기화됨');
          return;
        }
        setSyncError(null);
        setSync('계정 설정 저장 중…');
        try {
          await api('/settings', {method:'PUT', headers:{'Content-Type':'application/json'}, body:payload});
          // 요청 중 사용자가 값을 되돌려도 다음 요청은 서버가 실제 받은 값과 비교합니다.
          if (saveOwner.current !== accountId) return;
          remoteSnapshot.current = payload;
          if (!cancelled) setSync('계정 설정 저장됨');
        } catch (error) {
          if (saveOwner.current !== accountId) return;
          remoteSnapshot.current = '';
          if (!cancelled) {
            setSyncError('save');
            setSync(error instanceof Error ? error.message : '계정 설정을 저장하지 못했어요.');
          }
        }
      });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [accountId, cloudReady, settings, extras, saveAttempt]);

  useEffect(() => {
    function followHash() { showPage(currentPage()); }
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, []);

  useEffect(() => desktop?.onPointerError?.(() => {
    setWarning(`${systemName}에서 마우스 입력을 받지 못했어요.`);
  }), [desktop]);

  useEffect(() => desktop?.onStopped(() => {
    stop(); setNotice(`${systemName} 제어를 중지했어요.`);
  }), []);

  useEffect(() => {
    if (desktop && !desktopMode && !ACCOUNT_ROUTES.includes(nav)) openNav('login');
  }, [desktop, desktopMode, nav]);

  /** 재생이 끝나거나 메뉴를 닫았을 때 기본 조작으로 돌아갈 준비를 합니다. */
  function finishSkill(status: string) {
    if (!engine.current?.finishSkill()) return;
    setView({ ...engine.current.state });
    setNotice(status);
  }

  const gojoPhoto = useGojoPhoto(nav==='lab'&&view.skillMenu==='select'&&menuSkills.some(skill=>skill.gesture==='gojo'));

  const vision = useVision((raw, at) => {
    const s = settingsRef.current;
    const hands = normalizeHandSides(raw,s.flipLabels);
    const selected = hands.find(h => h.side === s.side && h.score >= (s.handConfidence ?? .6));
    if(navRef.current!=='lab')engine.current!.stop();
    const wasActive = engine.current!.state.active;
    const wasPlayingSkill = engine.current!.state.skillMenu === 'playing';
    const skillImagePose = navRef.current==='lab'&&engine.current!.state.skillMenu==='select'
      ? gojoPhoto(vision.video.current,selected,selected?poseOf(selected.points):'other',at) : null;
    const result = engine.current!.push(hands, at, skillImagePose);
    if (wasPlayingSkill && result.skillMenu !== 'playing') {
      desktopMedia.stop();
      skillPlayer.current?.stop();
    }
    if (!result.active) result.pose = selected ? poseOf(selected.points) : 'other';
    pointer.current = { ...result.pointer };
    if (desktop && navRef.current === 'lab') {
      if (result.tracking && at-desktopSignalAt.current >= 250) {
        desktop.input({command:'heartbeat'}); desktopSignalAt.current=at;
      }
      if (result.active && result.tracking && (result.mode==='커서 이동' || result.phase==='drag')) desktop.input({command:'move', ...result.pointer});
      if (wasActive && !result.active) { desktop.stop(); engine.current!.stop(); }
    }
    if (!desktop && test === 'finish' && wasActive && !result.active && result.phase === 'off') {
      setStepSuccess(true);
      setNotice('해제 동작을 확인했어요.');
    }
    if (result.active && result.tracking && test === 'move' &&
        inside(scrollArea.current, result.pointer) && Array.from(stage.current?.querySelectorAll('[data-photo]') ?? []).some(el => inside(el,result.pointer))) setStepSuccess(true);
    if (dragRef.current?.source === '손 인식') moveCard(result.pointer);
    if (performance.now() - lastUI.current > 55) { setObservation({hands,at});setSelectedHandVisible(Boolean(selected)); setView({ ...result, pointer: { ...result.pointer } }); lastUI.current = performance.now(); }
  }, () => {
    stop();
    setSelectedHandVisible(false);
    setObservation({ hands: [], at: 0 });
  });
  // 카메라가 연결되면 실험실에서만 시작 제스처를 기다립니다. 설정의 연습은 제어를 켜지 않습니다.
  useEffect(()=>{if(!desktop&&vision.status==='ready'&&navRef.current==='lab'){engine.current!.start();setView({...engine.current!.state});}},[vision.status]);
  useEffect(()=>{
    // 손을 추적하는 동안에만 입력 중단 여부를 검사합니다.
    if (!desktop && (nav !== 'lab' || vision.status !== 'ready')) return;
    const timer=setInterval(()=>{
      const controller=engine.current!;
      const before=controller.state.mode,wasPlaying=controller.state.skillMenu==='playing';
      controller.watchdog(performance.now(), Boolean(desktop));
      if (desktop && controller.state.listening) desktop.input({ command: 'pulse' });
      if (wasPlaying && controller.state.skillMenu !== 'playing') {
        desktopMedia.stop();
        skillPlayer.current?.stop();
      }
      if(before!==controller.state.mode){setView({...controller.state}); if(!controller.state.active && !controller.state.listening)desktop?.stop();}
    },150);
    return()=>clearInterval(timer);
  },[desktop, nav, vision.status]);

  useEffect(() => {
    mounted.current = true;
    const hidden = () => { if (!desktop && document.hidden) { stop(); setNotice('탭을 벗어나 제어를 중지했어요. 돌아온 뒤 시작을 눌러주세요.'); } };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return;
      if (desktopMedia.cancel()) return;
      stop();
      setHelp(false);
      setContext(false);
      setNotice('Esc로 제어를 중지했어요.');
    };
    document.addEventListener('visibilitychange', hidden); window.addEventListener('keydown', key);
    return () => { mounted.current = false; engine.current!.stop(); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('keydown', key); };
  }, []);
  function rectPoint(p: Point) { const r = stage.current!.getBoundingClientRect(); return { x: r.left + p.x*r.width, y: r.top + p.y*r.height }; }
  function inside(el: Element | null, p: Point) { if (!el || !stage.current) return false; const r = el.getBoundingClientRect(), q = rectPoint(p); return q.x >= r.left && q.x <= r.right && q.y >= r.top && q.y <= r.bottom; }
  function beginDrag(p: Point, source: string) {
    if (!inside(dragElement.current, p)) return false;
    setFinished(false); setContext(false); dragRef.current = { offset: { x: p.x-card.x, y: p.y-card.y }, source }; setDragging(true); return true;
  }
  function moveCard(p: Point) { if (dragRef.current) setCard({ x: Math.max(.02, Math.min(.70, p.x-dragRef.current.offset.x)), y: Math.max(.08, Math.min(.72, p.y-dragRef.current.offset.y)) }); }
  function endDrag(cancelled = false) {
    if (!dragRef.current) return '이동 중인 카드 없음';
    const source = dragRef.current.source; dragRef.current = null; setDragging(false);
    const a = dragElement.current?.getBoundingClientRect(), b = zone.current?.getBoundingClientRect();
    const ok = !cancelled && a && b && a.left+a.width/2 >= b.left && a.left+a.width/2 <= b.right && a.top+a.height/2 >= b.top && a.top+a.height/2 <= b.bottom;
    if (ok) { setFinished(true); setCounts(v => ({ ...v, [source === '손 인식' ? 'drop' : 'manual']: v[source === '손 인식' ? 'drop' : 'manual']+1 })); }
    return cancelled ? '취소 · 입력 해제' : ok ? '목표 영역에 놓기 성공' : '목표 영역 밖에 놓음';
  }
  dispatch.current = e => {
    if (e.command === 'skill') {
      const skill = skills.find(item => item.id === e.functionId);
      const started = skill && (desktop
        ? desktopMedia.play(skill, finishSkill)
        : skillPlayer.current?.play(skill, finishSkill));
      if (!started) finishSkill('스킬 효과를 재생할 수 없어요.');
      return;
    }
    if (desktop) {
      if (e.command === 'shortcut') {
        addLog(FUNCTIONS.find(item=>item.id===e.functionId)?.name ?? '추가 기능', '설치형에서 아직 실행을 지원하지 않아요', '손 인식', e);
        return;
      }
      desktop.input(e);
      addLog(commandNames[e.command], `${systemName} 제어 요청`, '손 인식', e);
      return;
    }
    if (e.command === 'dragStart') { addLog(commandNames[e.command], beginDrag(e, '손 인식') ? '카드 잡기' : '카드를 가리킨 뒤 집어주세요', '손 인식', e); return; }
    if (e.command === 'dragEnd') { const result = endDrag(e.cancelled); if (result === '목표 영역에 놓기 성공') setStepSuccess(true); addLog(commandNames[e.command], result, '손 인식', e); return; }
    if(e.command==='scroll'){
      const el=scrollArea.current;if(el){const before=el.scrollTop;el.scrollTop+=e.value??0;if(test === 'scroll' && el.scrollTop !== before)setStepSuccess(true);addLog('스크롤',`${(e.value??0)>0?'아래 내용':'위쪽 내용'} · 웹 영역`,'손 인식',e);}else addLog('스크롤','스크롤 테스트 탭에서 확인해주세요.','손 인식',e);return;
    }
    if(e.command==='shortcut'){
      const f=FUNCTIONS.find(f=>f.id===e.functionId);if(f){setShortcutPreview(`${f.name} · ${f.shortcut} · ${f.target}`);addLog(f.name,'웹 모의 실행 · 실제 단축키 전송 없음','손 인식',e);}return;
    }
    if(['zoomIn','zoomOut','desktop'].includes(e.command)){
      if(e.command==='zoomIn')setScale(v=>Math.min(1.5,v+(e.value??.05)));
      if(e.command==='zoomOut')setScale(v=>Math.max(.65,v-(e.value??.05)));
      if(e.command==='desktop'){
        // 이 조건은 웹이 관리하는 가상 창에만 사용합니다. 실제 OS 상태를 안다고 가정하지 않습니다.
        const required=desktopToggleRequired(minimized,e.value);
        if(!required){addLog(commandNames[e.command],e.value===1?'이미 내려진 가상 창 · 토글 생략':'이미 열린 가상 창 · 토글 생략','손 인식',e);return;}
        setMinimized(v=>!v);setDesktopDirty(false);
      }
      addLog(commandNames[e.command],'웹 가상 창에만 적용','손 인식',e);return;
    }
    const hit = Array.from(stage.current?.querySelectorAll<HTMLElement>(`[data-action="${e.command}"]`) ?? []).find(item => inside(item, e));
    if (!inside(scrollArea.current, e) || !inside(hit ?? null, e)) { addLog(commandNames[e.command], '대상 밖 · 해당 타일에 커서를 올려주세요', '손 인식', e); return; }
    setCounts(v => ({ ...v, [e.command]: v[e.command as 'click' | 'double' | 'right']+1 }));
    if (e.command === 'right') setContext(true);
    if (e.command === 'click' || e.command === 'double') setPhoto(hit?.dataset.photo ?? null);
    if (test === e.command) setStepSuccess(true);
    addLog(commandNames[e.command], '성공', '손 인식', e);
  };
  function updateSettings(next: Settings, bindings = extras) {
    if (accountLoading || (accountId && !cloudReady)) {
      const message = '계정 설정을 불러온 후에 변경할 수 있어요.';
      setWarning(message);
      return message;
    }
    const error = validateSettings(next) ?? controlConflict(next, bindings);
    if (error) { setWarning(error); return error; }
    try { if (!accountId) localStorage.setItem(STORAGE, JSON.stringify(next)); }
    catch {
      const message = '브라우저 저장 공간에 설정을 저장하지 못했어요.';
      setWarning(message);
      return message;
    }
    stop(); setSettings(next); engine.current!.settings = structuredClone(next); setWarning('');
    setNotice(accountId ? '변경 사항을 적용했어요. 계정 저장 상태는 내 설정에서 확인하세요.' : '설정을 저장했어요. 제어 시작을 다시 눌러주세요.');
    return null;
  }
  /** 설정 가져오기는 설정값과 추가 연결을 함께 적용하고 저장 실패 시 이전 연결값을 돌립니다. */
  function importSettings({ settings: next, bindings }: { settings: Settings; bindings: ExtraBinding[] }) {
    const key = 'kkaddak.extra-bindings.v1';
    let previous: string | null = null;
    try {
      if (!accountId) {
        previous = localStorage.getItem(key);
        localStorage.setItem(key, JSON.stringify(bindings));
      }
    } catch {
      return '저장 공간에 손동작 연결을 기록하지 못했어요.';
    }
    const error = updateSettings(next, bindings);
    if (error) {
      if (!accountId) {
        try {
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
        } catch {
          return '설정 적용에 실패했고 이전 연결을 복구하지 못했어요.';
        }
      }
      return error;
    }
    setExtras(bindings);
    return null;
  }

  // 화면을 바꿀 때 제어를 해제하고 새 화면의 첫 안내부터 보여줍니다.
  function showPage(n: string) {
    if (!desktop && !CAMERA_PAGES.includes(n) && CAMERA_PAGES.includes(navRef.current)) {
      vision.disconnect();
    } else {
      stop();
    }
    setWarning(''); navRef.current=n; setNav(n); setContext(false);
    if (desktop) document.getElementById('desktop-workspace')?.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openNav(n: string) {
    if (currentPage() !== n || location.hash.includes('?')) history.pushState(null, '', '#' + n);
    showPage(n);
  }
  function chooseTest(next: string) {
    setTest(next); setContext(false); setPhoto(null); setStepSuccess(false);
    setCard({x:.07,y:.38}); setFinished(false);
    scrollArea.current?.scrollTo(0,0);
  }
  function openPractice(mode: TestMode) {
    setTestMode(mode); setStep(0); setPracticeDone(false);
    chooseTest(mode === 'guide' ? 'move' : 'click'); openNav('lab');
  }
  function guidedStep(index: number) {
    if (index >= PRACTICE_STEPS.length) {
      stop(); vision.disconnect(); setPracticeDone(true); return;
    }
    setStep(index); chooseTest(PRACTICE_STEPS[index].id);
  }
  function resetTests() { stop(); setCounts({ click:0,double:0,right:0,drop:0,manual:0 }); setCard({ x:.07,y:.38 }); setScale(1); setMinimized(false); setFinished(false); setContext(false); setNotice('테스트 결과를 초기화했어요.'); }
  const running = view.active, menu = view.phase==='menu';
  const customMenu = settings.menus?.custom?.find(item => item.id === view.menuId);
  const menuItems = customMenu?.items ?? settings.menus?.clickItems ?? DEFAULT_CLICK_ITEMS;
  const clickOrder = settings.menus?.clickItems ?? DEFAULT_CLICK_ITEMS;
  const clickHints = ['손을 위로 이동','손을 오른쪽으로 이동','손을 왼쪽으로 이동'];
  const clickArrows = ['↑','→','←'];
  const menuNames = menuItems.map(id => ACTION_OPTIONS.find(action => action.id === id)?.name ?? '');
  const highlightedSlot = view.selection ? ['click','double','right','cancel'].indexOf(view.selection) : undefined;
  useEffect(() => {
    if (!desktop || !view.listening) return;
    const skillOpen = view.skillMenu === 'release' || view.skillMenu === 'select';
    const windowOpen = view.windowMenu;
    desktop.overlay({
      active: view.active,
      hide: hideOnStart,
      lost: view.phase === 'lost',
      mode: view.mode,
      title: skillOpen ? '스킬 목록' : windowOpen ? '창 조작' : customMenu?.name ?? '클릭 목록',
      kind: skillOpen ? 'skills' : windowOpen ? 'windows' : menu ? 'menu' : view.phase === 'opening' ? 'opening' : '',
      labels: skillOpen ? menuSkills.map(skill => skill.name) : windowOpen ? ['↑ 창 띄우기', '↓ 창 내리기'] : menuNames,
      selected: skillOpen ? menuSkills.findIndex(skill => skill.gesture === view.skillCandidate)
        : windowOpen ? (view.windowSelection === 'up' ? 0 : view.windowSelection === 'down' ? 1 : -1)
        : highlightedSlot ?? -1,
      progress: view.progress,
    });
  }, [view, settings, skills, desktop, hideOnStart]);
  const live = vision.status === 'ready', ready = live && running && view.tracking && selectedHandVisible && !['release','resume','lost','skill'].includes(view.phase);
  /** 첫 연결과 재개가 같은 버튼에서 이어지도록 다음 행동을 한 곳으로 모읍니다. */
  async function primaryAction(deviceId?: string) {
    if (starting || running || view.listening) {
      stop();
      setNotice('제어를 멈췄어요. 시작 버튼으로 다시 시작할 수 있어요.');
      return;
    }
    if (!live) {
      void vision.connect(deviceId);
      return;
    }
    if (desktop) {
      if (!desktopMode || (desktopMode === 'account' && !cloudReady)) {
        setNotice('제어를 시작하려면 계정 설정을 먼저 불러와야 해요.');
        return;
      }

      // 화면 이동이나 카메라 해제 뒤에는 늦게 돌아온 시작 응답을 무시합니다.
      const attempt = ++startAttempt.current;
      setStarting(true);
      const result = await (desktop.macArmResult ? desktop.macArmResult(desktopMode) : desktop.arm(desktopMode)).catch(() => false);
      if (attempt !== startAttempt.current) return;
      setStarting(false);
      if (result !== true) {
        const reasons = {
          shortcut: '비상 정지 단축키 Control + Option + F12를 등록할 수 없어요. 다른 앱의 단축키 설정을 확인해 주세요.',
          session: '로그인 상태를 확인할 수 없어요. 다시 로그인하거나 게스트로 시작해 주세요.',
          accessibility: '시스템 설정의 손쉬운 사용에서 까딱을 허용해 주세요.',
          helper: 'Mac 입력 도구가 응답하지 않아요. 까딱을 응용 프로그램에 옮기고 완전히 종료한 뒤 다시 열어 주세요.',
        };
        const detail = typeof result === 'string' ? reasons[result] : '앱 연결과 비상 정지 단축키를 확인해 주세요.';
        setNotice(`${systemName} 입력을 시작하지 못했어요. ${detail}`);
        return;
      }
    }
    engine.current!.start();
    setView({ ...engine.current!.state });
    setNotice(`‘${controlGestureName(controls.start)}’ 자세를 ${startHold} 유지하세요.`);
  }
  const loading = vision.status === 'loading';
  const canStop = starting || running || view.listening;
  let primaryLabel = '시작 제스처 감지 켜기';
  if (canStop) primaryLabel = '즉시 제어 중지';
  else if (loading) primaryLabel = '연결하는 중…';
  else if (!live) primaryLabel = vision.status === 'error' ? '다시 연결하기' : '카메라 연결하기';
  const nextHint = desktop && live && running
    ? (view.tracking ? view.mode : '선택한 손을 보여주면 제어를 이어갈 수 있어요.')
    : !live ? '먼저 카메라를 연결해주세요.' : !selectedHandVisible ? `${settings.side === 'Right' ? '오른손' : '왼손'} 전체가 카메라 안에 보이게 해주세요.` : !running
    ? `${view.listening ? '' : '감지를 켠 뒤 '}${controlGestureName(controls.start)} 자세를 ${startHold} 유지하세요.`
    : ['click','double','right'].includes(test) ? `사진 위로 이동 → ${controlGestureName(controls.stop)} → ${controlGestureName(controls.prepare)} 유지 → 손 전체를 원하는 방향으로 이동`
    : test === 'move' ? '사진 카드 하나 위로 커서를 옮겨보세요.'
    : test === 'finish' ? `‘${controlGestureName(controls.release)}’ 자세를 양손으로 ${releaseHold} 유지하세요.`
    : test === 'drag' ? `카드 위에서 ${controlGestureName(controls.drag)} → 옮긴 뒤 자세 풀기`
    : test === 'scroll' ? `${controlGestureName(controls.scroll)} 자세에서 ${scrollDirectionLabel}의 위·아래 방향을 유지하세요.`
    : '양옆·평행 손바닥을 0.8초 유지하면 창 메뉴가 열려요. 그 전에는 두 손을 벌리거나 모아 확대·축소해요.';
  return <div className={`app ${ready ? 'input-ready' : ''} site-app ${!desktop ? 'web-blue' : ''} ${!desktop && nav === 'home' ? 'home-cyber' : ''} ${desktop ? 'desktop-app' : ''} ${desktop ? 'desktop-session' : ''} ${dark ? 'desktop-dark' : ''}`}>
    {!desktop && <HomeBackdrop vivid={nav === 'home' || nav === 'download'} />}
    {desktop && (
      <DesktopSidebar page={nav} open={openNav} account={account} guest={guest} />
    )}
    {!desktop && <a className="web-skip-link" href="#web-content" onClick={event => {
      event.preventDefault();
      document.getElementById('web-content')?.focus();
    }}>본문으로 바로가기</a>}
    <header className="topbar site-topbar">
      <a className="brand" href="#home" onClick={e=>{e.preventDefault();desktop ? openNav('lab') : openNav('home');}} aria-label="까딱 홈"><img src={asset('brand/kkaddak-desktop-logo.png')} alt="까딱 KKADDAK"/></a>
      {desktop && <DesktopHeader live={live} loading={loading} handVisible={selectedHandVisible}
        running={running && view.tracking} dark={dark} onToggleTheme={() => setDark(value => !value)} />}
      {!desktop && (
        <nav className="main-nav" aria-label="메인 메뉴">
          {[['home', '홈'], ['lab', '테스트'], ['settings', '설정'], ['skills', '스킬'], ['guide', '설명서']].map(([id, label]) => (
            <WebButton key={id} className={nav === id ? 'active' : ''} aria-current={nav === id ? 'page' : undefined} onClick={() => {
              if (id !== nav) openNav(id);
            }}>
              {label}
            </WebButton>
          ))}
        </nav>
      )}
      {!desktop && (
        <div className="topbar-status">
          <WebButton className="button primary header-download" onClick={() => openNav('download')}><Download /> 다운로드</WebButton>
          <WebButton className="button secondary" disabled={accountLoading} onClick={() => openNav(account ? 'account' : 'login')}>
            {account ? '내 계정' : '로그인'}
          </WebButton>
          {(live || loading) && (
            <WebButton className="icon-button camera-off" onClick={() => {
              vision.disconnect();
              setSelectedHandVisible(false);
            }} aria-label="카메라 끄기"><VideoOff size={18} /></WebButton>
          )}
        </div>
      )}
    </header>
    <main id={desktop ? 'desktop-workspace' : 'web-content'} tabIndex={desktop ? undefined : -1} data-web-page={desktop ? undefined : nav}>
      {nav==='desktop-linked' && <section className="account-page"><div className="account-card"><h1>Google 인증 완료</h1><p>까딱 앱으로 돌아가주세요.</p></div></section>}
      {nav==='home' && <HomePage open={openNav} practice={openPractice}/>}
      {nav==='download' && <DownloadPage practice={() => openPractice('guide')} installHelp={() => openNav('guide')} />}
      {ACCOUNT_ROUTES.includes(nav) && (
        <AccountPage
          key={nav}
          controlSummary={cloudReady ? {
            hand: settings.side === 'Right' ? '오른손' : '왼손',
            holdMs: skillHold,
            customCount: extras.length,
          } : syncError === 'load' ? 'error' : 'loading'}
          page={nav === 'account' && !account ? 'login' : nav}
          account={account}
          onAccount={updateAccount}
          open={openNav}
          onGuestStart={desktop && !account ? startGuest : undefined}
        />
      )}
      {(['settings','guide','logs'].includes(nav)) &&
      <div className={`site-page-title ${desktop && nav !== 'logs' ? 'section-hero' : 'web-page-heading'}`}>
        <div><h1>{{settings:'내 설정',skills:'내 스킬',guide:'설명서',logs:'실행 기록'}[nav]}</h1>
          {nav==='settings'&&<p>손동작에 연결할 기능과 반응 속도를 내게 맞춰요.</p>}
          {nav==='skills'&&<p>손동작을 골라 영상이나 음향을 연결하고 카메라로 시험해요.</p>}
          {nav==='guide'&&<p>손 모양과 동작 순서를 확인하고, 입력이 끊겼을 때 해결 방법을 찾아보세요.</p>}
        </div>
        {nav==='settings'&&<div className="section-actions"><span role="status">{sync || (!account ? (desktop ? '이 PC에 저장돼요.' : '이 브라우저에 저장돼요.') : '')}</span>{syncError === 'save' && <WebButton onClick={() => setSaveAttempt(value => value + 1)}>다시 저장</WebButton>}<WebButton className="button secondary" onClick={()=>openPractice('custom')}><Play size={16}/> {desktop ? '제어 화면 열기' : '내 설정 테스트'}</WebButton></div>}
      </div>}
      {desktop ? (
        <div hidden={nav !== 'lab'}>
          <DesktopControl
            vision={vision}
            settings={settings}
            handVisible={selectedHandVisible}
            onSettings={() => {
              setSettingsSection('기능·제스처');
              openNav('settings');
            }}
            side={settings.side}
            onSide={side => { if (side !== settings.side) updateSettings({ ...settings, side }); }}
            running={running}
            listening={view.listening}
            lost={view.phase === 'lost'}
            starting={starting}
            progress={view.progress}
            mode={view.mode}
            startPose={controlGestureName(controls.start)}
            startHold={startHold}
            notice={notice}
            onAction={deviceId => void primaryAction(deviceId)}
            hideOnStart={hideOnStart}
            onHideChange={checked => {
              setHideOnStart(checked);
              localStorage.setItem('kkaddak.desktop.hide-on-start', String(checked));
            }}
          />
        </div>
      ) : CAMERA_PAGES.includes(nav) && (
      <div className="lab-shell" hidden={nav!=='lab'}>
        <div className="site-page-title practice-title"><div><h1>브라우저 테스트</h1><p>연습용 브라우저에서 손동작을 테스트해 보세요.</p></div>
          {!desktop&&<WebButton className="button secondary" onClick={()=>openNav('home')}>테스트 종료</WebButton>}
        </div>
        {!desktop&&<div className="practice-tabs" role="group" aria-label="테스트 방식"><WebButton aria-pressed={testMode==='guide'} onClick={()=>openPractice('guide')}><BookOpen size={18}/> 처음 사용해요</WebButton><WebButton aria-pressed={testMode==='custom'} onClick={()=>openPractice('custom')}><SlidersHorizontal size={18}/> {desktop ? '제어 화면 열기' : '내 설정 테스트'}</WebButton></div>}
        <section className={`control-bar ${running?'is-running':''}`}>
          <div className="control-state"><span className="control-indicator"><MousePointer2 size={21}/></span><div><span className="field-eyebrow">{view.listening?'현재 모드':'다음 단계'}</span><b role="status">{view.listening?view.mode:nextHint}</b>{view.listening&&<div className="control-progress"><progress value={view.progress} max="1"/><small>{view.phase==='start'||view.phase==='release'?`${view.phase==='start'?startHold:releaseHold} 유지 · `:view.skillMenu==='preparing'?'목록 열기 · ':'메뉴/동작 시험 · '}{Math.round(view.progress*100)}%</small></div>}</div></div>
          <div className="control-actions"><div className="hand-select" aria-label="제어 손 선택"><WebButton aria-pressed={settings.side==='Left'} className={settings.side==='Left'?'selected':''} onClick={()=>updateSettings({...settings,side:'Left'})}>왼손</WebButton><WebButton aria-pressed={settings.side==='Right'} className={settings.side==='Right'?'selected':''} onClick={()=>updateSettings({...settings,side:'Right'})}>오른손</WebButton></div>
            <WebButton
              className={`button ${canStop ? 'danger' : 'primary'} main-action`}
              disabled={loading}
              onClick={() => void primaryAction()}
            >
              {canStop ? <Square size={16}/> : live ? <Play size={17} fill="currentColor"/> : <Camera size={18}/>}
              {primaryLabel}
            </WebButton>
          </div>

        </section>
        {menuSkills.length>0&&<p className="skill-entry-hint"><Sparkles size={16}/> {prayerOpener ? '두 손을 세워 모아 약 0.8초 유지하세요.' : `제어 손으로 ‘${skillOpenerName}’ 자세를 약 0.65초 유지하세요.`} 스킬 목록이 커서 옆에 열려요.</p>}
        <div className="lab-grid">
          <section className="camera-panel panel">
            {!desktop && (testMode==='guide' ? <div className="practice-instructions">
              <ol>{PRACTICE_STEPS.map((item,i)=><li key={item.id} className={i===step?'current':''} aria-current={i===step?'step':undefined}>{item.label}</li>)}</ol>
              <h2>{practiceDone?'가이드를 마쳤어요':approach.title}</h2>
              {!practiceDone&&<><p>{nextHint}</p><img src={asset(`gestures/${approach.art}`)} alt={approach.label+' 자세 예시'}/></>}
            </div> : <div className="practice-instructions custom-task">
              <h2>내 제스처 확인</h2><label>테스트할 기능<select value={test} onChange={e=>chooseTest(e.target.value)}><option value="move">커서 이동</option><option value="click">클릭</option><option value="double">더블클릭</option><option value="right">우클릭</option><option value="drag">드래그</option><option value="scroll">스크롤</option><option value="motion">양손 행동</option></select></label>
              <p>{nextHint}</p><WebButton className="text-button" onClick={()=>openNav('settings')}>설정으로 돌아가기 <ArrowRight size={16}/></WebButton>
            </div>)}

            <div className="panel-header"><h2><Camera size={18}/> 카메라</h2><span className="panel-meta">{live?'LIVE':'PREVIEW'}</span></div>
            <div className={`camera-frame ${live?'live':''}`}><video ref={vision.video} autoPlay muted playsInline/><canvas ref={vision.canvas}/>{!live&&<div className="camera-placeholder"><div className="scan-hand"><HandIcon size={69} strokeWidth={1.1}/><span className="scan-corner tl"/><span className="scan-corner tr"/><span className="scan-corner bl"/><span className="scan-corner br"/><i className="scan-dot"/></div><b>{loading?'손을 만날 준비 중…':'카메라에 손을 보여주세요'}</b><p>{loading?'모델을 불러오고 있어요. 잠시만 기다려주세요.':'손 전체가 보이는 밝은 곳에서 시작하면 좋아요.'}</p><WebButton className="camera-connect" disabled={loading} onClick={() => void vision.connect()}><Camera size={16}/>{loading?'연결하는 중…':vision.status==='error'?'다시 연결':'카메라 연결'}</WebButton></div>}{live&&<><span className="live-chip"><i/> LIVE</span><span className="hand-chip">{settings.side==='Right'?'오른손':'왼손'} 모드</span></>}</div>
            {vision.error&&<div className="error-box" role="alert"><b>연결을 확인해주세요</b><p>{vision.error}</p><WebButton onClick={() => void vision.connect()}>다시 시도 <ArrowRight size={14}/></WebButton></div>}
            <div className="camera-info"><div><span className={`detection-dot ${live&&selectedHandVisible?'detected':''}`}/><b>{live&&selectedHandVisible?'선택한 손을 찾았어요':live?'선택한 손을 찾고 있어요':'아직 연결되지 않았어요'}</b></div><span>{live?POSE_NAMES[view.pose]:'연결 대기'}</span></div>
            <div className="hand-diagnostics">선택: {settings.side==='Right'?'오른손':'왼손'} · 감지: {live?(observation.hands.filter(h=>h.score>=(settings.handConfidence ?? .6)).map(h=>h.side==='Right'?'오른손':'왼손').join(', ')||'없음'):'카메라 대기'}</div><div className="privacy-note"><ShieldCheck size={17}/><span>카메라 영상은 <b>내 기기 안에서만</b> 처리돼요.</span></div>
            <details className="technical"><summary>인식 상태 자세히 보기 <ChevronDown size={14}/></summary><div className="metric-row"><span>유효 추론<b>{live?vision.stats.fps:'—'} <small>FPS</small></b></span><span>최근 추론 시간<b>{live?vision.stats.inference:'—'} <small>ms</small></b></span><span>처리 방식<b>{live?vision.backend:'대기'}</b></span></div><p>좌우가 반대로 잡히면 내 설정에서 ‘좌우 판정 반전’을 바꿔주세요.</p></details>
            {!desktop && testMode==='guide'&&<div className="guided-buttons"><WebButton className="button secondary" disabled={!step||practiceDone} onClick={()=>guidedStep(step-1)}>이전 단계</WebButton><WebButton className="button primary" onClick={()=>practiceDone ? openPractice('custom') : guidedStep(step+1)}>{practiceDone?'내 설정 테스트':step === PRACTICE_STEPS.length - 1 ? '가이드 마치기' : stepSuccess ? '다음 단계' : '이 단계 건너뛰기'} <ArrowRight size={16}/></WebButton></div>}
            <div className="recognition-result" role="status">
              <b>{desktop ? '제어 상태' : stepSuccess ? '동작 확인 완료' : '인식 결과'}</b>
              <span>{notice}</span>
            </div>
          </section>
          {!desktop && <section className="test-panel panel">
            <div className={`stage stage-${test} gallery-stage`} ref={stage} id="test-stage" aria-label="손동작 연습 영역" onContextMenu={e=>e.preventDefault()}>
              {test!=='motion' ? <PracticeGallery gallery={scrollArea} photo={photo} openPhoto={setPhoto} drag={test==='drag'} action={test==='double'||test==='right'?test:'click'}>
                <><div className={`drop-zone ${finished?'complete':''}`} ref={zone}>{finished?<CheckCircle2 size={39} strokeWidth={1.4}/>:<Grip size={39} strokeWidth={1.4}/>}<b>{finished?'딱, 잘 놓았어요!':'보관함'}</b><span>{finished?'목표 영역에 카드 놓기 성공':'자세를 풀면 카드가 놓여요'}</span></div><div className={`drag-card ${dragging?'dragging':''}`} ref={dragElement} style={{left:`${card.x*100}%`,top:`${card.y*100}%`}} onPointerDown={e=>{if(running)return;const r=stage.current!.getBoundingClientRect();const p={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};if(beginDrag(p,'직접 조작'))e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(dragRef.current?.source!=='직접 조작')return;const r=stage.current!.getBoundingClientRect();moveCard({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});}} onPointerUp={()=>{if(dragRef.current?.source==='직접 조작')addLog('카드 놓기',endDrag(),'직접 조작');}} onPointerCancel={()=>endDrag(true)}><img className="draggable-photo" src={asset('practice/coast.webp')} alt=""/><b>동해 바다</b></div><div className="drag-instruction"><span><b>{controlGestureName(controls.drag)}</b></span><ArrowRight size={15}/><span>↔ <b>옮기기</b></span><ArrowRight size={15}/><span>🖐 <b>놓기</b></span></div></>
              </PracticeGallery> : <div className="motion-space"><div className="motion-status" role="status"><span>TWO-HAND LAB</span><b>{running&&view.phase==='motion'?view.mode:'양옆·평행 손바닥 0.8초 → 창 메뉴 · 벌리기/모으기 → 확대/축소'}</b><small>메뉴 준비: 양옆·같은 높이·평행 · 선택 손 ↑ 띄우기 / ↓ 내리기 · 취소/다시 준비: 한 손 모양을 0.35초 풀기</small>{running&&view.phase==='motion'&&view.progress>0&&<progress aria-label="양손 준비 진행" max={1} value={view.progress}/>}</div><div className={`mock-window ${minimized?'minimized':''}`} style={{transform:`scale(${scale})`}}><div className="window-bar"><i/><i/><i/><span>나만의 작은 창</span><Maximize2 size={12}/></div><div className="window-content"><span className="window-eyebrow">MAKE ROOM FOR PLAY</span><div className="sun-art"><span>✳</span><i/><b/></div><strong>조금 더 크게,<br/>조금 더 자유롭게.</strong></div></div>{minimized&&<WebButton className="restore-window" onClick={()=>{setMinimized(false);setDesktopDirty(true);addLog('외부 창 변경 모사','직접 복원 · 토글 상태 주의','직접 조작');}}><Maximize2 size={22}/>내려둔 창 복원하기</WebButton>}<div className="motion-legend"><span><Maximize2 size={14}/> {Math.round(scale*100)}%</span><span>{minimized?'창 내려짐':'창 열림'}</span></div><div className="desktop-controls"><label><input type="checkbox" checked={settings.desktopCandidate} onChange={e=>updateSettings({...settings,desktopCandidate:e.target.checked})}/> 양옆·평행 손바닥 유지 → 창 선택 메뉴</label><WebButton onClick={()=>{setMinimized(v=>!v);setDesktopDirty(true);addLog('외부 창 변경 모사','수동 상태 변경','직접 조작');}}>외부 창 변경 모사</WebButton><p>{desktopDirty?'외부 창 변경을 모사했어요. 웹은 현재 가상 창 상태만 확인해요. 실제 Windows에서 Win+D 복귀는 보장하지 않아요.':'상하 쓸기 대신 메뉴에서 골라요. 메뉴 중 확대·축소는 잠기며 이미 목표 상태면 토글하지 않아요. 웹 가상 창만 조작해요.'}</p></div></div>}
              {running&&view.windowMenu&&<div className="window-gesture-menu" role="group" aria-label="양손 창 선택 메뉴"><span>창 조작 선택</span><div className={view.windowSelection==='up'?'chosen':''}><Maximize2 size={21}/><b>↑ 창 띄우기</b><small>{settings.side==='Right'?'오른손':'왼손'}을 위로 조금 이동</small></div><div className={view.windowSelection==='down'?'chosen':''}><Minimize2 size={21}/><b>↓ 창 내리기</b><small>{settings.side==='Right'?'오른손':'왼손'}을 아래로 조금 이동</small></div><progress aria-label="창 메뉴 선택 진행" max={1} value={view.windowSelection?view.progress:0}/><p>방향을 유지하면 선택 · 손 모양을 풀면 취소</p></div>}
              {context&&<div className="context-menu"><b><List size={17}/> 우클릭 메뉴</b><span>메뉴 열기 테스트 성공</span><WebButton onClick={()=>setContext(false)}>메뉴 닫기 <X size={14}/></WebButton></div>}
              {view.listening&&<div className={`virtual-pointer ${dragging?'pinching':''}`} style={{left:`${view.pointer.x*100}%`,top:`${view.pointer.y*100}%`}}><MousePointer2 size={28} fill={dragging?'#ef795d':'#658dff'}/>{view.progress>0&&<svg className="progress-ring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="21"/><circle cx="25" cy="25" r="21" style={{strokeDasharray:132,strokeDashoffset:132*(1-view.progress)}}/></svg>}</div>}
              {(view.skillMenu==='release'||view.skillMenu==='select')&&<SkillSelectionMenu
                phase={view.skillMenu} prayerOpener={prayerOpener} skills={menuSkills} pointer={view.pointer} pose={view.skillCandidate}
                close={()=>finishSkill('스킬 선택을 취소했어요.')}/>}
              {running&&menu&&<DirectionalMenu label={customMenu?.name ?? '클릭 목록'} names={menuNames} highlighted={highlightedSlot}
                style={{left:`${Math.max(20,Math.min(80,view.pointer.x*100))}%`,top:`${Math.max(28,Math.min(72,view.pointer.y*100))}%`}}>
                <span className="menu-stick-label">{customMenu && view.menuReady ? '유지해서 선택' : '원하는 방향으로 이동'}</span>
                <i className="menu-stick" style={{transform:`translate(${view.menuOffset.x*47}px,${view.menuOffset.y*47}px)`}}/>
              </DirectionalMenu>}
            </div>
            <div className="shortcut-preview" role="status">{shortcutPreview}</div><div className="test-results"><span>{live && selectedHandVisible ? <CheckCircle2 size={15}/> : <HandIcon size={15}/>} {live ? (selectedHandVisible ? '선택한 손 인식됨' : '선택한 손 찾는 중') : '카메라 연결 대기'}</span><b>클릭 {counts.click+counts.double+counts.right}<small>회</small></b><b>놓기 {counts.drop}<small>회</small></b><span className="manual-count">직접 조작 {counts.manual}회</span></div>
          </section>}
        </div>
        <section hidden={Boolean(desktop)} className="live-feedback" aria-live="polite"><span className="feedback-icon"><Zap size={18}/></span><div><span>지금 이렇게 해보세요</span><p>{running?nextHint:notice}</p></div><WebButton onClick={()=>openNav('logs')}>실행 기록 <ArrowRight size={15}/></WebButton></section>
        
      </div>
      )}
      {nav==='skills'&&<Skills key={accountId ?? 'guest'} account={Boolean(accountId)} observation={observation} side={settings.side} camera={vision} holdMs={skillHold} handConfidence={settings.handConfidence ?? .6}
        skills={skills} onSkillsChange={setSkills} loadStatus={skillLoad} retryLoad={() => setSkillAttempt(value => value + 1)} player={skillPlayer}/>}
      <SkillPlayer playerRef={skillPlayer}/>
      {nav === 'guide' && (
        <Handbook web={!desktop}
          openDownload={() => openNav('download')}
          openControl={() => desktop ? openNav('lab') : openPractice('guide')}
          openSkills={() => openNav('skills')}
          openSettings={() => { setSettingsSection('설정 백업'); openNav('settings'); }} />
      )}
      {nav === 'settings' && (accountLoading || (accountId && !cloudReady)) && <section className="settings-load-status">
        <p role="status">{syncError === 'load' ? '계정 설정을 불러오지 못했어요.' : '저장된 설정을 확인하고 있어요.'}</p>
        {syncError === 'load' && <WebButton onClick={() => setLoadAttempt(value => value + 1)}>설정 다시 불러오기</WebButton>}
      </section>}
      {nav==='settings' && !accountLoading && (!accountId || cloudReady) && <section className="settings-page">
        <aside className="settings-navigation"><div className="settings-categories" role="group" aria-label="내 설정 분류">
          {[
            ['기능·제스처', '기능에 손동작 연결', HandIcon],
            ['조작 편집', '클릭·스킬·내 목록 구성', List],
            ['반응·손 설정', '제어할 손과 움직임 조절', SlidersHorizontal],
            ['설정 백업', '설정 가져오기와 내보내기', Download],
          ].map(([item, detail, Icon]) => {
            const SettingIcon = Icon as typeof HandIcon;
            return <WebButton className={desktop ? undefined : "justify-start text-left"} key={String(item)} type="button" aria-pressed={settingsSection===item}
              onClick={()=>{setWarning('');setControlEditorPanel('custom');setSettingsSection(String(item));}}><SettingIcon size={19}/>
                <span><b>{String(item)}</b><small>{String(detail)}</small></span></WebButton>;
          })}
        </div></aside>
        <div className="settings-content">
        {settingsSection==='조작 편집'&&<ControlEditor initialPanel={controlEditorPanel} settings={settings} extras={extras} skills={skills} save={updateSettings} openSkills={()=>openNav('skills')}/>}
        {settingsSection==='반응·손 설정'&&<ReactionSettings settings={settings} save={updateSettings}>
          <div className="settings-buttons">
            <WebButton className="button secondary" onClick={() => updateSettings({
              ...structuredClone(DEFAULTS), bindings: settings.bindings, startPose: settings.startPose,
              releasePose: settings.releasePose, scrollPose: settings.scrollPose, menus: settings.menus,
            })}>반응·손 설정 기본값</WebButton>
          </div>
          {warning && <div role="alert" className="error-box">{warning}</div>}
        </ReactionSettings>}
        {settingsSection === '설정 백업' && <SettingsTransfer
          onImport={importSettings}
          onExport={() => saveFile('kkaddak-settings-v5.json', JSON.stringify({schema: 5, settings, bindings: extras}, null, 2))}
        />}
        {settingsSection==='기능·제스처'&&<FunctionSettings openClickSettings={()=>{
          setControlEditorPanel('click');
          setSettingsSection('조작 편집');
          requestAnimationFrame(()=>{
            const section=document.getElementById('click-menu-settings');
            section?.focus({preventScroll:true});
            section?.scrollIntoView({block:'start',inline:'nearest'});
          });
        }} settings={settings} saveSettings={updateSettings} bindings={extras} onChange={setExtras} account={Boolean(accountId)} observation={observation} live={live} connect={()=>void vision.connect()} practiceAllowed={nav==='settings'}/>}
        </div>
      </section>}
      {nav==='logs'&&<section className="panel logs-panel"><div className="panel-header"><h2>이번 세션의 기록 <span className="count-badge">{logs.length}</span></h2><div className="log-actions"><WebButton className="text-button" onClick={()=>setLogs([])} disabled={!logs.length}>비우기</WebButton><WebButton className="button secondary" disabled={!logs.length} onClick={()=>{const csv=['시간,동작,결과,입력 출처',...logs.map(l=>[l.time,l.action,l.result,l.source].map(x=>'"'+x.replaceAll('"','""')+'"').join(','))].join('\n');saveFile('kkaddak-session.csv','\uFEFF'+csv,'text/csv;charset=utf-8');}}>CSV</WebButton><WebButton className="button primary" disabled={!logs.length} onClick={()=>saveFile('kkaddak-session.json',JSON.stringify({app:'KKADDAK 0.6.9',exportedAt:new Date().toISOString(),userAgent:navigator.userAgent,settings,camera:vision.stats,counts,logs},null,2))}><Download size={15}/> JSON 내보내기</WebButton></div></div>{!logs.length?<div className="empty-state"><span><List size={38} strokeWidth={1.4}/></span><h3>첫 움직임을 기다리고 있어요</h3><p>테스트에서 명령을 실행하면 이곳에 남아요.<br/>손 인식과 직접 조작은 따로 구분해요.</p><WebButton className="button primary" onClick={()=>openNav('lab')}>테스트 시작하러 가기 <ArrowRight size={16}/></WebButton></div>:<div className="log-table-wrap"><table><thead><tr><th>실행 시간</th><th>명령</th><th>결과</th><th>입력 방식</th></tr></thead><tbody>{logs.map((l,i)=><tr key={i}><td>{new Date(l.time).toLocaleTimeString('ko-KR')}</td><td><b>{l.action}</b></td><td>{l.result}</td><td><span className={`source-tag ${l.source==='손 인식'?'hand-source':''}`}>{l.source}</span></td></tr>)}</tbody></table></div>}<div className="log-footnote"><ShieldCheck size={15}/> 카메라 영상은 저장하지 않아요. 기록은 이번 탭에 최대 200개까지 남고, 새로고침하면 사라져요.</div></section>}
      <footer className="site-footer"><span className="footer-brand">까딱 <b>KKADDAK</b></span><span>카메라 영상은 내 기기에서 처리</span></footer>
    </main>
    {warning&&nav!=='settings'&&<div className="toast" role="alert">{warning}<WebButton onClick={()=>setWarning('')} aria-label="경고 닫기"><X size={16}/></WebButton></div>}
    {help&&<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setHelp(false);}}><section className="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><WebButton className="icon-button modal-close" onClick={()=>setHelp(false)} aria-label="도움말 닫기"><X size={21}/></WebButton><span className="modal-tag">LET'S GET STARTED</span><h2 id="help-title">처음이라면,<br/>이렇게 시작해요.</h2><div className="help-steps"><div><span>1</span><p><b>연결하고</b>카메라 연결을 누르고 권한을 허용해요.</p></div><div><span>2</span><p><b>손을 보여주고</b>왼손·오른손을 고른 뒤 손 전체를 보여줘요.</p></div><div><span>3</span><p><b>시작하고</b>{isPairedControl(controls.start)?'양손으로':'선택한 손으로'} ‘{controlGestureName(controls.start)}’ 자세를 {startHold} 유지해요.</p></div><div><span>4</span><p><b>가볍게 까딱</b>클릭·드래그·방향 스크롤·양손 행동을 시험해요.</p></div></div><div className="help-hint"><span>Esc</span> 언제든 제어를 중지할 수 있어요.</div><WebButton className="button primary" onClick={()=>{setHelp(false);openNav('guide');}}>제스처를 먼저 볼게요 <ArrowRight size={17}/></WebButton><WebButton className="modal-skip" onClick={()=>setHelp(false)}>바로 시작할게요</WebButton></section></div>}
  </div>;
}
