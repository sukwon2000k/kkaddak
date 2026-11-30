import { WebSegmentedControl } from './ui/WebUI';
import { WebInput, WebButton, WebSelect } from './ui/WebUI';
import { Hand as HandIcon, List, Pencil, Plus, Search } from 'lucide-react';
import {BASIC_CONTROLS,BASIC_GESTURE_CARDS,BasicGestureSettings} from './BasicGestureSettings';
import {DEFAULT_CLICK_ITEMS,DEFAULT_SKILL_OPENER,type ClickAction} from '../../../packages/core/src/controlMenus';
import {useEffect,useRef,useState} from 'react';
import {FUNCTIONS,SPARES,bindingConflict,readBindings} from '../../../packages/core/src/catalog';
import {controlConflict,controlPoses,controlGestureName,poseOf,type ExtraBinding,type Hand,type Settings} from '../../../packages/core/src/controller';
import { SPARE_GESTURES, SpareGestureRecognizer, type SpareGesture } from '../../../packages/core/src/spareGestures';
import {BINDING_GESTURE_CARDS, GesturePicker, SPARE_GESTURE_CARDS} from './GesturePicker';
const KEY='kkaddak.extra-bindings.v1';
/** 추가 연결은 유효한 항목만 복구합니다. 기본 기능과 보류 후보는 저장할 수 없습니다. */
export function loadExtraBindings():ExtraBinding[]{try{return readBindings(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch{return[];}}
type Props={account:boolean;openClickSettings:()=>void;settings:Settings;saveSettings:(next:Settings)=>string|null;bindings:ExtraBinding[];onChange:(b:ExtraBinding[])=>void;observation:{hands:Hand[];at:number};live:boolean;connect:()=>void;practiceAllowed:boolean};
/** 기능 목록·여분 제스처·무명령 연습을 분리합니다. 이 화면에서 OS 명령은 실행하지 않습니다. */
export function FunctionSettings({account,openClickSettings,settings,saveSettings,bindings,onChange,observation,live,connect,practiceAllowed}:Props){
 const [tab,setTab]=useState('functions'),[query,setQuery]=useState(''),[group,setGroup]=useState('전체');
 const [onlyUnassigned, setOnlyUnassigned] = useState(false);
 const [basicId,setBasicId]=useState('');
 const [chosen,setChosen]=useState(''),[gesture,setGesture]=useState<ExtraBinding['gesture']>('victory'),[side,setSide]=useState<Hand['side']>('Right');
 const [practicing,setPracticing]=useState(false),[progress,setProgress]=useState(0),[passed,setPassed]=useState(false),[message,setMessage]=useState('');
 const [practiceId,setPracticeId]=useState<SpareGesture>('A01');
 const recognition=useRef(new SpareGestureRecognizer()),practiceStarts=useRef(0);
 const dialogRef=useRef<HTMLElement>(null);
 // 대화상자의 키보드 이동은 내부로 제한하고 Esc로 연습을 취소합니다.
 useEffect(()=>{if(!chosen)return;const before=document.activeElement as HTMLElement|null;const old=document.body.style.overflow;document.body.style.overflow='hidden';dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();const key=(e:KeyboardEvent)=>{if(dialogRef.current?.querySelector('dialog[open]'))return;if(e.key==='Escape'){setChosen('');setPracticing(false);}if(e.key==='Tab'){const items=Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not(dialog button),select,input')??[]);const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};window.addEventListener('keydown',key);return()=>{window.removeEventListener('keydown',key);document.body.style.overflow=old;before?.focus();};},[chosen]);
 const selected=FUNCTIONS.find(f=>f.id===chosen);
 const candidate:ExtraBinding={functionId:chosen,gesture,side,scope:'sandbox',mode:'active'};
 const conflict=chosen?(bindingConflict(candidate,bindings) ?? controlConflict(settings,[candidate])):null;
 const practiceGesture=chosen?gesture:practiceId;
 const description=SPARE_GESTURES.find(item=>item[0]===practiceGesture)!;
 /** 카메라 연습은 실행과 같은 판정기를 쓰며 명령을 호출하지 않습니다. */
 function beginPractice(){
  recognition.current.reset();practiceStarts.current=performance.now();
  setPracticing(true);setPassed(false);setProgress(0);setMessage('');
 }
 useEffect(()=>{
  if(!practicing||!live||!practiceAllowed||observation.at<practiceStarts.current)return;
  const hs=observation.hands.filter(h=>h.score >= (settings.handConfidence ?? .6) &&h.points.length===21&&h.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  const selected=hs.find(hand=>hand.side===side);
  if(!selected||new Set(hs.map(h=>h.side)).size!==hs.length){recognition.current.reset();setProgress(0);return;}
  const reading=recognition.current.push(hs,selected,poseOf(selected.points),observation.at);
  const v=reading?.id===practiceGesture?reading.progress:0;
  setProgress(v);
  if(v===1){setPassed(true);setPracticing(false);setMessage('카메라 연습에서 인식했어요.');}
 },[observation,practicing,live,side,practiceGesture,practiceAllowed]);
 useEffect(()=>{setPassed(false);setProgress(0);setPracticing(false);recognition.current.reset();setMessage('');},[chosen,gesture,side,practiceId,tab]);
 useEffect(()=>{if(!practiceAllowed||!live){setPracticing(false);recognition.current.reset();setProgress(0);}},[practiceAllowed,live]);
 /** 저장 전 충돌을 다시 검사하고 localStorage에 기록한 뒤에만 화면 연결을 갱신합니다. */
 function persist(next:ExtraBinding[]){try{if(!account)localStorage.setItem(KEY,JSON.stringify(next));onChange(next);setMessage('저장했어요. 웹에서는 기능 이름을 표시하는 모의 실행만 합니다.');return true;}catch{setMessage('저장 공간 오류로 저장하지 못했어요.');return false;}}
 function save(){const error=bindingConflict(candidate,bindings) ?? controlConflict(settings,[candidate]);if(error){setMessage(error);return;}if(!passed){setMessage('실제 명령 없는 카메라 연습을 먼저 완료해주세요.');return;}if(persist([...bindings.filter(b=>b.functionId!==chosen),candidate]))setChosen('');}
 const groups=['전체',...new Set(FUNCTIONS.map(f=>f.group))];
 const desktop = Boolean(window.kkaddakDesktop);
 const poses=controlPoses(settings);
 function editFunction(id: string) {
  if (BASIC_CONTROLS[id]) { setBasicId(id); return; }
  if ((settings.menus?.clickItems ?? DEFAULT_CLICK_ITEMS).includes(id as ClickAction)) {
   openClickSettings();
   return;
  }
  const binding = bindings.find(item => item.functionId === id);
  setGesture(binding?.gesture ?? 'victory');
  setSide(binding?.side ?? settings.side);
  setMessage('');
  setChosen(id);
 }
 const gestureCards = !desktop || tab !== 'gestures' ? [] : BASIC_GESTURE_CARDS.map(card => {
  const basic = Object.entries(BASIC_CONTROLS)
   .filter(([, control]) => control && poses[control] === card.id)
   .map(([id]) => id);
  const extra = bindings.filter(item => item.gesture === card.id).map(item => item.functionId);
  const linked = [...basic, ...extra].flatMap(id => {
   const item = FUNCTIONS.find(entry => entry.id === id);
   return item ? [item] : [];
  });
  const isSkillOpener = card.id === (settings.menus?.skillOpener ?? DEFAULT_SKILL_OPENER);
  return { ...card, linked, isSkillOpener };
 }).filter(card => `${card.name} ${card.linked.map(item => item.name).join(' ')} ${card.isSkillOpener ? '스킬 목록 열기' : ''}`
   .toLowerCase().includes(query.trim().toLowerCase()));
 const currentBasic=BASIC_CONTROLS[basicId];
 const clickOrder=settings.menus?.clickItems ?? DEFAULT_CLICK_ITEMS;
 const isUnassigned = (id: string) => !BASIC_CONTROLS[id] &&
  !clickOrder.includes(id as ClickAction) && !bindings.some(binding => binding.functionId === id) &&
  FUNCTIONS.some(item => item.id === id && item.status === 'available');
 const list=FUNCTIONS.filter(f=>{
  const control=BASIC_CONTROLS[f.id];
  const pose=control ? controlGestureName(poses[control]) : '';
  return (group==='전체'||f.group===group) && (!onlyUnassigned || isUnassigned(f.id)) &&
    `${f.name} ${f.shortcut} ${f.target} ${pose}`.toLowerCase().includes(query.trim().toLowerCase());
 });
 return <section className="function-settings">
  {!desktop && <>  <div className="section-title"><div><h2>제스처 연결</h2><p>기능을 찾고 사용할 손동작을 선택하세요.</p></div><span className="soft-tag">설정 중에는 제어 중지</span></div>
  <div className="catalog-tabs max-w-sm">
    <WebSegmentedControl aria-label="설정 목록" value={tab} onChange={setTab}
      data={[{value: 'functions', label: '기능 목록'}, {value: 'gestures', label: '제스처 모음집'}]} />
  </div>
  </>}
  {desktop && <>
   <div className="desktop-catalog-toolbar">
    <div className="desktop-segment" role="group" aria-label="설정 목록 보기">
     <WebButton type="button" aria-pressed={tab === 'functions'} onClick={() => {setTab('functions'); setOnlyUnassigned(false);}}>
      <List size={15} aria-hidden="true" /> 기능별
     </WebButton>
     <WebButton type="button" aria-pressed={tab === 'gestures'} onClick={() => {setTab('gestures'); setOnlyUnassigned(false);}}>
      <HandIcon size={15} aria-hidden="true" /> 손동작별
     </WebButton>
    </div>
    <label className="desktop-catalog-search">
     <Search size={16} aria-hidden="true" />
     <WebInput aria-label={tab === 'functions' ? '기능 검색' : '손동작 검색'}
       placeholder={tab === 'functions' ? '기능, 단축키, 앱 이름으로 검색' : '손동작 또는 연결된 기능 검색'}
       value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    <WebButton type="button" className="button secondary desktop-connect-filter" aria-pressed={onlyUnassigned} onClick={() => {
     setTab('functions'); setGroup('전체'); setQuery(''); setOnlyUnassigned(value => !value);
    }}><Plus size={16} aria-hidden="true" /> 기능 연결</WebButton>
   </div>
   {tab === 'functions' && <div className="desktop-catalog-filters" role="group" aria-label="기능 분류">
    {groups.map(category => <WebButton key={category} type="button" aria-pressed={category === group}
      onClick={() => setGroup(category)}>{category}
      <small>{FUNCTIONS.filter(item => (category === '전체' || item.group === category) &&
       (!onlyUnassigned || isUnassigned(item.id))).length}</small>
    </WebButton>)}
   </div>}
   {onlyUnassigned && <p className="desktop-connect-hint">연결할 기능을 목록에서 골라 손동작을 지정하세요.</p>}
  </>}
  {tab==='functions'?<>
   {!desktop && <div className="catalog-tools"><WebInput aria-label="기능 검색" placeholder="기능·단축키 검색" value={query} onChange={e=>setQuery(e.target.value)}/><WebSelect aria-label="기능 분류" value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</WebSelect><span>{list.length}개 기능</span></div>}
   <div className={`catalog-table${desktop ? ' desktop-catalog-table' : ''}`}><table role="table" aria-label="기능별 제스처 연결"><thead role="rowgroup"><tr><th scope="col">기능·분류</th><th scope="col">단축키·명령</th><th scope="col">적용 대상·사용 조건</th><th scope="col">{desktop ? '손동작' : '제스처 연결'}</th></tr></thead>
    <tbody role="rowgroup">{list.map(f=>{
      const control=BASIC_CONTROLS[f.id];
      const binding=bindings.find(item=>item.functionId===f.id);
      const clickIndex=clickOrder.indexOf(f.id as ClickAction);
      const basicLabel=control ? controlGestureName(poses[control])
        : clickIndex>=0 ? `클릭 목록 · ${['↑','→','←'][clickIndex]}` : null;

      const card = BASIC_GESTURE_CARDS.find(item =>
        item.id === (control ? poses[control] : clickIndex >= 0 ? poses.prepare : binding?.gesture));
      const label = basicLabel ?? card?.name ?? '제스처 미지정';

      return <tr key={f.id} role="row">
        <td role="cell"><b>{f.name}</b><small>{f.group}</small></td>
        <td role="cell"><kbd>{f.shortcut}</kbd></td>
        <td role="cell">
          {desktop && (control || clickIndex >= 0) ? 'Windows 제어' : f.target}<small>{f.condition}</small>
        </td>
        <td role="cell">{f.status==='held' ? <span className="held-badge">보류 · 연결 불가</span> : <>
          {desktop ? <WebButton type="button" className="desktop-binding-button" onClick={() => editFunction(f.id)}
            aria-label={`${f.name} ${binding || basicLabel ? '변경하기' : '연결하기'}`}>
            {card && <img src={`${import.meta.env.BASE_URL}gestures/${card.image}`} alt="" />}
            <span>{label}</span>
            {binding || basicLabel ? <Pencil size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
          </WebButton> : <>
          <WebButton type="button" className="button secondary web-binding-button" onClick={() => editFunction(f.id)}
            aria-label={`${f.name} ${binding || basicLabel ? '변경하기' : '연결하기'}`}>
            {card && <img src={`${import.meta.env.BASE_URL}gestures/${card.image}`} alt="" />}
            <span>{binding || basicLabel ? label : '연결하기'}</span>
            {binding || basicLabel ? <Pencil size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
          </WebButton>
          {binding && <small>{binding.side === 'Right' ? '오른손' : '왼손'}에 연결됨</small>}
          {binding&&<WebButton type="button" className="text-button unlink" onClick={()=>persist(bindings.filter(item=>item.functionId!==f.id))}>연결 해제</WebButton>}
          </>}
        </>}</td>
      </tr>;
    })}</tbody>
   </table>{!list.length&&<p className="catalog-empty">검색 결과가 없어요.</p>}</div>
   <div className="catalog-notice">단축키는 설명 정보예요. 같은 조합도 앱·포커스에 따라 의미가 달라요. 웹에서는 연결과 인식을 연습할 수 있어요.</div>
   <WebButton className="button secondary" disabled={!bindings.length} onClick={()=>persist([])}>추가 연결 기본값 복원 · 전부 미지정</WebButton>
  </>:<div className="gesture-library">
   {desktop && <>
    <div className="desktop-connected-grid">
      {gestureCards.map(card => <article key={card.id}>
        <header><img src={`${import.meta.env.BASE_URL}gestures/${card.image}`} alt="" /><h3>{card.name}</h3></header>
        {card.linked.map(item => <div className="gesture-linked-row" key={item.id}>
          <span>{item.name}</span>
          <WebButton type="button" className="button secondary" onClick={() => editFunction(item.id)}>변경하기</WebButton>
        </div>)}
        {card.isSkillOpener && <p>스킬 목록 열기 · 조작 편집</p>}
        {!card.linked.length && !card.isSkillOpener && <p>연결된 기능 없음</p>}
      </article>)}
    </div>
    {!gestureCards.length && <p className="catalog-empty">검색 결과가 없어요.</p>}
   </>}
   {!desktop && <>
   <div className="catalog-notice">그림은 사용 가이드의 설명용 AI 일러스트예요. 실제 촬영 사진·학습 데이터·정확도 검증 자료가 아니에요.</div>
   <div className="gesture-library-grid">{[
    ['palm','손바닥 · 이동/시작','선택한 손 / 시작 3초 / 이동 중에는 즉시 반영 / 주먹으로 정지'],
    ['fist','주먹 · 정지/해제','선택 손 주먹은 정지 / 양손 주먹 3초는 해제 기본안 / 해제 준비 즉시 버튼 놓음'],
    ['point','검지 · 메뉴 진입','주먹 → 반 구부림 전환 허용 → 검지 유지 / 메뉴에서 손 전체 이동 / 클릭 커서 고정 / 손바닥·주먹 취소'],
    ['pinch','집기 · 드래그','선택 손 / 집기 유지 이동 / 엄지·검지 벌리면 놓기 / 추적 상실 시 취소'],
    ['release','벌리기 · 놓기','손 전체를 펼칠 필요 없음 / 집게 거리 히스테리시스 적용 / 실기기 임계값 시험 필요'],
    ['scroll-flat','붙인 두 손가락 · 방향 스크롤','손끝 아래→아래 / 손끝 위→위 / 방향 유지=연속 / 수평·자세 풀기=정지 / 속도 조절 가능']
   ].map(([img,name,text])=><article className="gesture-reference" key={img}><img className={img==='scroll-flat'?'direction-reference':''} src={`${import.meta.env.BASE_URL}gestures/${img}.png`} alt={`${name} 설명용 AI 일러스트`}/><h3>{name}</h3><p>{text}</p><small>기본 설계 · 실기기 인식 검증 필요</small></article>)}</div>
   </>}
   <section className="panel spare-practice" aria-labelledby="spare-practice-title">
    <div className="panel-header"><h3 id="spare-practice-title">여분 제스처 카메라 연습</h3></div>
    <div className="spare-practice-body">
     <GesturePicker value={practiceId} onChange={setPracticeId} options={SPARE_GESTURE_CARDS}/>
     <div className="catalog-tools">
      <WebSelect aria-label="연습할 손" value={side} onChange={e=>setSide(e.target.value as Hand['side'])}>
       <option value="Right">오른손</option><option value="Left">왼손</option>
      </WebSelect>
      <WebButton className="button secondary" onClick={live?beginPractice:connect}>{live?'연습 시작':'연습용 카메라 연결'}</WebButton>
     </div>
     <p>{description[3]}</p>
     <progress aria-label="여분 제스처 연습 진행률" max="1" value={progress}/>
     <p role="status">{passed?'인식 확인':practicing?(description[4]==='motion'?'준비 자세부터 동작해보세요.':'자세를 잠깐 유지해보세요.'):'연습 중에는 명령을 실행하지 않아요.'}</p>
    </div>
   </section>
   {!desktop && <><h3>여분 제스처 모음</h3><div className="spare-grid">{SPARE_GESTURES.map(([id,code,name,guide])=><article key={id}>
    <b>{code?code+' · ':''}{name}</b><p>{guide}</p>
    <small>{id===(settings.menus?.skillOpener ?? DEFAULT_SKILL_OPENER)?'스킬 목록 열기에 사용':(bindings.filter(b=>b.gesture===id).map(b=>FUNCTIONS.find(f=>f.id===b.functionId)?.name).join(', ')||'아직 연결된 기능 없음')}</small>
   </article>)}</div>
   <div className="catalog-notice">양옆·같은 높이·평행한 두 손바닥 유지 → 창 메뉴 → 선택 손 위=띄우기 / 아래=내리기 · 웹 가상 창 시험 / 양손 검지 X·모두 종료: 보류 / 보조 손 Ctrl·Shift, 꾸미기·놀이·발표·사진 모드는 추후 아이디어예요.</div></>}
  </div>}
  {message&&<p className="catalog-message" role="status">{message}</p>}
  {currentBasic&&<BasicGestureSettings key={currentBasic} control={currentBasic} settings={settings}
    save={saveSettings} close={()=>setBasicId('')}/>}
  {selected&&<div className="modal-backdrop"><section className="binding-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="binding-title"><WebButton className="icon-button modal-close" aria-label="기능 연결 닫기" onClick={()=>{setChosen('');setPracticing(false);}}>×</WebButton><span className="soft-tag">실제 명령 없는 연결 연습</span><h2 id="binding-title">{selected.name} {bindings.some(item=>item.functionId===selected.id)?'변경하기':'연결하기'}</h2><p><kbd>{selected.shortcut}</kbd> · {selected.target}</p><p>{selected.condition}</p><ol className="binding-flow"><li>기능 선택</li><li>여분 제스처</li><li>인식 연습</li><li>충돌 검사·저장</li></ol><GesturePicker value={gesture} onChange={setGesture} options={BINDING_GESTURE_CARDS} desktopGrid/><label>사용 손<WebSelect aria-label="연결에 사용할 손" value={side} onChange={e=>setSide(e.target.value as Hand['side'])}><option value="Right">오른손</option><option value="Left">왼손</option></WebSelect></label><p className="similar-warning">혼동 주의: {SPARES.find(g=>g.id===gesture)?.warning} 자동 검출만으로 안전을 보장하지 않아요.</p><p>조건: 웹 연습 영역 / 제어 실행 중 / 선택한 손. 실제 앱 포커스를 감지하는 기능은 아직 없어요.</p>
   {!live?<WebButton className="button primary" onClick={connect}>연습용 카메라 연결</WebButton>:<WebButton className="button secondary" onClick={beginPractice}>명령 없이 연습 시작</WebButton>}
   <progress aria-label="제스처 연습 진행률" max="1" value={progress}/><p>{passed?'연습 인식 확인':practicing?(description[4]==='motion'?'준비 자세부터 동작해보세요.':`${side==='Right'?'오른손':'왼손'} 자세를 0.65초 유지해주세요.`):'카메라 연습을 완료해야 저장할 수 있어요.'}</p>
   {conflict&&<div className="error-box" role="alert">{conflict}</div>}{message&&<p role="status">{message}</p>}
   <div className="control-actions desktop-binding-footer">
    {bindings.some(item => item.functionId === chosen) && <WebButton type="button" className="button secondary"
      onClick={() => {
        if (persist(bindings.filter(item => item.functionId !== chosen))) {
          setChosen(''); setPracticing(false);
        }
      }}>연결 해제</WebButton>}
    <WebButton className="button secondary" onClick={()=>{setChosen('');setPracticing(false);}}>취소</WebButton>
    <WebButton className="button primary" disabled={!passed||!!conflict} onClick={save}>충돌 검사 후 저장</WebButton>
   </div>
  </section></div>}
 </section>;
}
