import { GESTURE_TIMING, holdLabel, holdTime, type GestureTimingKey, type GestureTimingSettings } from './gestureTiming';
import {DEFAULT_CLICK_ITEMS, DEFAULT_SKILL_OPENER, validMenus, type MenuSettings} from './controlMenus';
import { oneHandGesture, pairGesture, SPARE_GESTURES, SpareGestureRecognizer, type BindableGesture, type SpareGesture } from './spareGestures';
import { TwoHandMotion } from './twoHandMotion';
import { SkillMenu, type SkillBinding, type SkillGesture, type SkillImagePose, type SkillMenuPhase } from './skillMenu';
/** 화면과 독립적인 판정 코어. 모든 명령은 웹 어댑터로만 전달하며 OS 입력을 만들지 않습니다. */
export type Point = { x:number; y:number; z?:number };
export type Hand = { side:'Left'|'Right'; score:number; points:Point[] };
export type Pose = 'palm'|'fist'|'point'|'hook'|'pinch'|'victory'|'scroll'|'other';
export type ControlGesture = Exclude<Pose, 'other'> | Exclude<SpareGesture, 'C04' | 'F12'>;
export type Binding = 'move'|'stop'|'prepare'|'drag';
export type Command = 'click'|'double'|'right'|'dragStart'|'dragEnd'|'zoomIn'|'zoomOut'|'desktop'|'scroll'|'shortcut'|'skill';
export type InputEvent = { command:Command; x:number; y:number; at:number; cancelled?:boolean; value?:number; functionId?:string };
export type ExtraBinding = { functionId:string; gesture:BindableGesture; side:Hand['side']; scope:'sandbox'; mode:'active' };
export type Settings = GestureTimingSettings & { side:Hand['side']; flipLabels:boolean; smoothing:number; sensitivity:number; menuHold:number; selectHold:number; motion:boolean; desktopCandidate:boolean; scrollSpeed:number; handConfidence?:number; edgeMargin?:number; bindings:Record<Binding,ControlGesture>; startPose?:ControlGesture; releasePose?:ControlGesture; scrollPose?:ControlGesture; menus?:MenuSettings };
export const DEFAULTS:Settings = {side:'Right',flipLabels:false,smoothing:.38,sensitivity:1.35,menuHold:350,selectHold:300,motion:true,desktopCandidate:true,scrollSpeed:400,bindings:{move:'palm',stop:'fist',prepare:'point',drag:'pinch'}};
export const POSE_NAMES:Record<Pose,string> = {palm:'손바닥 펴기',fist:'주먹 쥐기',point:'검지만 펴기',hook:'검지 반쯤 구부리기',pinch:'엄지·검지 집게',victory:'검지·중지 V',scroll:'두 손가락 가로 스크롤',other:'구분 중'};
export const BINDING_NAMES:Record<Binding,string> = {move:'커서 이동',stop:'커서 정지',prepare:'클릭 목록 열기',drag:'드래그'};
export type State = {mode:string;pointer:Point;pose:Pose;progress:number;selection:'click'|'double'|'right'|'cancel'|null;active:boolean;paused:boolean;hands:number;listening:boolean;tracking:boolean;phase:string;menuReady:boolean;menuId?:string;menuOffset:Point;windowMenu:boolean;windowSelection:'up'|'down'|null;skillMenu:SkillMenuPhase;skillCandidate:SkillGesture|null};
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
/** 세 관절 사이 각도를 계산합니다. 회전에 강하도록 화면의 단순 y 비교를 사용하지 않습니다. */
function angle(a: Point, b: Point, c: Point) {
  const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y };
  return Math.acos(clamp((u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1), -1, 1)) * 180 / Math.PI;
}
/** 관절 21개를 손 크기로 정규화해 후보 자세를 구분합니다. 임계값은 실사용 검증 전입니다. */
export function poseOf(p: Point[], wasPinching = false, wasScrolling = false): Pose {
  if (p.length !== 21 || p.some(q => !Number.isFinite(q.x) || !Number.isFinite(q.y))) return 'other';
  const scale = Math.max(.025, dist(p[0], p[9]));
  if (isScrollPose(p,wasScrolling)) return 'scroll';
  const straight = [5, 9, 13, 17].map(i => angle(p[i], p[i + 1], p[i + 3]) > 155 && dist(p[i + 3], p[0]) > dist(p[i + 1], p[0]) * 1.08);
  const othersClosed = !straight[1] && !straight[2] && !straight[3];
  const indexAngle = angle(p[5], p[6], p[8]);
  // 주먹에서는 엄지·검지 끝이 화면에서 겹칠 수 있습니다. 거리만으로 집기를 판정하지 않습니다.
  const reach=dist(p[5],p[8])/Math.max(.015,dist(p[5],p[6]));
  const tipOut=dist(p[8],p[0])/Math.max(.025,dist(p[6],p[0]));
  const thumbOut=dist(p[2],p[4])/scale;
  const tightFist=othersClosed&&!straight[0]&&reach<.95&&tipOut<.85;
  if(tightFist)return 'fist';
  const pinch=dist(p[4],p[8])/scale<(wasPinching?.34:.22)
    && reach>(wasPinching?.80:.95) && tipOut>(wasPinching?.80:.88)
    && thumbOut>(wasPinching?.32:.38);
  if(pinch)return 'pinch';
  if (straight.every(Boolean)) return 'palm';
  if (straight[0] && straight[1] && !straight[2] && !straight[3]) return 'victory';
  if (straight[0] && othersClosed) return 'point';
  if (othersClosed && indexAngle > 65 && indexAngle <= 155 && dist(p[8], p[0]) > dist(p[6], p[0]) * .85) return 'hook';
  if (othersClosed && !straight[0]) return 'fist';
  return 'other';
}
/** 사용자 좌우 판정만 처리합니다. 좌표를 뒤집거나 비선택 손으로 제어권을 넘기지 않습니다. */
export function normalizeHandSides(hands:Hand[],flipLabels=false):Hand[]{return hands.filter(h=>h.side==='Left'||h.side==='Right').map(h=>({...h,side:flipLabels?(h.side==='Right'?'Left':'Right'):h.side}));}
/** 0.3의 기본 반전 오류를 한 번 바로잡습니다. 새 저장소에 저장된 이후 사용자 보정은 유지합니다. */
export function migrateHandednessSettings(previous:Settings):Settings{return {...structuredClone(previous),flipLabels:false};}
/** 메뉴 전용 선택 벡터. 카메라 미러링에 맞춘 손바닥 중심 이동이며 실제 클릭 좌표와 독립적입니다. */
export function menuMovement(center:Point,origin:Point,scale:number):Point{return{x:-(center.x-origin.x)/Math.max(.025,scale),y:(center.y-origin.y)/Math.max(.025,scale)};}
/** 작은 떨림·대각선은 선택하지 않습니다. 이미 선택한 방향에는 더 작은 이탈 임계값을 사용합니다. */
export function menuChoice(offset:Point,previous:State['selection']):State['selection']{
 const x=offset.x,y=offset.y,ax=Math.abs(x),ay=Math.abs(y);
 if(Math.min(ax,ay)>Math.max(ax,ay)*.8)return null;
 const candidate:State['selection']=ax>ay?x>0?'double':'right':y<0?'click':'cancel';
 return Math.max(ax,ay)>=(candidate===previous?.16:.24)?candidate:null;
}
/**
 * 두 손가락의 평행성과 벌어지는 비율로 스크롤과 V를 구분합니다.
 * 손끝 간격 하나만 엄격하게 비교하지 않아 손가락 두께·작은 굽힘·원근 차이를 허용합니다.
 */
