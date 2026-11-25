import type { Hand, Point } from './controller';

type Action = 'zoomIn'|'zoomOut'|'down'|'up';
type Sample = { left:Point; right:Point; scale:number; gap:number };
type Result = { handled:boolean; mode:string; progress:number; command?:'zoomIn'|'zoomOut'|'desktop'; value?:number; menu?:boolean; selection?:'up'|'down'|null };
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
/** 손가락 끝 대신 손바닥의 여러 관절을 평균해 펴는 과정의 흔들림을 줄입니다. */
function sample(hands:Hand[]):Sample {
 const center=(h:Hand):Point=>({x:[0,5,9,13,17].reduce((v,i)=>v+h.points[i].x,0)/5,y:[0,5,9,13,17].reduce((v,i)=>v+h.points[i].y,0)/5});
 const left=hands.find(h=>h.side==='Left')!,right=hands.find(h=>h.side==='Right')!;
 const a=center(left),b=center(right);
 return {left:a,right:b,scale:Math.max(.025,(distance(left.points[0],left.points[9])+distance(right.points[0],right.points[9]))/2),gap:distance(a,b)};
}
/**
 * 창 메뉴의 시작 자세입니다. 두 손이 옆으로 떨어져 있고 높이·손바닥 축이 나란해야 합니다.
 * 화면 거리 대신 손 크기로 정규화하며, 모으기 준비와 겹치지 않도록 가까운 양손은 제외합니다.
 * 손바닥의 실제 3D 법선 일치가 아니라 영상에서 보이는 손목→중지 뿌리 축의 평행성을 검사합니다.
 */
export function windowMenuPose(hands:Hand[]):boolean {
 if(hands.length!==2||!hands.some(h=>h.side==='Left')||!hands.some(h=>h.side==='Right'))return false;
 if(hands.some(h=>h.points.length!==21||h.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))))return false;
 const s=sample(hands),[a,b]=hands.map(h=>({x:h.points[9].x-h.points[0].x,y:h.points[9].y-h.points[0].y}));
 const lengthA=Math.hypot(a.x,a.y),lengthB=Math.hypot(b.x,b.y);
 if(lengthA<.025||lengthB<.025)return false;
 const parallel=(a.x*b.x+a.y*b.y)/(lengthA*lengthB);
 return Math.abs(s.left.x-s.right.x)/s.scale>=1.8&&Math.abs(s.left.y-s.right.y)/s.scale<=.35&&parallel>=.94;
}
const NAMES:Record<Action,string>={zoomIn:'확대',zoomOut:'축소',down:'창 내리기',up:'창 복귀'};
/** 웹이 알고 있는 가상 창 상태에서만 방향 의도를 비교합니다. 실제 Windows 창 상태 추론용이 아닙니다. */
export function desktopToggleRequired(minimized:boolean,intent?:number):boolean {
 return intent===1?!minimized:intent===-1?minimized:true;
}
/**
 * 양손 행동 전용 상태 머신입니다. 입력은 좌우가 검증된 관절과 시각(ms), 출력은 웹용 명령입니다.
 * 준비 → 방향 확인 → 방향 고정 → 자세 풀기 순서로 처리하고 복귀 동작을 반대 명령으로 쓰지 않습니다.
 */
export class TwoHandMotion {
 private origin:Sample|null=null;
 private preparedAt=0;
 private ready=false;
 private candidate:Action|null=null;
 private candidateAt=0;
 private action:Action|null=null;
 private extreme=0;
 private releasedAt:number|null=null;
 private finished=false;
 private stillAnchor:Sample|null=null;
 private stillSince=0;
 private menuOrigin:Sample|null=null;
 private menuAt=0;
 private selection:'up'|'down'|null=null;
 private selectionAt=0;
 /** 진행 중에는 한 손의 순간 오분류가 스크롤·드래그로 끼어들지 않도록 제어권을 유지합니다. */
 get engaged(){return this.origin!==null;}
 /** 이미 확정된 확대·축소 또는 창 메뉴는 스킬 창 준비가 가로채지 않습니다. */
 get committed(){return this.action!==null||this.menuOrigin!==null||this.finished;}