export function isScrollPose(p:Point[],wasScrolling=false):boolean {
 if(p.length!==21||p.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)))return false;
 const scale=Math.max(.025,dist(p[0],p[9]),dist(p[5],p[17])*.65);
 const fingers=[5,9].every(i=>angle(p[i],p[i+1],p[i+3])>140&&dist(p[i],p[i+3])>scale*.60);
 const closed=[13,17].every(i=>angle(p[i],p[i+1],p[i+3])<160);
 const a={x:p[8].x-p[5].x,y:p[8].y-p[5].y},b={x:p[12].x-p[9].x,y:p[12].y-p[9].y};
 const parallel=(a.x*b.x+a.y*b.y)/Math.max(.00001,Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y));
 const gap=dist(p[8],p[12]),rootGap=Math.max(scale*.06,dist(p[5],p[9]));
 // 진입보다 유지 기준을 조금 넓혀 경계 떨림이 V 기능으로 바로 넘어가지 않게 합니다.
 return fingers&&closed&&parallel>(wasScrolling?.90:.94)&&gap/scale<(wasScrolling?.72:.60)&&gap/rootGap<(wasScrolling?1.85:1.65);
}
/** 화면 좌표는 아래가 +y입니다. 위=-1, 아래=+1, 수평·불명확=0으로 반환합니다. */
export function scrollDirectionOf(p:Point[],wasScrolling=false): -1|0|1 {
 if(!isScrollPose(p,wasScrolling))return 0;
 const x=((p[8].x-p[5].x)+(p[12].x-p[9].x))/2;
 const y=((p[8].y-p[5].y)+(p[12].y-p[9].y))/2;
 if(Math.abs(y)/Math.max(.001,Math.hypot(x,y))<.75)return 0;
 return y>0?1:-1;
}
/** 기존 검지·V는 손끝 방향을, 다른 자세는 제어하는 손의 손목→손바닥 방향을 씁니다. */
function controlScrollDirection(points:Point[], gesture:ControlGesture): -1|0|1 {
 const [root, tip] = gesture==='point'||gesture==='victory' ? [5,8] : [0,9];
 const x=points[tip].x-points[root].x, y=points[tip].y-points[root].y;
 if(Math.abs(y)/Math.max(.001,Math.hypot(x,y))<.75)return 0;
 return y>0?1:-1;
}
/** 기존 스크롤 이동량·복귀 설정은 제거하고 속도 중간값을 적용합니다. 다른 유효한 설정은 보존합니다. */
export function migrateScrollSettings(previous:unknown):Settings|null {
 if(!previous||typeof previous!=='object'||Array.isArray(previous))return null;
 const {scrollStep,scrollDirection,...rest}=previous as Record<string,unknown>;
 const next={...rest,scrollSpeed:typeof rest.scrollSpeed==='number'?rest.scrollSpeed:400} as Settings;
 return validateSettings(next)?null:next;
}
const nativeControlGestures = ['palm','fist','point','hook','pinch','victory','scroll'] as const;
const singleControlGestures = new Set<SpareGesture>(SPARE_GESTURES.filter(row=>row[4]==='hold').map(row=>row[0]));
const pairedControlGestures = new Set<SpareGesture>(SPARE_GESTURES.filter(row=>row[4]==='pair').map(row=>row[0]));
export const CONTROL_GESTURES: readonly ControlGesture[] = [
 ...new Set<ControlGesture>([...nativeControlGestures, ...SPARE_GESTURES.flatMap(([id,,, ,kind]) =>
    kind==='motion' ? [] : [id])]),
];
export const isPairedControl = (id: ControlGesture) => pairedControlGestures.has(id as SpareGesture);
export const controlGestureName = (id: ControlGesture) =>
 POSE_NAMES[id as Pose] ?? SPARE_GESTURES.find(row=>row[0]===id)?.[2] ?? id;