 /** 중지·추적 상실·설정 변경 시 이전 행동의 기준과 방향을 모두 버립니다. */
 reset(){this.origin=null;this.ready=false;this.candidate=null;this.action=null;this.releasedAt=null;this.finished=false;this.extreme=0;this.stillAnchor=null;this.menuOrigin=null;this.selection=null;}
 /** 팔이 편한 위치에서 두 손바닥을 보여주면 새 기준을 잡습니다. 시간은 프레임 수와 독립적입니다. */
 push(hands:Hand[],palms:boolean,at:number,desktop:boolean,side:Hand['side']='Right',selectHold=300):Result {
  const result=(mode:string,progress=0):Result=>({handled:true,mode,progress});
  if(!palms){
   if(!this.origin)return {handled:false,mode:'',progress:0};
   this.selection=null;this.candidate=null;this.stillAnchor=null;
   // 1~2프레임의 자세 오분류로 방향 고정이 풀리지 않게 합니다. 그동안 명령은 내보내지 않습니다.
   if(this.releasedAt===null)this.releasedAt=at;
   if(at-this.releasedAt>=350){this.reset();return result('양손 행동 종료 · 새 손바닥으로 다시 준비');}
   return result('양손 자세 풀기 · 잠시 유지');
  }
  if(this.releasedAt!==null){
   const elapsed=at-this.releasedAt;this.releasedAt=null;
   // 유효 관절이 없는 시간은 준비·방향 확인 시간에 포함하지 않습니다.
   if(!this.ready){this.origin=null;}else if(!this.action){this.candidate=null;}
   if(elapsed>=350)this.reset();
  }
  const now=sample(hands);
  if(!this.origin){this.origin=now;this.preparedAt=at;return result('양손 준비 · 편한 위치에서 잠깐 멈추세요');}
  const o=this.origin;
  if(!this.ready){
   const drift=Math.max(distance(now.left,o.left),distance(now.right,o.right))/o.scale;
   if(drift>.18||Math.abs(now.scale/o.scale-1)>.2){this.origin=now;this.preparedAt=at;}
   const held=at-this.preparedAt;
   if(held<250)return result('양손 준비 · 편한 위치에서 잠깐 멈추세요',Math.min(1,held/250));
   // 준비가 끝난 위치를 기준으로 잡아 준비 중 이동이 즉시 명령으로 연결되지 않습니다.
   this.origin=now;this.ready=true;
   this.stillAnchor=now;this.stillSince=at;
   return result('양손 준비 완료 · 벌리기/모으기'+(desktop?' · 양옆으로 나란히 유지하면 창 메뉴':''));
  }
  if(this.finished)return result(`${this.action?NAMES[this.action]:'양손 행동'} 완료 · 손 모양을 풀어주세요`);
  // 카메라 쪽으로 크게 접근하거나 멀어지면 이동과 크기 변화를 구분하기 어려우므로 재준비합니다.
  if(Math.abs(now.scale/o.scale-1)>.4){this.finished=true;return result('손 거리 변화가 커요 · 자세를 풀고 다시 준비');}
  if(this.menuOrigin){
   if(at-this.menuAt>10000){this.finished=true;this.menuOrigin=null;return result('창 메뉴 시간 초과 · 손 모양을 풀어주세요');}
   const origin=this.menuOrigin;
   const point=side==='Right'?now.right:now.left,base=side==='Right'?origin.right:origin.left;
   const x=(point.x-base.x)/origin.scale,y=(point.y-base.y)/origin.scale;
   const choice=at-this.menuAt<180||Math.abs(y)<.24||Math.abs(x)>Math.abs(y)*.8?null:y<0?'up':'down';
   if(!choice){this.selection=null;return {...result('창 메뉴 · 선택한 손을 위/아래로 조금 이동'),menu:true,selection:null};}
   if(this.selection!==choice){this.selection=choice;this.selectionAt=at;}
   const held=at-this.selectionAt;
   if(held>=selectHold){this.finished=true;this.menuOrigin=null;return {...result(`${choice==='up'?'창 복귀':'창 내리기'} 선택 완료 · 손 모양을 풀어주세요`),command:'desktop',value:choice==='down'?1:-1};}
   return {...result(`${choice==='up'?'창 띄우기':'창 내리기'} · 유지해서 선택`,Math.min(1,held/selectHold)),menu:true,selection:choice};
  }
  const lx=(now.left.x-o.left.x)/o.scale,rx=(now.right.x-o.right.x)/o.scale;
  const ly=(now.left.y-o.left.y)/o.scale,ry=(now.right.y-o.right.y)/o.scale;
  // 현재 손 크기 대비 손 간격으로 비교해 카메라 앞뒤 이동의 영향을 줄입니다.
  const gap=now.gap/now.scale-o.gap/o.scale;
  const screenOrder=Math.sign(o.left.x-o.right.x)||1;
  const outwardLeft=lx*screenOrder,outwardRight=-rx*screenOrder;
  const zoomDirection=Math.sign(gap);
  const opposing=outwardLeft*zoomDirection>.06&&outwardRight*zoomDirection>.06;
  let intent:Action|null=null;
  // 대각선이나 한 손만 움직이는 경우는 어느 명령으로도 강제 분류하지 않습니다.
  if(Math.abs(gap)>.24&&opposing&&Math.max(Math.abs(ly),Math.abs(ry))<Math.abs(gap)*.55)intent=gap>0?'zoomIn':'zoomOut';
  if(!this.action){
   // 가깝거나 높이·방향이 어긋나면 메뉴 유지 시간을 버립니다. 단순히 양손이 보인다고 메뉴를 열지 않습니다.
   const menuPose=desktop&&windowMenuPose(hands);
   const anchor=this.stillAnchor;
   if(!menuPose||!anchor||Math.max(distance(now.left,anchor.left),distance(now.right,anchor.right))/o.scale>.12||intent){this.stillAnchor=now;this.stillSince=at;}
   if(menuPose&&!intent&&at-this.stillSince>=550){this.menuOrigin=now;this.menuAt=at;this.selection=null;return {...result('창 메뉴 열림 · 선택한 손을 위/아래로 조금 이동'),menu:true,selection:null};}
   if(!intent){this.candidate=null;return result(desktop?'창 메뉴: 양옆·같은 높이·나란한 손바닥 유지 · 모으기/벌리기는 확대·축소':'양손 준비 완료 · 벌리기/모으기로 확대/축소',menuPose?Math.min(1,(at-this.stillSince)/550):0);}
   if(intent!==this.candidate){this.candidate=intent;this.candidateAt=at;}
   const held=at-this.candidateAt;
   if(held<100)return result(`${NAMES[intent]} 방향 확인 중`,held/100);
   this.action=intent;
  }
  const sign=this.action==='zoomIn'?1:-1;
  const travel=gap*sign;
  if(this.extreme-travel>.18){this.finished=true;return result(`${NAMES[this.action]} 종료 · 복귀 동작 무시 · 손 모양을 풀어주세요`);}
  // 반대 방향·수직/대각 이동은 차단합니다. 같은 방향의 새 최대 이동분에만 확대·축소를 보냅니다.
  if(intent!==this.action)return result(`${NAMES[this.action]} 방향 고정 · 손 모양을 풀면 다시 선택`);
  const delta=travel-this.extreme;
  if(delta<.08)return result(`${NAMES[this.action]} 중 · 손 모양을 풀면 종료`);
  this.extreme=travel;
  return {...result(`${NAMES[this.action]} 중 · 손 모양을 풀면 종료`),command:this.action as 'zoomIn'|'zoomOut',value:Math.min(.12,delta*.22)};
 }
}