/** 구체적으로 배정한 여분 자세를 먼저 확인해 느슨한 주먹·손바닥 판정이 가로채지 않게 합니다. */
function assignedPose(hand:Hand, raw:Pose, assigned:readonly ControlGesture[], pair:SpareGesture|null): ControlGesture|'other' {
 if(pair && assigned.includes(pair as ControlGesture))return pair as ControlGesture;
 if(assigned.some(id=>singleControlGestures.has(id as SpareGesture)&&id!=='hook'&&id!=='victory')){
  const precise=oneHandGesture(hand.points,raw);
  if(precise&&assigned.includes(precise as ControlGesture))return precise as ControlGesture;
 }
 return raw;
}
export const CONTROL_BINDINGS = Object.keys(DEFAULTS.bindings) as Binding[];

/** 기본값을 쓰는 기존 설정도 현재의 동일한 제스처 조합으로 해석합니다. */
export function controlPoses(settings: Settings) {
 return {
  ...settings.bindings,
  start: settings.startPose ?? 'palm',
  release: settings.releasePose ?? 'fist',
  scroll: settings.scrollPose ?? 'scroll',
 };
}

/** 같은 손으로 활성 상태에서 쓰는 연결끼리 충돌하는지 확인합니다. */
export function controlConflict(settings: Settings, extras: readonly ExtraBinding[]): string | null {
 const controls = controlPoses(settings);
 const reserved: ControlGesture[] = [...CONTROL_BINDINGS.map(key => controls[key]), controls.scroll];
 if(isPairedControl(controls.release)&&reserved.includes(controls.release))return '제어 해제와 기본 조작에 같은 양손 제스처를 쓸 수 없어요.';
 const claimed = new Set<string>(reserved);
 if(isPairedControl(controls.release))claimed.add(controls.release);
 const skillOpener = settings.menus?.skillOpener ?? DEFAULT_SKILL_OPENER;
 if (claimed.has(skillOpener)) return '스킬 목록을 여는 제스처가 기본 조작과 겹쳐요.';
 claimed.add(skillOpener);
 for (const menu of settings.menus?.custom ?? []) {
  if (menu.gesture===skillOpener) return `‘${menu.name}’ 목록과 스킬 목록의 여는 제스처가 겹쳐요.`;
  if (claimed.has(menu.gesture)) return `‘${menu.name}’ 목록의 제스처가 기본 조작이나 다른 목록과 겹쳐요.`;
  claimed.add(menu.gesture);
 }
 const conflict = extras.find(item => item.side === settings.side && claimed.has(item.gesture));
 return conflict ? '선택한 손에 이미 연결된 여분 제스처와 겹쳐요. 기능 목록에서 기존 연결을 확인해주세요.' : null;
}

/** 같은 제어 단계에서 사용되는 자세는 서로 달라야 합니다. */
export function validateSettings(s:Settings):string|null {
 if(!s||!['Left','Right'].includes(s.side)||typeof s.flipLabels!=='boolean'||typeof s.motion!=='boolean'||typeof s.desktopCandidate!=='boolean')return '설정 형식이 올바르지 않아요.';
 if (!Number.isFinite(s.handConfidence ?? .6) || (s.handConfidence ?? .6) < .5 || (s.handConfidence ?? .6) > .95 ||
     !Number.isFinite(s.edgeMargin ?? 0) || (s.edgeMargin ?? 0) < 0 || (s.edgeMargin ?? 0) > .3) return '손 판정 설정을 확인해주세요.';
 for(const [v,min,max] of [[s.smoothing,.1,.85],[s.sensitivity,.8,2],[s.menuHold,250,1800],[s.selectHold,250,1200],[s.scrollSpeed,100,1200]])if(!Number.isFinite(v)||v<min||v>max)return '설정 값이 허용 범위를 벗어났어요.';
 for (const key of Object.keys(GESTURE_TIMING) as GestureTimingKey[]) {
  const value = s[key];
  const { min, max } = GESTURE_TIMING[key];
  if (value !== undefined && (!Number.isInteger(value) || value < min || value > max)) {
   return '제스처 유지 시간이 허용 범위를 벗어났어요.';
  }
 }
 if(CONTROL_BINDINGS.some(k=>!CONTROL_GESTURES.includes(s.bindings?.[k]))||
    !CONTROL_GESTURES.includes(s.startPose??'palm')||!CONTROL_GESTURES.includes(s.releasePose??'fist')||
    !CONTROL_GESTURES.includes(s.scrollPose??'scroll'))return '유지할 수 있는 제스처를 선택해주세요.';
 const actions=[...CONTROL_BINDINGS.map(k=>s.bindings[k]),s.scrollPose??'scroll'];
 if(new Set(actions).size!==actions.length)return '이동·정지·클릭 목록·드래그·스크롤에 서로 다른 자세를 골라주세요.';
 if(s.motion&&s.releasePose==='palm')return '양손 손바닥은 창 메뉴와 확대·축소에 사용 중이에요. 해제 자세를 바꾸거나 양손 행동을 꺼주세요.';
 if(!validMenus(s.menus))return '목록 구성이나 진입 제스처를 확인해주세요.';
 return controlConflict(s,[]);
}
/** 시간 기반 제어 상태 머신. 해제 > 진행 중 메뉴/드래그 > 양손 > 추가/한손 명령 순서를 유지합니다. */
export class Controller {
 settings:Settings;
 extras:ExtraBinding[]=[];
 skillBindings:readonly SkillBinding[]=[];
 state:State={mode:'제어 대기',pointer:{x:.5,y:.5},pose:'other',progress:0,selection:null,active:false,paused:false,hands:0,listening:false,tracking:false,phase:'off',menuReady:false,menuOffset:{x:0,y:0},windowMenu:false,windowSelection:null,skillMenu:'idle',skillCandidate:null};
 private phase:'normal'|'opening'|'menu'|'cooldown'|'scroll'='normal';
 private waitAfterStart=false;
 private drag=false; private armed=false; private needsNeutral=false; private fistReady=false; private fistAt:number|null=null;
 private since=0; private lastPose:ControlGesture|'other'='other'; private lastTime=-1; private lastResult=-1;
 private startSince:number|null=null; private releaseSince:number|null=null; private menuSince=0;
 private menuOrigin:Point|null=null; private menuScale=.2; private openingGoodAt:number|null=null; private openingGapAt:number|null=null; private openingHeld=0;
 private chosen: State['selection'] = null;
 private choiceSince = 0;
 private lastCenter: Point | null = null;
 private twoHand = new TwoHandMotion();
 private skillMenu = new SkillMenu();
 private resumeAfterSkill=false;
 private scrollSign:-1|0|1=0; private scrollSince:number|null=null; private lastScroll:number|null=null;
 private extraLatched=false;
 private spare = new SpareGestureRecognizer();
 constructor(settings:Settings,private emit:(e:InputEvent)=>void){const error=validateSettings(settings);if(error)throw Error(error);this.settings=structuredClone(settings);}
 /** 감지만 켭니다. 실제 제어는 시작 자세를 설정 시간만큼 유지한 뒤 시작합니다. */
 start(){
  this.stop();
  // 카메라를 다시 연결했을 때 이전 연결의 마지막 프레임으로 새 감지를 시간 초과 처리하지 않습니다.
  this.lastResult=-1;
  this.state.listening=true;this.state.mode=`시작 준비 · ${controlGestureName(controlPoses(this.settings).start)} ${holdLabel(holdTime(this.settings, "startHold"))}`;this.state.phase='start';
 }
 /** 강제 중지는 즉시 해제합니다. 유지 시간은 제스처로 시작하거나 해제할 때만 적용합니다. */
 stop(at=performance.now()){this.release(at,true);this.reset();this.state.active=false;this.state.listening=false;this.state.tracking=false;this.state.mode='제어 해제';this.state.phase='off';this.needsNeutral=false;this.startSince=null;this.releaseSince=null;}
 /** 추론이 멎어도 눌린 가상 버튼을 남기지 않습니다. UI의 감시 타이머에서 호출합니다. */
 /** 프레임이 끊겼을 때 입력을 놓습니다. 설치형은 추적이 돌아오면 제어를 이어갑니다. */
 watchdog(at: number, keepListening = false) {
  if (!this.state.listening || this.lastResult < 0 || at - this.lastResult <= 900) return;
  if (!keepListening) {
   this.stop(at);
   this.state.mode = '인식 응답 지연 · 감지를 다시 켜주세요';
  } else if (this.state.skillMenu !== 'playing' && this.state.phase !== 'lost') {
   this.lost(at);
  }
 }
 private fire(command:Command,at:number,value?:number,functionId?:string,cancelled=false){this.emit({command,at,...this.state.pointer,value,functionId,cancelled});}
 private release(at:number,cancelled=false){if(this.drag)this.fire('dragEnd',at,undefined,undefined,cancelled);this.drag=false;}
 private reset(){this.waitAfterStart=false;this.state.windowMenu=false;this.state.windowSelection=null;this.state.menuReady=false;this.state.menuId=undefined;this.menuOrigin=null;this.state.menuOffset={x:0,y:0};this.fistAt=null;this.openingGoodAt=null;this.openingGapAt=null;this.openingHeld=0;this.phase='normal';this.armed=false;this.fistReady=false;this.state.progress=0;this.state.selection=null;this.chosen=null;this.lastPose='other';this.lastCenter=null;this.twoHand.reset();this.skillMenu.reset();this.spare.reset();this.state.skillMenu='idle';this.state.skillCandidate=null;this.resumeAfterSkill=false;this.state.windowMenu=false;this.state.windowSelection=null;this.scrollSign=0;this.scrollSince=null;this.lastScroll=null;this.extraLatched=false;}
 /** 효과가 끝나거나 메뉴를 닫으면 손바닥부터 다시 확인해 마지막 스킬 자세가 일반 입력으로 이어지는 것을 막습니다. */
 finishSkill(){
  if(this.state.skillMenu==='idle')return false;
  this.reset();this.resumeAfterSkill=true;this.state.phase='resume';this.state.mode=`${controlGestureName(controlPoses(this.settings).move)}로 기본 조작 복귀`;
  return true;
 }
 private lost(at:number){this.release(at,true);this.reset();this.startSince=null;this.releaseSince=null;this.state.tracking=false;this.state.mode=this.state.active?'추적 불안정 · 이동 자세로 재개':`손을 찾는 중 · ${controlGestureName(controlPoses(this.settings).start)} ${holdLabel(holdTime(this.settings, "startHold"))}`;this.state.phase='lost';}
 /** 재개 첫 프레임은 기준점만 잡아 커서 점프를 줄입니다. 이후 손의 상대 이동을 화면에 반영합니다. */
 private pointer(p: Point) {
  if (this.lastCenter) {
   // 카메라 가장자리 여유를 두면 같은 손 이동에 더 넓은 화면 범위를 사용합니다.
   const margin = this.settings.edgeMargin ?? 0;
   const gain = this.settings.smoothing * this.settings.sensitivity * 3 / (1 - 2 * margin);
   this.state.pointer = {
    x: clamp(this.state.pointer.x - (p.x - this.lastCenter.x) * gain),
    y: clamp(this.state.pointer.y + (p.y - this.lastCenter.y) * gain),
   };
  }
  this.lastCenter = {...p};
 }
 /** 양손의 준비·방향 고정·복귀 차단은 전용 판정기에 맡기고 커서 제어와 분리합니다. */
 private motion(hands:Hand[],at:number):boolean {
  if(!this.settings.motion){this.twoHand.reset();return false;}
  const palms=hands.length===2&&hands.every(h=>poseOf(h.points)==='palm');
  const r=this.twoHand.push(hands,palms,at,this.settings.desktopCandidate,this.settings.side,this.settings.selectHold);
  this.state.windowMenu=Boolean(r.menu);this.state.windowSelection=r.selection??null;
  if(!r.handled)return false;
  this.lastCenter=null;this.fistReady=false;this.state.phase='motion';this.state.mode=r.mode;this.state.progress=r.progress;
  if(r.command)this.fire(r.command,at,r.value);
  return true;
 }
 /** 연습에서 쓰는 여분 자세를 사용자의 연결이 있을 때만 웹 로그로 보냅니다. */
 private applySpare(reading:ReturnType<SpareGestureRecognizer['push']>, hand:Hand, at:number):boolean {
  if(!reading)return false;
  const binding=this.extras.find(e=>e.side===hand.side&&e.gesture===reading.id&&e.scope==='sandbox'&&e.mode==='active');
  if(!binding)return false;
  this.lastCenter=null;this.fistReady=false;this.state.mode='추가 기능 준비 · 웹 모의 실행';this.state.progress=reading.progress;
  if(reading.progress===1&&!this.extraLatched){
   this.fire('shortcut',at,undefined,binding.functionId);this.extraLatched=true;this.phase='cooldown';
  }
  return true;
 }
 /** 방향 선택이 끊기거나 취소되면 메뉴의 진행 표시를 비웁니다. */
 private clearMenuChoice() {
  this.chosen = null;
  this.state.selection = null;
  this.state.menuReady = false;
  this.state.progress = 0;
 }

 /** 커서를 동결하고 진입한 손 위치를 방향 선택의 기준으로 씁니다. */
 private openDirectionalMenu(hand:Hand,at:number,id?:string){
  const center=hand.points[9];
  this.phase = 'menu';
  this.clearMenuChoice();
  this.menuOrigin={...center};this.menuScale=Math.max(.025,dist(hand.points[0],center));this.menuSince=at;
  this.state.menuId=id;this.state.menuOffset={x:0,y:0};this.state.progress=0;this.state.phase='menu';
  this.state.mode='메뉴 열림 · 손을 위/좌/우로 조금 이동하세요';
 }
 /** 한 프레임을 처리하고 화면 상태를 반환합니다. 좌우 분류가 모호한 중복 손은 실행하지 않습니다. */
 push(raw:Hand[],at:number,image:SkillImagePose=null):State {
  if(at<=this.lastTime)return this.state;
  if(this.lastResult>=0&&at-this.lastResult>900&&this.state.listening&&this.state.skillMenu!=='playing')this.lost(at);
  this.lastTime=at;this.lastResult=at;this.state.progress=0;
  const hands=raw.filter(h=>h.score>=(this.settings.handConfidence ?? .6)&&h.points.length===21&&h.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  this.state.hands=hands.length;
  if(!this.state.listening)return this.state;
  if(hands.length===1&&this.skillMenu.keepPreparing(hands[0],at)){
   this.state.progress=this.skillMenu.progress;
   return this.state;
  }
  const selected=hands.filter(h=>h.side===this.settings.side);
  if(selected.length!==1||new Set(hands.map(h=>h.side)).size!==hands.length){
   // 효과를 발동한 뒤 손을 내리더라도 재생은 완료하고, 그동안 기본 조작은 계속 멈춰 있습니다.
   if(this.state.skillMenu==='playing'){this.state.tracking=false;return this.state;}
   this.lost(at);return this.state;
  }
  const controls=controlPoses(this.settings);
  const skillOpener=this.settings.menus?.skillOpener ?? DEFAULT_SKILL_OPENER;
  const prayerOpener=skillOpener===DEFAULT_SKILL_OPENER;
  const hand=selected[0],center=hand.points[9],rawPose=poseOf(hand.points,this.drag&&controls.drag==='pinch',this.phase==='scroll'&&controls.scroll==='scroll');
  const activeGestures=[controls.move,controls.stop,controls.prepare,controls.drag,controls.scroll];
  const pair=hands.length===2&&[...activeGestures,controls.start,controls.release].some(isPairedControl) ? pairGesture(hands) : null;
  const pose=assignedPose(hand,rawPose,activeGestures,pair);
  const starts=assignedPose(hand,rawPose,[controls.start],pair)===controls.start;
  this.state.pose=rawPose;this.state.tracking=true;
  if(this.drag||this.phase!=='normal'||this.twoHand.committed||this.skillMenu.open)this.spare.reset();
  if(pose!==this.lastPose){this.since=at;this.lastPose=pose;}
  const held=at-this.since;
  const releaseGesture=hands.length===2&&(isPairedControl(controls.release) ? pair===controls.release :
   hands.every(h=>assignedPose(h,poseOf(h.points),[controls.release],null)===controls.release));
  // 해제된 자세를 계속 유지해 재시작하지 않도록 중립 복귀를 요구합니다.
  if(!this.state.active){
   if(this.needsNeutral){this.state.mode='해제 완료 · 손 모양을 풀어주세요';this.state.phase='off';if(!starts&&!releaseGesture)this.needsNeutral=false;return this.state;}
   const duration = holdTime(this.settings, 'startHold');
   this.state.phase='start';this.state.mode=`시작 준비 · ${controlGestureName(controls.start)} ${holdLabel(duration)}`;
   if(!starts){this.startSince=null;return this.state;}
   if(this.startSince===null)this.startSince=at;
   this.state.progress=clamp((at-this.startSince)/duration);
   if(at-this.startSince>=duration){this.state.active=true;this.armed=true;this.waitAfterStart=pose!==controls.move;this.startSince=null;this.state.progress=0;this.lastCenter=pose===controls.move?{...center}:null;this.state.mode='제어 시작';this.state.phase='normal';}
   return this.state;
  }
  if(releaseGesture){
   const duration = holdTime(this.settings, 'releaseHold');
   this.spare.reset();
   if(this.state.skillMenu!=='idle'){this.skillMenu.reset();this.state.skillMenu='idle';this.state.skillCandidate=null;}
   this.release(at,true);this.phase='normal';this.fistReady=false;this.twoHand.reset();this.state.windowMenu=false;this.state.windowSelection=null;this.scrollSign=0;this.scrollSince=null;this.lastScroll=null;this.state.selection=null;
   if(this.releaseSince===null)this.releaseSince=at;
   this.state.progress=clamp((at-this.releaseSince)/duration);this.state.mode=`해제 준비 · ${isPairedControl(controls.release)?'':'양손 '}${controlGestureName(controls.release)} ${holdLabel(duration)}`;this.state.phase='release';
   if(at-this.releaseSince>=duration){this.reset();this.state.active=false;this.needsNeutral=true;this.releaseSince=null;this.state.mode='제어 해제 · 새 자세로 다시 시작';this.state.phase='off';}
   return this.state;
  }
  if(this.releaseSince!==null){this.releaseSince=null;this.armed=false;this.lastCenter=null;}
  // 시작 자세를 잡은 그대로 첫 드래그나 추가 명령이 나가지 않도록 자세를 한 번 풉니다.
  if(this.waitAfterStart){
   this.state.phase='resume';this.state.mode='시작 자세를 풀어주세요';
   if(!starts){this.waitAfterStart=false;this.lastCenter=null;}
   return this.state;
  }
  if(this.skillMenu.open){
   const chosen=this.skillMenu.choose(hands,hand,rawPose,this.skillBindings,at,image,!prayerOpener && oneHandGesture(hand.points,rawPose)===skillOpener,holdTime(this.settings, 'skillHold'));
   if(!this.skillMenu.open){this.finishSkill();return this.state;}
   this.state.skillMenu=this.skillMenu.phase;
   this.state.skillCandidate=this.skillMenu.candidate;
   this.state.phase='skill';
   this.state.mode=this.skillMenu.phase==='release'?(prayerOpener?'스킬 창 · 양손을 떼어주세요':'스킬 창 · 여는 제스처를 풀어주세요'):this.skillMenu.phase==='select'?'스킬 창 · 등록한 자세를 취해주세요':'스킬 효과 재생 중';
   if(chosen)this.fire('skill',at,undefined,chosen);
   return this.state;
  }
  // 스킬을 닫을 때는 선택한 손바닥 한 장으로 다시 기준점을 잡습니다. 양손 합장을 계속 유지하면 재진입하지 않습니다.
  if(this.resumeAfterSkill){
   this.state.mode=`${controlGestureName(controls.move)}로 기본 조작 복귀`;this.state.phase='resume';
   if(pose===controls.move&&(hands.length===1||isPairedControl(controls.move))){this.resumeAfterSkill=false;this.armed=true;this.lastCenter={...center};this.state.phase='normal';this.state.mode='커서 이동';}
   return this.state;
  }
  if(!this.armed){this.state.mode=`${controlGestureName(controls.move)}로 재개`;this.state.phase='resume';if(pose===controls.move&&held>=450){this.armed=true;this.lastCenter={...center};}return this.state;}
  // 진행 중인 드래그와 메뉴는 양손 행동보다 우선합니다.
  if(this.drag){this.state.phase='drag';if(pose===controls.drag){this.pointer(center);this.state.mode='드래그 · 자세를 풀어 놓기';}else{this.release(at);this.phase='cooldown';this.lastCenter=null;this.state.mode='놓기 완료';}return this.state;}
  if(this.phase==='menu'){
   this.state.phase='menu';this.lastCenter=null;
   const custom=this.settings.menus?.custom?.find(menu=>menu.id===this.state.menuId);
   if(!custom&&(pose===controls.stop||pose===controls.move)){this.phase=pose===controls.move?'normal':'cooldown';this.state.phase=this.phase;this.fistReady=false;this.state.selection=null;this.state.mode='메뉴 취소';return this.state;}
   if(at-this.menuSince>10000){this.phase='cooldown';this.state.phase='cooldown';this.state.selection=null;this.state.menuId=undefined;this.state.mode='메뉴 시간 초과 · 취소';return this.state;}
   if (!custom && pose !== controls.prepare) {
    this.clearMenuChoice();
    this.state.mode = `메뉴 · ${controlGestureName(controls.prepare)} 자세로 손을 이동하세요`;
    return this.state;
   }
   const offset=menuMovement(center,this.menuOrigin??center,this.menuScale);
   this.state.menuOffset={x:clamp(offset.x,-.7,.7),y:clamp(offset.y,-.7,.7)};
   // 진입 위치를 유지하는 동안은 어느 항목도 선택하지 않습니다. 손가락 각도는 사용하지 않습니다.
   const choice = custom && at - this.menuSince < 180
    ? null
    : menuChoice(offset, custom ? this.chosen : null);
   const items=custom?.items ?? this.settings.menus?.clickItems ?? DEFAULT_CLICK_ITEMS;
   const action=choice==='click'?items[0]:choice==='double'?items[1]:choice==='right'?items[2]:undefined;
   if (!choice || (choice !== 'cancel' && !action)) {
    this.clearMenuChoice();
    this.state.mode = '메뉴 열림 · 손을 위/좌/우로 조금 이동하세요';
    return this.state;
   }
   // 내 목록은 선택 유지 설정을 사용하고 클릭 목록은 방향에 들어오는 첫 프레임에 실행합니다.
   if (custom) {
    if (choice !== this.chosen) {
     this.chosen = choice;
     this.choiceSince = at;
    }
    this.state.menuReady = true;
    this.state.selection = choice;
    this.state.progress = clamp((at - this.choiceSince) / this.settings.selectHold);
    this.state.mode = '메뉴 · 방향 유지로 선택';
    if (at - this.choiceSince < this.settings.selectHold) return this.state;
   }
   if (action === 'click' || action === 'double' || action === 'right') this.fire(action, at);
   else if (action) this.fire('shortcut', at, undefined, action);
   this.phase = 'cooldown';
   this.state.phase = 'cooldown';
   this.clearMenuChoice();
   this.state.menuId = undefined;
   this.state.mode = action ? '메뉴 선택 완료' : '메뉴 취소';
   return this.state;
  }
  if(this.phase==='opening'){
   this.state.phase='opening';this.lastCenter=null;
   // 검지를 펴는 과정의 짧은 반 구부림/미분류는 진행률을 지우지 않고 잠시 보류합니다.
   if(pose!==controls.prepare&&(pose==='other'||(pose==='hook'&&controls.prepare==='point'))){
    if(this.openingGapAt===null)this.openingGapAt=at;
    this.openingGoodAt=null;
    if(at-this.openingGapAt<=220){this.state.progress=clamp(this.openingHeld/this.settings.menuHold);this.state.mode='자세 변경 중 · 메뉴 준비 유지';return this.state;}
    this.phase='cooldown';this.fistReady=false;this.state.mode='메뉴 준비 취소 · 정지 자세로 다시 준비';return this.state;
   }
   if(pose!==controls.prepare){this.phase='normal';this.fistReady=pose===controls.stop;this.fistAt=pose===controls.stop?at:null;this.state.mode='메뉴 진입 취소';return this.state;}
   // 누락 구간은 유지 시간에 더하지 않습니다. 유효한 검지 프레임 사이의 경과 시간만 누적합니다.
   if(this.openingGoodAt!==null)this.openingHeld+=Math.min(200,at-this.openingGoodAt);
   this.openingGoodAt=at;this.openingGapAt=null;
   this.state.progress=clamp(this.openingHeld/this.settings.menuHold);this.state.mode='클릭 목록 여는 중';
   if(this.openingHeld>=this.settings.menuHold){
    this.openDirectionalMenu(hand,at);
   }
   return this.state;
  }
  if(this.phase==='cooldown'){this.state.phase='cooldown';this.state.mode='중립 자세로 복귀';if((pose===controls.move||pose===controls.stop)&&held>=220){this.phase='normal';this.extraLatched=false;this.fistReady=pose===controls.stop;this.fistAt=pose===controls.stop?at:null;this.lastCenter=null;}return this.state;}
  // 이미 시작된 확대·축소와 창 메뉴는 먼저 끝냅니다. 정면 손바닥을 모으는 동작은 합장 판정에서 빠집니다.
  if(prayerOpener&&this.skillBindings.length&&this.phase!=='scroll'&&!this.twoHand.committed&&this.skillMenu.prepare(hands,rawPose,at)){
   this.spare.reset();this.state.skillMenu=this.skillMenu.phase;this.state.phase='skill';this.lastCenter=null;this.fistReady=false;
   this.state.progress=this.skillMenu.progress;
   this.state.mode=this.skillMenu.open?'스킬 창 · 양손을 떼어주세요':'스킬 창 여는 중 · 합장을 유지하세요';
   if(this.skillMenu.open)this.twoHand.reset();
   return this.state;
  }
  if(this.state.skillMenu==='preparing'){this.skillMenu.reset();this.state.skillMenu='idle';this.state.skillCandidate=null;}
  const customMenus=this.settings.menus?.custom ?? [];
  const skillOpeningEnabled=!prayerOpener&&this.skillBindings.length>0;
  const spare = (this.extras.length||customMenus.length||skillOpeningEnabled)&&!this.twoHand.committed ? this.spare.push(hands,hand,rawPose,at) : null;
  if(hands.length===2&&this.phase!=='scroll'&&pose!==controls.scroll&&this.applySpare(spare,hand,at))return this.state;
  // 진행 중 양손 동작은 자세를 350ms 풀 때까지 새 한손 명령으로 전환하지 않습니다.
  if(this.twoHand.engaged&&(pair!==pose||this.twoHand.committed)&&this.motion(hands,at))return this.state;
  if(pair===pose)this.twoHand.reset();
  // 스크롤 중 두 번째 손이 나타나도 커서를 양손 행동으로 전환하지 않습니다.
  if(this.phase==='scroll'||pose===controls.scroll){
   this.lastCenter=null;this.fistReady=false;this.state.phase='scroll';
   if(pose!==controls.scroll){this.phase='normal';this.scrollSign=0;this.scrollSince=null;this.lastScroll=null;this.state.mode=pose===controls.move?'스크롤 종료 · 이동 복귀':'스크롤 종료';return this.state;}
   this.phase='scroll';
   const sign=controls.scroll==='scroll' ? scrollDirectionOf(hand.points,true) : controlScrollDirection(hand.points,controls.scroll);
   // 수평 자세·방향 전환 중에는 입력을 중단합니다. 새 방향은 250ms 연속 확인한 뒤 반복합니다.
   if(sign===0){this.scrollSign=0;this.scrollSince=null;this.lastScroll=null;this.state.mode='스크롤 중립 · 손끝을 위/아래로 향해주세요';return this.state;}
   if(sign!==this.scrollSign||this.scrollSince===null){this.scrollSign=sign;this.scrollSince=at;this.lastScroll=null;}
   const hold=at-this.scrollSince;
   this.state.mode=hold<250?'스크롤 방향 확인 중':sign>0?'아래로 연속 스크롤':'위로 연속 스크롤';
   if(hold<250){this.state.progress=clamp(hold/250);return this.state;}
   if(this.lastScroll===null){this.lastScroll=at;return this.state;}
   // 경과 시간×px/s로 계산해 카메라 FPS와 속도를 분리합니다. 긴 공백은 큰 점프가 되지 않도록 제한합니다.
   const dt=Math.min(100,Math.max(0,at-this.lastScroll));this.lastScroll=at;
   if(dt>0)this.fire('scroll',at,sign*this.settings.scrollSpeed*dt/1000);
   return this.state;
  }
  if(pair!==pose&&this.motion(hands,at))return this.state;
  this.state.phase='normal';
  if(spare?.id==='F12'&&this.applySpare(spare,hand,at))return this.state;
  // 주먹→반 구부림→검지의 자연스러운 전환을 기다립니다. 이 구간에는 여분 구부림 기능도 실행하지 않습니다.
  if(skillOpeningEnabled&&hands.length===1&&spare?.id===skillOpener&&
     !(this.fistReady&&pose==='hook'&&controls.prepare==='point')){
   this.lastCenter=null;
   this.state.phase='skill';
   this.state.progress=spare.progress;
   this.state.mode='스킬 창 여는 중 · 제스처를 유지하세요';
   if(spare.progress===1){
    this.fistReady=false;
    this.skillMenu.openWithOneHand(at);
    this.state.skillMenu=this.skillMenu.phase;
    this.state.progress=0;
    this.state.mode='스킬 창 · 여는 제스처를 풀어주세요';
   }
   return this.state;
  }
  const custom=hands.length===1&&spare&&customMenus.find(menu=>menu.gesture===spare.id);
  if(custom&&!(this.fistReady&&pose==='hook'&&controls.prepare==='point')){
   this.lastCenter=null;this.state.progress=spare.progress;this.state.mode=`${custom.name} 목록 여는 중`;
   if(spare.progress===1){this.fistReady=false;this.openDirectionalMenu(hand,at,custom.id);}
   return this.state;
  }
  if(this.fistReady&&pose!==controls.prepare&&(pose==='other'||(pose==='hook'&&controls.prepare==='point'))){
   this.lastCenter=null;
   if(this.fistAt!==null&&at-this.fistAt<=1500){this.state.mode='자세 변경 대기 · 클릭 목록 준비';return this.state;}
   this.fistReady=false;this.fistAt=null;this.phase='cooldown';this.state.mode='메뉴 준비 시간 초과 · 주먹으로 다시 준비';return this.state;
  }
  if (!(this.fistReady&&pose===controls.prepare) && this.applySpare(spare,hand,at)) return this.state;
  if(pose===controls.move){this.pointer(center);this.fistReady=false;this.state.mode='커서 이동';}
  else if(pose===controls.stop){this.lastCenter=null;this.fistReady=true;this.fistAt=at;this.state.mode='커서 정지';}
  else if(pose===controls.prepare&&this.fistReady){this.phase='opening';this.menuSince=at;this.openingHeld=0;this.openingGoodAt=at;this.openingGapAt=null;this.fistReady=false;this.lastCenter=null;this.state.mode='클릭 목록 여는 중';this.state.phase='opening';}
  else if(pose===controls.drag&&held>=200){this.drag=true;this.fistReady=false;this.lastCenter={...center};this.state.mode='드래그 · 자세를 풀어 놓기';this.state.phase='drag';this.fire('dragStart',at);}
  else{this.lastCenter=null;this.fistReady=false;this.state.mode='동작 구분 중';}
  return this.state;
 }
}
