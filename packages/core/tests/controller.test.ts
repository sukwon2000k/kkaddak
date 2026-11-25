import test from 'node:test';
import assert from 'node:assert/strict';
import {Controller,DEFAULTS,controlConflict,poseOf,isScrollPose,validateSettings,type Hand,type Pose,type Point,type InputEvent,type ExtraBinding,normalizeHandSides,migrateHandednessSettings,scrollDirectionOf,migrateScrollSettings} from '../src/controller.ts';
import { desktopToggleRequired, windowMenuPose } from '../src/twoHandMotion.ts';
import {FUNCTIONS,bindingConflict,readBindings} from '../src/catalog.ts';
/** 합성 관절은 상태·시간·충돌 로직 전용이며 실제 인식 정확도를 나타내지 않습니다. */
function hand(pose: Pose, side: 'Left'|'Right' = 'Right'): Hand {
  const p: Point[] = Array.from({ length: 21 }, () => ({ x:.5, y:.7 }));
  p[0]={x:.5,y:.9}; p[1]={x:.4,y:.83};p[2]={x:.3,y:.75};p[3]={x:.22,y:.68};p[4]={x:.17,y:.60};
  for(const [j,x,y] of [[5,.38,.63],[9,.50,.61],[13,.61,.64],[17,.72,.69]]) {
    p[j]={x,y};p[j+1]={x,y:y-.15};p[j+2]={x:x+.04,y:y-.03};p[j+3]={x:x+.01,y:y+.09};
    if(pose==='palm'||(pose==='point'&&j===5)||(pose==='victory'&&(j===5||j===9))) {p[j+2]={x,y:y-.27};p[j+3]={x,y:y-.40};}
  }
  // V 자료는 실제로 두 손가락 끝이 벌어지는 관절을 사용합니다. 평행한 두 선을 V라고 간주하지 않습니다.
  if(pose==='victory')for(const [root,sign] of [[5,-1],[9,1]])for(let n=1;n<=3;n++)p[root+n].x+=sign*n*.055;
  if(pose==='hook')p[8]={x:.52,y:.5};
  if(pose==='pinch'){p[8]={x:.24,y:.53};p[4]={x:.23,y:.53};}
  return {side,score:.99,points:p};
}

/** 긴 유지 동작에서도 실제 영상처럼 연속 프레임을 공급합니다. */
function feed(c:Controller,hs:Hand[],from:number,to:number,step=100){for(let t=from;t<=to;t+=step)c.push(hs,t);}
function boot(side:Hand['side']='Right'){const events:InputEvent[]=[];const c=new Controller({...structuredClone(DEFAULTS),side},e=>events.push(e));c.start();feed(c,[hand('palm',side)],0,3000);assert.equal(c.state.active,true);return{c,events};}
/** 붙인 두 손가락의 방향을 회전한 합성 관절입니다. 실제 카메라 성능 측정 자료는 아닙니다. */
function scrollHand(direction:'up'|'down'|'horizontal'='up'):Hand{
 const h=hand('fist');h.points[0]={x:.5,y:.67};
 for(const [root,x] of [[5,.48],[9,.52]]){h.points[root]={x,y:.5};h.points[root+1]={x,y:.4};h.points[root+2]={x,y:.28};h.points[root+3]={x,y:.15};}
 const r=direction==='up'?0:direction==='down'?Math.PI:Math.PI/2,w=h.points[0];
 h.points=h.points.map(p=>{const x=p.x-w.x,y=p.y-w.y;return{x:w.x+x*Math.cos(r)-y*Math.sin(r),y:w.y+x*Math.sin(r)+y*Math.cos(r)};});return h;
}
test('기본 자세·붙인 두 손가락을 구분하고 집기를 크기 정규화한다',()=>{for(const p of ['palm','fist','point','hook','pinch','victory'] as Pose[])assert.equal(poseOf(hand(p).points),p);assert.equal(poseOf(scrollHand().points),'scroll');assert.equal(poseOf(hand('pinch').points.map(p=>({x:p.x*.5,y:p.y*.5}))),'pinch');});
test('선택한 손바닥 3초 전에는 시작하지 않는다',()=>{const c=new Controller(DEFAULTS,()=>{});c.start();feed(c,[hand('palm')],0,2900);assert.equal(c.state.active,false);c.push([hand('palm')],3000);assert.equal(c.state.active,true);});
test('비선택 손은 시작·커서 제어권을 얻지 못한다',()=>{const c=new Controller(DEFAULTS,()=>{});c.start();feed(c,[hand('palm','Left')],0,3500);assert.equal(c.state.active,false);const {c:d}=boot();const before={...d.state.pointer};d.push([hand('palm','Left')],3100);assert.deepEqual(d.state.pointer,before);assert.equal(d.state.tracking,false);});
test('검지만 보여서는 메뉴를 열 수 없고 앞선 주먹이 필요하다',()=>{const {c,events}=boot();feed(c,[hand('point')],3100,3800);assert.notEqual(c.state.phase,'menu');assert.equal(events.length,0);});
test('주먹→검지 유지로 메뉴를 열고 커서를 고정한다',()=>{const {c}=boot();c.push([hand('fist')],3100);c.push([hand('point')],3200);const before={...c.state.pointer};feed(c,[hand('point')],3300,3600);assert.equal(c.state.phase,'menu');assert.deepEqual(c.state.pointer,before);});
/** 검지 관절을 함께 회전해 실제 손끝 기울임에 가까운 합성 자세를 만듭니다. */
function tiltedIndex(degrees:number):Hand{const h=hand('point'),base=h.points[5],r=degrees*Math.PI/180;for(const i of [6,7,8]){const p=h.points[i],x=p.x-base.x,y=p.y-base.y;h.points[i]={x:base.x+x*Math.cos(r)-y*Math.sin(r),y:base.y+x*Math.sin(r)+y*Math.cos(r)};}return h;}
function openMenu(c:Controller){c.push([hand('fist')],3100);feed(c,[hand('point')],3200,3600);}
function movedPoint(dx=0,dy=0,side:Hand['side']='Right'):Hand{const h=hand('point',side);return{...h,points:h.points.map(p=>({...p,x:p.x+dx,y:p.y+dy}))};}
test('클릭 목록은 방향에 처음 들어올 때 한번만 실행한다', () => {
  const { c, events } = boot();
  c.settings.selectHold = 650;
  openMenu(c);
  const up = movedPoint(0, -.1);
  c.push([up], 3650);
  assert.deepEqual(events.map(event => event.command), ['click']);
  feed(c, [up], 3700, 4400);
  assert.deepEqual(events.map(event => event.command), ['click']);
});
test('메뉴 진입 중 짧은 반 구부림은 게이지를 보류하고 이어간다',()=>{const {c}=boot();c.push([hand('fist')],3100);c.push([hand('point')],3200);c.push([hand('point')],3300);const before=c.state.progress;c.push([hand('hook')],3350);assert.equal(c.state.progress,before);c.push([hand('point')],3450);assert.equal(c.state.progress,before);feed(c,[hand('point')],3550,3750);assert.equal(c.state.phase,'menu');});
test('메뉴에서 손바닥으로 취소하고 이동으로 복귀한다',()=>{const {c,events}=boot();c.push([hand('fist')],3100);feed(c,[hand('point')],3200,3600);c.push([hand('palm')],3700);assert.match(c.state.mode,/메뉴 취소/);c.push([hand('palm')],3800);assert.equal(c.state.mode,'커서 이동');assert.equal(events.length,0);});
test('메뉴 중 다른 손의 등장으로 양손 모드가 끼어들지 않는다',()=>{const {c}=boot();c.push([hand('fist')],3100);feed(c,[hand('point')],3200,3600);c.push([hand('point'),hand('palm','Left')],3700);assert.equal(c.state.phase,'menu');});
test('드래그 중 양손 행동이 끼어들지 않고 벌리면 놓는다',()=>{const {c,events}=boot();c.push([hand('pinch')],3100);c.push([hand('pinch')],3300);c.push([hand('pinch'),hand('palm','Left')],3400);assert.deepEqual(events.map(e=>e.command),['dragStart']);c.push([hand('fist')],3500);assert.deepEqual(events.map(e=>e.command),['dragStart','dragEnd']);});
test('해제 준비 즉시 드래그를 놓고 양손 주먹 3초 후 전체 해제한다',()=>{const {c,events}=boot();c.push([hand('pinch')],3100);c.push([hand('pinch')],3300);const two=[hand('fist'),hand('fist','Left')];c.push(two,3400);assert.equal(events[1].command,'dragEnd');assert.equal(events[1].cancelled,true);feed(c,two,3500,6300);assert.equal(c.state.active,true);c.push(two,6400);assert.equal(c.state.active,false);feed(c,two,6500,7100);assert.equal(c.state.active,false);});
test('추적 상실 시 한번만 해제하고 집게 자동 재개를 막는다',()=>{const {c,events}=boot();c.push([hand('pinch')],3100);c.push([hand('pinch')],3300);c.push([],3400);c.push([],3500);feed(c,[hand('pinch')],3600,4200);assert.deepEqual(events.map(e=>e.command),['dragStart','dragEnd']);assert.match(c.state.mode,/재개/);});
test('결과가 끊긴 시간 초과에도 드래그가 남지 않는다',()=>{const {c,events}=boot();c.push([hand('pinch')],3100);c.push([hand('pinch')],3300);c.watchdog(4300);assert.equal(c.state.listening,false);assert.equal(events.at(-1)?.command,'dragEnd');});
test('설치형은 프레임이 오래 끊겨도 드래그를 놓고 이동 자세로 재개할 수 있다', () => {
  const { c, events } = boot();
  c.push([hand('pinch')], 3100);
  c.push([hand('pinch')], 3300);
  c.watchdog(4300, true);
  c.watchdog(14000, true);
  assert.equal(c.state.listening, true);
  assert.equal(c.state.active, true);
  assert.equal(c.state.phase, 'lost');
  assert.deepEqual(events.map(event => event.command), ['dragStart', 'dragEnd']);
  feed(c, [hand('palm')], 14100, 14800);
  assert.equal(c.state.mode, '커서 이동');
});
test('중복 좌우 손 라벨은 실행을 보류한다',()=>{const {c,events}=boot();c.push([hand('pinch'),hand('pinch')],3100);assert.equal(c.state.tracking,false);assert.equal(events.length,0);});
test('역순 결과는 상태를 변경하지 않는다',()=>{const {c}=boot();const before=structuredClone(c.state);c.push([hand('fist')],2500);assert.deepEqual(c.state,before);});
test('붙인 두 손가락이 아래를 향하면 양의 스크롤을 연속 출력한다',()=>{const {c,events}=boot();feed(c,[scrollHand('down')],3100,4200,50);const es=events.filter(e=>e.command==='scroll');assert.ok(es.length>5);assert.ok(es.every(e=>e.value!>0));});
test('붙인 두 손가락이 위를 향하면 음의 스크롤을 연속 출력한다',()=>{const {c,events}=boot();feed(c,[scrollHand('up')],3100,4200,50);assert.ok(events.length>5);assert.ok(events.every(e=>e.command==='scroll'&&e.value!<0));});
test('손을 흔들지 않고 같은 자세를 유지해도 연속 스크롤한다',()=>{const {c,events}=boot(),h=scrollHand('down');feed(c,[h],3100,4300,50);assert.ok(events.filter(e=>e.command==='scroll').length>10);});
test('수평으로 향하면 두 손가락을 유지해도 스크롤이 멈춘다',()=>{const {c,events}=boot();feed(c,[scrollHand('down')],3100,3900,50);const before=events.length;feed(c,[scrollHand('horizontal')],4000,4800,50);assert.equal(events.length,before);assert.equal(scrollDirectionOf(scrollHand('horizontal').points),0);});
test('손가락이 벌어진 V는 방향 스크롤로 판정하지 않는다',()=>{assert.equal(isScrollPose(hand('victory').points),false);assert.equal(scrollDirectionOf(hand('victory').points),0);});
test('방향이 잠깐 바뀌어도 250ms 확인 전 반대 입력을 보내지 않는다',()=>{const {c,events}=boot();feed(c,[scrollHand('up')],3100,4000,50);const before=events.length;feed(c,[scrollHand('down')],4100,4300,50);assert.equal(events.length,before);feed(c,[scrollHand('down')],4350,4500,50);assert.ok(events.at(-1)!.value!>0);});
test('속도는 설정값에 비례하고 프레임률에 좌우되지 않는다',()=>{const totals:number[]=[];for(const [speed,step] of [[400,50],[400,100],[800,50]]){const {c,events}=boot();c.settings.scrollSpeed=speed;feed(c,[scrollHand('down')],3100,4400,step);events.length=0;feed(c,[scrollHand('down')],4500,5400,step);totals.push(events.reduce((n,e)=>n+(e.value??0),0));}assert.deepEqual(totals,[400,400,800]);});
test('주먹·손바닥·추적 상실·강제 해제는 연속 스크롤을 중단한다',()=>{for(const mode of ['fist','palm','lost','stop']){const {c,events}=boot();feed(c,[scrollHand('down')],3100,4000,50);const before=events.length;if(mode==='stop')c.stop(4050);feed(c,mode==='lost'?[]:[hand(mode==='palm'?'palm':'fist')],4100,4600,50);assert.equal(events.length,before);}});
test('예전 스크롤 설정을 중간 속도로 옮기고 다른 설정은 보존한다',()=>{const {scrollSpeed,...rest}=structuredClone(DEFAULTS);const old={...rest,smoothing:.6,flipLabels:true,scrollStep:.1,scrollDirection:'up'};const next=migrateScrollSettings(old)!;assert.equal(next.scrollSpeed,400);assert.equal(next.smoothing,.6);assert.equal(next.flipLabels,true);assert.equal('scrollStep' in next,false);assert.equal('scrollDirection' in next,false);assert.ok(validateSettings({...next,scrollSpeed:0}));assert.ok(validateSettings({...next,scrollSpeed:Infinity}));});
/** 좌우 손 간격과 이동량을 독립 조절해 양손의 의도를 재현합니다. */
function pair(gap=.4,dy=0,pose:Pose='palm'):Hand[]{
 return [hand(pose,'Left'),hand(pose,'Right')].map((h,i)=>({...h,points:h.points.map(p=>({...p,x:p.x+(i?gap/2:-gap/2),y:p.y+dy}))}));
}
/** 준비 시간이 지난 뒤에만 이동을 시작하는 사용자 흐름입니다. */
function prepareMotion(c:Controller){feed(c,pair(),3100,3450,50);assert.equal(c.state.phase,'motion');}
/** 두 손바닥 유지 후 메뉴를 열며, 이 시점에는 명령을 실행하지 않습니다. */
function openWindowMenu(c:Controller){feed(c,pair(.6),3100,4000,50);assert.equal(c.state.windowMenu,true);}
/** 메뉴가 열린 뒤 선택 손만 작게 움직입니다. 반대 손으로 커서 제어권을 바꾸지 않습니다. */
function windowChoice(dy:number,side:Hand['side']='Right'):Hand[]{return pair(.6).map(h=>({...h,points:h.points.map(p=>({...p,y:p.y+(h.side===side?dy:0)}))}));}
test('양손 창 메뉴는 기본 켜짐이며 정지 유지 후에도 자동 실행하지 않는다',()=>{
 assert.equal(DEFAULTS.desktopCandidate,true);const {c,events}=boot();openWindowMenu(c);feed(c,pair(.6),4050,5000,50);assert.equal(events.length,0);assert.equal(c.state.windowSelection,null);
});
test('창 메뉴를 끄면 두 손바닥을 오래 유지해도 열지 않는다',()=>{const {c,events}=boot();c.settings.desktopCandidate=false;prepareMotion(c);feed(c,pair(),3500,5000,50);assert.equal(c.state.windowMenu,false);assert.equal(events.length,0);});
test('창 메뉴에서 선택 손 위=복귀, 아래=내리기를 한 번 실행한다',()=>{
 for(const side of ['Right','Left'] as const)for(const dy of [-.1,.1]){const {c,events}=boot(side);openWindowMenu(c);const before={...c.state.pointer};feed(c,windowChoice(dy,side),4100,5000,50);
 assert.deepEqual(events.map(e=>[e.command,e.value]),[['desktop',dy>0?1:-1]]);assert.equal(c.state.windowMenu,false);assert.deepEqual(c.state.pointer,before);}
});
test('메뉴를 연 순간의 손 이동은 즉시 선택하지 않는다',()=>{const {c,events}=boot();openWindowMenu(c);c.push(windowChoice(.1),4050);assert.equal(c.state.windowSelection,null);assert.equal(events.length,0);});
test('창 메뉴 방향을 바꾸거나 중앙으로 돌아오면 유지 게이지를 초기화한다',()=>{const {c,events}=boot();openWindowMenu(c);c.push(windowChoice(.1),4100);c.push(windowChoice(.1),4250);assert.ok(c.state.progress>0);c.push(pair(.6),4300);assert.equal(c.state.progress,0);c.push(windowChoice(-.1),4350);assert.equal(c.state.progress,0);c.push(windowChoice(-.1),4500);assert.equal(events.length,0);c.push(windowChoice(-.1),4650);assert.deepEqual(events.map(e=>e.value),[-1]);});
test('창 메뉴가 열린 뒤 양손을 벌려도 확대가 섞이지 않는다',()=>{const {c,events}=boot();openWindowMenu(c);feed(c,pair(.58),4100,5000,50);assert.equal(c.state.windowMenu,true);assert.equal(events.length,0);});
test('창 메뉴에서 비선택 손의 위아래 이동은 실행하지 않는다',()=>{const {c,events}=boot();openWindowMenu(c);feed(c,windowChoice(.1,'Left'),4100,5000,50);assert.equal(c.state.windowMenu,true);assert.equal(events.length,0);});
test('창 메뉴에서 한 손 모양을 풀면 취소하고 종료할 때까지 실행하지 않는다',()=>{const {c,events}=boot();openWindowMenu(c);feed(c,[hand('fist','Left'),hand('palm','Right')],4100,4500,50);assert.equal(c.state.windowMenu,false);assert.equal(events.length,0);});
test('양손 주먹 해제와 추적 상실은 창 메뉴를 닫는다',()=>{for(const hs of [pair(.4,0,'fist'),[]]){const {c,events}=boot();openWindowMenu(c);c.push(hs,4100);assert.equal(c.state.windowMenu,false);assert.equal(events.length,0);}});
test('확대 후 손을 모아 원위치로 돌아와도 축소를 실행하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.52),3500,3650,50);feed(c,pair(.58),3700,3800,50);
 feed(c,pair(.4),3850,4100,50);feed(c,pair(.3),4150,4400,50);
 assert.ok(events.length>=2);assert.ok(events.every(e=>e.command==='zoomIn'));
});
test('축소 후 손을 벌려 원위치로 돌아와도 확대를 실행하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.28),3500,3650,50);feed(c,pair(.22),3700,3800,50);
 feed(c,pair(.4),3850,4150,50);assert.ok(events.length>=2);assert.ok(events.every(e=>e.command==='zoomOut'));
});
test('같은 위치 유지·작은 떨림에는 확대를 중복 출력하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.52),3500,3800,50);const count=events.length;
 for(let t=3850;t<=4500;t+=50)c.push(pair(t%100===0?.524:.518),t);
 assert.equal(count,1);assert.equal(events.length,count);
});
test('잠깐의 방향 임계값 통과는 명령을 실행하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);c.push(pair(.52),3500);feed(c,pair(),3550,3900,50);assert.equal(events.length,0);
});
test('준비 중 손을 움직이면 기준을 다시 잡고 즉시 실행하지 않는다',()=>{
 const {c,events}=boot();c.push(pair(),3100);c.push(pair(.6),3250);feed(c,pair(.6),3300,3650,50);assert.equal(events.length,0);
 feed(c,pair(.72),3700,3900,50);assert.ok(events.some(e=>e.command==='zoomIn'));
});
test('확대 중 짧은 손 모양 오분류 후에도 반대 방향 명령은 금지한다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.52),3500,3650,50);c.push(pair(.52,0,'fist').slice(0,1).concat(pair(.52)[1]),3700);
 feed(c,pair(.38),3750,4050,50);assert.deepEqual(events.map(e=>e.command),['zoomIn']);
});
test('자세를 충분히 풀고 다시 준비해야 확대에서 축소로 바꿀 수 있다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.52),3500,3650,50);
 const released=[hand('fist','Left'),hand('palm','Right')];feed(c,released,3700,4100,50);
 feed(c,pair(),4150,4500,50);feed(c,pair(.28),4550,4800,50);
 assert.deepEqual(events.map(e=>e.command),['zoomIn','zoomOut']);
});
test('예전 양손 상하 쓸기로는 창 명령을 실행하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.4,.16),3500,3900,50);feed(c,pair(.4,-.16),3950,4300,50);assert.equal(events.length,0);
});
test('한 손만 내리거나 대각선으로 움직이면 창 명령을 실행하지 않는다',()=>{
 for(const diagonal of [false,true]){const {c,events}=boot();c.settings.desktopCandidate=true;prepareMotion(c);
 const hs=pair(.4,.16).map((h,i)=>({...h,points:h.points.map(p=>({...p,x:p.x+(diagonal?.14:0),y:p.y+(!diagonal&&i===0?-.16:0)}))}));
 feed(c,hs,3500,4200,50);assert.equal(events.length,0);}
});
test('확대와 창 내리기 신호가 섞이면 어느 명령도 강제로 실행하지 않는다',()=>{
 const {c,events}=boot();c.settings.desktopCandidate=true;prepareMotion(c);feed(c,pair(.56,.16),3500,4100,50);assert.equal(events.length,0);
});
test('양손 준비부터 실행까지 실제 커서 위치를 바꾸지 않는다',()=>{
 const {c}=boot();const before={...c.state.pointer};prepareMotion(c);feed(c,pair(.52),3500,3900,50);assert.deepEqual(c.state.pointer,before);
});
test('손 크기와 좌우 화면 위치가 달라도 같은 양손 행동을 판정한다',()=>{
 for(const factor of [.5,1,1.4])for(const mirror of [false,true]){
  const {c,events}=boot();const transform=(hs:Hand[])=>hs.map(h=>({...h,points:h.points.map(p=>({x:(mirror?1-p.x:p.x)*factor,y:p.y*factor}))}));
  feed(c,transform(pair()),3100,3450,50);feed(c,transform(pair(.52)),3500,3800,50);assert.deepEqual(events.map(e=>e.command),['zoomIn']);
 }
});
test('추적 상실 뒤 이전 양손 기준으로 자동 실행하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);feed(c,pair(.52),3500,3650,50);c.push([],3700);feed(c,pair(.28),3750,4400,50);
 assert.deepEqual(events.map(e=>e.command),['zoomIn']);
});
test('카메라 앞뒤로 두 손이 함께 커지는 변화는 확대하지 않는다',()=>{
 const {c,events}=boot();prepareMotion(c);const scaled=pair().map(h=>({...h,points:h.points.map(p=>({x:.5+(p.x-.5)*1.2,y:.5+(p.y-.5)*1.2}))}));
 feed(c,scaled,3500,4100,50);assert.equal(events.length,0);
});

test('중복된 기본 자세와 손상된 설정은 거절한다',()=>{assert.equal(validateSettings(DEFAULTS),null);assert.ok(validateSettings({...DEFAULTS,menuHold:NaN}));assert.ok(validateSettings({...DEFAULTS,bindings:{...DEFAULTS.bindings,move:'fist'}}));});
test('동일 손·상태·웹 영역 조건 충돌에는 기존 기능을 표시한다',()=>{const a:ExtraBinding={functionId:'copy',gesture:'victory',side:'Right',scope:'sandbox',mode:'active'};assert.match(bindingConflict({...a,functionId:'paste'},[a])!,/복사.*충돌|충돌.*오른손/);assert.equal(bindingConflict({...a,functionId:'paste',side:'Left'},[a]),null);});
test('보류 종료 기능은 연결 저장 불가, 카탈로그는 단축키와 조건을 보유한다',()=>{assert.ok(bindingConflict({functionId:'close-all',gesture:'victory',side:'Right',scope:'sandbox',mode:'active'},[]));assert.ok(FUNCTIONS.length>60);assert.ok(FUNCTIONS.every(f=>f.shortcut&&f.target&&f.condition));assert.deepEqual(readBindings([{functionId:'close-all',gesture:'victory',side:'Right',scope:'sandbox',mode:'active'}]),[]);});
test('사용자 연결은 웹 shortcut 이벤트만 한번 내보낸다',()=>{const {c,events}=boot();c.extras=[{functionId:'copy',gesture:'victory',side:'Right',scope:'sandbox',mode:'active'}];feed(c,[hand('victory')],3100,4200);assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['shortcut','copy']]);});
test('긴 추론 공백을 손바닥 3초 유지로 계산하지 않는다',()=>{const c=new Controller(DEFAULTS,()=>{});c.start();c.push([hand('palm')],0);c.push([hand('palm')],3100);assert.equal(c.state.active,false);assert.equal(c.state.progress,0);});
test('양손 해제 후 중립·새 손바닥 3초로만 다시 시작한다',()=>{const {c}=boot();const two=[hand('fist'),hand('fist','Left')];feed(c,two,3100,6100);assert.equal(c.state.active,false);feed(c,two,6200,6800);assert.equal(c.state.active,false);c.push([hand('fist')],6900);feed(c,[hand('palm')],7000,9900);assert.equal(c.state.active,false);c.push([hand('palm')],10000);assert.equal(c.state.active,true);});
test('대각선 이동은 보류하고 분명한 첫 방향에서 실행한다', () => {
  const { c, events } = boot();
  openMenu(c);
  c.push([movedPoint(.1, -.1)], 3650);
  assert.equal(events.length, 0);
  c.push([movedPoint(.1, 0)], 3700);
  assert.deepEqual(events.map(event => event.command), ['right']);
});
test('손을 왼쪽으로 이동하면 우클릭을 한번 실행한다',()=>{const {c,events}=boot();openMenu(c);feed(c,[movedPoint(.1,0)],3900,4700);assert.deepEqual(events.map(e=>e.command),['right']);});
test('메뉴는 선택하지 않으면 열린 후 10초가 지나 취소한다',()=>{const {c,events}=boot();openMenu(c);feed(c,[hand('hook')],3700,13600);assert.equal(events.length,0);assert.equal(c.state.phase,'menu');c.push([hand('hook')],13700);assert.match(c.state.mode,/시간 초과/);});
test('메뉴를 연 검지 자세만 계속 유지하면 클릭·선택이 발생하지 않는다',()=>{const {c,events}=boot();openMenu(c);feed(c,[hand('point')],3700,7000);assert.equal(c.state.menuReady,false);assert.equal(c.state.selection,null);assert.equal(c.state.progress,0);assert.equal(events.length,0);});
test('검지 각도만 크게 꺾어도 손 위치가 같으면 선택하지 않는다',()=>{const {c,events}=boot();openMenu(c);feed(c,[tiltedIndex(70)],3700,5000);assert.equal(c.state.menuReady,false);assert.equal(events.length,0);});
test('선택 영역에 못 미친 손 이동은 클릭하지 않는다',()=>{const {c,events}=boot();openMenu(c);c.push([movedPoint(0,-.01)],3900);c.push([hand('point')],3950);feed(c,[hand('point')],4000,4500);assert.equal(c.state.menuReady,false);assert.equal(c.state.progress,0);assert.equal(events.length,0);});
test('엄지·검지가 겹친 주먹을 집게로 판정하지 않는다',()=>{for(const epsilon of [0,.01,.025]){const h=hand('fist');h.points[4]={x:h.points[8].x+epsilon,y:h.points[8].y};assert.equal(poseOf(h.points),'fist');assert.equal(poseOf(h.points,true),'fist');}});
test('겹친 주먹을 오래 유지해도 드래그가 시작되지 않는다',()=>{const {c,events}=boot(),h=hand('fist');h.points[4]={...h.points[8]};feed(c,[h],3100,4500);assert.equal(c.state.mode,'커서 정지');assert.equal(events.filter(e=>e.command==='dragStart').length,0);});
test('집기 합성 관절은 회전·크기 변화 후에도 판정한다',()=>{const h=hand('pinch');for(const scale of [.5,1,1.5]){const r=.3;const p=h.points.map(p=>({x:(p.x*Math.cos(r)-p.y*Math.sin(r))*scale,y:(p.x*Math.sin(r)+p.y*Math.cos(r))*scale}));assert.equal(poseOf(p),'pinch');}});
test('화면 미러링과 독립적으로 기본 오른손·왼손 라벨을 유지한다',()=>{const hs=[hand('palm'),hand('palm','Left')];assert.equal(DEFAULTS.flipLabels,false);assert.deepEqual(normalizeHandSides(hs).map(h=>h.side),['Right','Left']);assert.deepEqual(normalizeHandSides(hs,true).map(h=>h.side),['Left','Right']);assert.deepEqual(normalizeHandSides(hs)[0].points,hs[0].points);});
test('구버전 좌우 반전만 교정하고 선택 손·감도·시간은 보존한다',()=>{const old={...structuredClone(DEFAULTS),flipLabels:true,side:'Left' as const,sensitivity:1.8,menuHold:700};const next=migrateHandednessSettings(old);assert.equal(next.flipLabels,false);assert.equal(next.side,'Left');assert.equal(next.sensitivity,1.8);assert.equal(next.menuHold,700);assert.equal(old.flipLabels,true);});

test('주먹→반 구부림→검지로 자연스럽게 펴도 메뉴에 진입한다',()=>{const {c,events}=boot();c.push([hand('fist')],3100);feed(c,[hand('hook')],3200,4000);feed(c,[hand('point')],4100,4500);assert.equal(c.state.phase,'menu');assert.equal(events.length,0);});
test('준비 주먹 없이 반 구부림→검지만으로는 메뉴를 열지 않는다',()=>{const {c}=boot();feed(c,[hand('hook')],3100,3500);feed(c,[hand('point')],3600,4200);assert.notEqual(c.state.phase,'menu');});
test('주먹 전환 대기를 영구 유지하지 않고 시간 초과 시 취소한다',()=>{const {c}=boot();c.push([hand('fist')],3100);feed(c,[hand('hook')],3200,4900);feed(c,[hand('point')],5000,5700);assert.notEqual(c.state.phase,'menu');});
test('반 구부림 후보가 배정돼 있어도 주먹에서 펴는 중에는 추가 기능을 실행하지 않는다',()=>{const {c,events}=boot();c.extras=[{functionId:'copy',gesture:'hook',side:'Right',scope:'sandbox',mode:'active'}];c.push([hand('fist')],3100);feed(c,[hand('hook')],3200,4000);feed(c,[hand('point')],4100,4500);assert.equal(c.state.phase,'menu');assert.equal(events.length,0);});
test('유효 검지 시간만 누적하고 오래 구부린 상태는 진입 취소한다',()=>{const {c,events}=boot();c.push([hand('fist')],3100);c.push([hand('point')],3200);feed(c,[hand('hook')],3300,3700);feed(c,[hand('point')],3800,4500);assert.notEqual(c.state.phase,'menu');assert.equal(events.length,0);});
test('양손 모드 각각에서 검지를 꺾지 않고 손 이동으로 클릭·더블·우클릭·취소한다',()=>{for(const side of ['Right','Left'] as const){for(const [dx,dy,command] of [[0,-.1,'click'],[-.1,0,'double'],[.1,0,'right'],[0,.1,'cancel']] as const){const {c,events}=boot(side);c.push([hand('fist',side)],3100);feed(c,[hand('point',side)],3200,3600);const target={...c.state.pointer};c.push([movedPoint(dx,dy,side)],3650);assert.equal(c.state.phase,'cooldown');assert.deepEqual(events.map(e=>e.command),command==='cancel'?[]:[command]);assert.deepEqual(c.state.pointer,target);for(const e of events)assert.deepEqual({x:e.x,y:e.y},target);}}});
test('메뉴에서 손의 작은 떨림은 항목을 선택하지 않는다',()=>{const {c,events}=boot();openMenu(c);feed(c,[movedPoint(.015,-.015)],3900,4700);assert.equal(c.state.selection,null);assert.equal(events.length,0);});
test('모호한 대각선 이동은 항목을 강제로 고르지 않는다',()=>{const {c,events}=boot();openMenu(c);feed(c,[movedPoint(.1,.1)],3900,4700);assert.equal(c.state.selection,null);assert.equal(events.length,0);});

test('가상 창에서 내리기·복귀 의도가 이미 충족되면 Win+D를 다시 토글하지 않는다',()=>{
 assert.equal(desktopToggleRequired(false,1),true);assert.equal(desktopToggleRequired(true,1),false);
 assert.equal(desktopToggleRequired(true,-1),true);assert.equal(desktopToggleRequired(false,-1),false);
 assert.equal(desktopToggleRequired(false),true);
});

/** 손끝 간격은 손가락의 실제 두께 때문에 0이 될 수 없으므로 평행 간격 사례를 별도 시험합니다. */
function naturalScroll(direction:'up'|'down',gap=.09):Hand{
 const h=scrollHand(direction);const center=(h.points[5].x+h.points[9].x)/2;
 for(const [root,offset] of [[5,-gap/2],[9,gap/2]])for(let n=0;n<4;n++)h.points[root+n].x=center+offset;
 return h;
}
test('손가락 두께만큼 떨어진 평행한 두 손가락은 V 대신 방향 스크롤로 잡는다',()=>{for(const direction of ['up','down'] as const){const h=naturalScroll(direction);assert.equal(poseOf(h.points),'scroll');assert.equal(scrollDirectionOf(h.points),direction==='down'?1:-1);}});
test('손끝으로 갈수록 벌어진 실제 V는 스크롤로 쓰지 않는다',()=>{const h=naturalScroll('down');h.points[8].x-=.1;h.points[12].x+=.1;assert.equal(isScrollPose(h.points),false);assert.equal(isScrollPose(h.points,true),false);});
test('평행한 아래 방향 두 손가락으로 연속 스크롤하고 V 추가 기능은 실행하지 않는다',()=>{const {c,events}=boot();c.extras=[{functionId:'copy',gesture:'victory',side:'Right',scope:'sandbox',mode:'active'}];feed(c,[naturalScroll('down')],3100,4500,50);assert.ok(events.length>5);assert.ok(events.every(e=>e.command==='scroll'&&e.value!>0));});
test('스크롤 유지 중 간격이 경계에서 조금 흔들려도 V 추가 명령으로 넘어가지 않는다',()=>{const {c,events}=boot();feed(c,[naturalScroll('down')],3100,3600,50);feed(c,[naturalScroll('down',.12)],3650,4000,50);assert.equal(c.state.pose,'scroll');assert.ok(events.every(e=>e.command==='scroll'));});
test('스크롤 관절은 비정상 수치나 누락을 허용하지 않는다',()=>{assert.equal(isScrollPose([]),false);const h=naturalScroll('down');h.points[8].x=NaN;assert.equal(isScrollPose(h.points),false);});

/** 손 모양 분류는 그대로 두고 각 손목을 중심으로 돌려 축 평행성만 바꿉니다. */
function rotatePalm(h:Hand,degrees:number):Hand{const w=h.points[0],r=degrees*Math.PI/180;return {...h,points:h.points.map(p=>({x:w.x+(p.x-w.x)*Math.cos(r)-(p.y-w.y)*Math.sin(r),y:w.y+(p.x-w.x)*Math.sin(r)+(p.y-w.y)*Math.cos(r)}))};}
test('가까이 모은 양손은 오래 유지해도 창 메뉴가 뜨지 않는다',()=>{for(const gap of [.12,.25,.4]){const {c,events}=boot();feed(c,pair(gap),3100,6000,50);assert.equal(c.state.windowMenu,false);assert.equal(c.state.progress,0);assert.equal(events.length,0);}});
test('모아 준비한 양손을 벌려 확대할 때 창 메뉴가 끼어들지 않는다',()=>{const {c,events}=boot();feed(c,pair(.18),3100,4500,50);assert.equal(c.state.windowMenu,false);feed(c,pair(.32),4550,4800,50);assert.ok(events.some(e=>e.command==='zoomIn'));assert.equal(c.state.windowMenu,false);});
test('손 사이가 넓어도 높이가 다르면 창 메뉴가 열리지 않는다',()=>{const {c,events}=boot();const hs=pair(.6).map((h,i)=>({...h,points:h.points.map(p=>({...p,y:p.y+(i?.16:0)}))}));feed(c,hs,3100,5000,50);assert.equal(c.state.windowMenu,false);assert.equal(events.length,0);});
test('손 사이가 넓어도 서로 다른 방향으로 기울면 창 메뉴가 열리지 않는다',()=>{const {c,events}=boot();const hs=pair(.6).map((h,i)=>rotatePalm(h,i?30:-30));assert.ok(hs.every(h=>poseOf(h.points)==='palm'));feed(c,hs,3100,5000,50);assert.equal(c.state.windowMenu,false);assert.equal(events.length,0);});
test('평행 준비가 도중에 깨지면 창 메뉴 유지 시간을 다시 센다',()=>{const {c,events}=boot();feed(c,pair(.6),3100,3700,50);const tilted=pair(.6).map((h,i)=>i?rotatePalm(h,35):h);c.push(tilted,3750);feed(c,pair(.6),3800,4200,50);assert.equal(c.state.windowMenu,false);feed(c,pair(.6),4250,4400,50);assert.equal(c.state.windowMenu,true);assert.equal(events.length,0);});
test('평행 양옆 조건은 좌우 미러링과 손 크기가 달라도 유지한다',()=>{for(const factor of [.5,1,1.4])for(const mirror of [false,true]){const transform=(hs:Hand[])=>hs.map(h=>({...h,points:h.points.map(p=>({x:(mirror?1-p.x:p.x)*factor,y:p.y*factor}))}));assert.equal(windowMenuPose(transform(pair(.6))),true);assert.equal(windowMenuPose(transform(pair(.2))),false);}});

/** 카메라에서 옆으로 보이는 손바닥과 가까운 손목으로 합장 관절을 재현합니다. */
function prayerHands():Hand[]{
 return pair(.14).map(h=>{const center=h.points[9].x;return {...h,points:h.points.map(p=>({...p,x:center+(p.x-center)*.22}))};});
}
test('합장을 유지하고 손을 뗀 뒤 등록한 자세를 취하면 커서가 고정된 채 스킬이 1회 발동한다',()=>{
 const {c,events}=boot();
 c.skillBindings=[{id:'stars',gesture:'victory'}];
 const before=structuredClone(c.state.pointer);
 feed(c,prayerHands(),3100,3800);
 assert.equal(c.state.skillMenu,'preparing');
 c.push(prayerHands(),3900);
 assert.equal(c.state.skillMenu,'release');
 feed(c,prayerHands(),4000,4900);
 assert.deepEqual(events,[]);
 // 한쪽 합장 손이 가려지기만 하면, 손이 분리된 것으로 간주하지 않습니다.
 feed(c,prayerHands().filter(h=>h.side==='Right'),5000,5300);
 assert.equal(c.state.skillMenu,'release');
 feed(c,[scrollHand('down')],5400,6100);
 assert.deepEqual(events,[]);
 feed(c,[hand('victory')],6200,7200);
 assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['skill','stars']]);
 assert.equal(c.state.skillMenu,'playing');
 assert.deepEqual(c.state.pointer,before);
 c.push([],7300);
 assert.equal(c.state.skillMenu,'playing');
 assert.equal(c.finishSkill(),true);
 feed(c,[hand('pinch')],7400,7700);
 assert.deepEqual(events.map(e=>e.command),['skill']);
 c.push([hand('palm')],7800);
 assert.equal(c.state.mode,'커서 이동');
 assert.deepEqual(c.state.pointer,before);
});

test('양손 축소와 나란한 창 메뉴가 합장 스킬과 바뀌지 않는다',()=>{
 const {c,events}=boot();
 c.skillBindings=[{id:'stars',gesture:'victory'}];
 prepareMotion(c);
 feed(c,pair(.28),3500,3650,50);
 feed(c,pair(.22),3700,3800,50);
 feed(c,prayerHands(),3850,4850,50);
 assert.ok(events.some(e=>e.command==='zoomOut'));
 assert.equal(c.state.skillMenu,'idle');
 const {c:desktop}=boot();
 desktop.skillBindings=c.skillBindings;
 openWindowMenu(desktop);
 assert.equal(desktop.state.skillMenu,'idle');
});

test('등록하지 않았거나 합장 프레임이 끊기면 열지 않고, 미선택 시간 초과와 제어 해제가 메뉴를 닫는다',()=>{
 const {c,events}=boot();
 feed(c,prayerHands(),3100,4200);
 assert.equal(c.state.skillMenu,'idle');
 c.skillBindings=[{id:'stars',gesture:'victory'}];
 feed(c,prayerHands(),4300,4700);
 c.push([hand('palm')],4800);
 feed(c,prayerHands(),4900,5500);
 assert.equal(c.state.skillMenu,'preparing');
 c.push(prayerHands(),5600);
 c.push(prayerHands(),5700);
 assert.equal(c.state.skillMenu,'release');
 feed(c,prayerHands(),5800,13700);
 assert.equal(c.state.skillMenu,'idle');
 assert.equal(c.state.phase,'resume');
 c.push([hand('palm')],13800);
 feed(c,prayerHands(),13900,14700);
 assert.equal(c.state.skillMenu,'release');
 c.push(pair(.4,0,'fist'),14800);
 assert.equal(c.state.skillMenu,'idle');
 assert.equal(c.state.phase,'release');
 assert.deepEqual(events,[]);
});

test('붙인 손가락의 한 끝점이 겹쳐도 합장을 읽고 짧은 가림은 진행률만 보존한다',()=>{
 const {c,events}=boot();
 c.skillBindings=[{id:'stars',gesture:'victory'}];
 // 손끝 x를 한 줄에 맞추고, 겹친 약지 끝점 하나는 불완전하게 보고된 관절로 재현합니다.
 const joined=pair(.22).map(hand=>{
  const center=hand.points[9].x;
  const points=hand.points.map(point=>({...point,x:center+(point.x-center)*.50}));
  for(const i of [8,12,16])points[i].x=.5+(hand.side==='Left'?-.015:.015);
  points[16].y=points[13].y-.04;
  return {...hand,points};
 });
 feed(c,joined,3100,3500);
 assert.equal(c.state.skillMenu,'preparing');
 assert.equal(c.state.progress,.5);
 c.push([joined[0]],3600);
 assert.equal(c.state.skillMenu,'preparing');
 assert.equal(c.state.progress,.5);
 c.push(joined,3700);
 assert.equal(c.state.progress,.5);
 feed(c,joined,3800,4100);
 assert.equal(c.state.skillMenu,'release');
 assert.deepEqual(events,[]);

 const single=boot().c;
 single.skillBindings=c.skillBindings;
 feed(single,joined,3100,3600);
 feed(single,[joined[1]],3700,4600);
 assert.equal(single.state.skillMenu,'idle');
});

test('무량공처 확인을 받는 동안 충돌하는 V 스킬을 실행하지 않고 교차가 확인된 뒤 해당 스킬만 선택한다',()=>{
 const {c,events}=boot();
 c.skillBindings=[{id:'v-skill',gesture:'victory'},{id:'gojo-skill',gesture:'gojo'}];
 feed(c,prayerHands(),3100,3900);
 feed(c,[hand('victory')],4000,4200);
 assert.equal(c.state.skillMenu,'select');
 for(let at=4300;at<=5100;at+=100)c.push([hand('victory')],at,'pending');
 assert.deepEqual(events,[]);
 for(let at=5200;at<=5900;at+=100)c.push([hand('victory')],at,'gojo');
 assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['skill','gojo-skill']]);
});

test('새 여분 제스처 연결은 동일 자세·손의 충돌을 차단하고 합장은 스킬 열기에 예약한다',()=>{
 const binding:ExtraBinding={functionId:'copy',gesture:'A01',side:'Right',mode:'active',scope:'sandbox'};
 assert.deepEqual(readBindings([binding]),[binding]);
 assert.match(bindingConflict({...binding,functionId:'paste'},[binding])!,/충돌/);
 assert.deepEqual(readBindings([{...binding,gesture:'F01'}]),[]);
 assert.deepEqual(readBindings([{...binding,gesture:'gojo'}]),[]);
});

test('무량공처가 등록된 상태에서도 일반 탭의 두 손가락 스크롤은 사진 판정과 독립적이다',()=>{
 const {c,events}=boot();
 c.skillBindings=[{id:'gojo-skill',gesture:'gojo',scrollFallback:true}];
 for(let at=3100;at<=4100;at+=50)c.push([scrollHand('down')],at,'gojo');
 assert.ok(events.length>0);
 assert.ok(events.every(event=>event.command==='scroll'&&event.value!>0));
});

test('카메라 인식 재시작 직후에는 이전 연결의 프레임으로 시간 초과하지 않는다',()=>{
 const {c}=boot();
 c.stop(3100);
 c.start();
 c.watchdog(5000);
 assert.equal(c.state.listening,true);
 feed(c,[hand('palm')],5100,8100);
 assert.equal(c.state.active,true);
});

test('엄지 척 연결은 유지 뒤 한 번 기록하고 손바닥 뒤집기는 시작과 끝을 순서대로 요구한다',()=>{
 const {c,events}=boot();
 const thumb=hand('fist');
 thumb.points[2]={x:.28,y:.72};thumb.points[3]={x:.27,y:.60};thumb.points[4]={x:.26,y:.50};
 c.extras=[{functionId:'copy',gesture:'A01',side:'Right',mode:'active',scope:'sandbox'}];
 feed(c,[thumb],3100,4300,100);
 assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['shortcut','copy']]);

 const {c:turn,events:turns}=boot();
 turn.extras=[{functionId:'copy',gesture:'C04',side:'Right',mode:'active',scope:'sandbox'}];
 const back=hand('palm');
 const front={...back,points:back.points.map(p=>({...p,x:1-p.x}))};
 feed(turn,[back],3100,3400);
 assert.equal(turns.length,0);
 feed(turn,[front],3500,3800);
 feed(turn,[back],3900,4200);
 assert.deepEqual(turns.map(e=>[e.command,e.functionId]),[['shortcut','copy']]);
});

test('변경한 시작 자세를 유지하더라도 시작 직후 드래그를 실행하지 않는다',()=>{
 const events: InputEvent[]=[];
 const c=new Controller({...DEFAULTS,startPose:'pinch'},event=>events.push(event));
 c.start();
 feed(c,[hand('palm')],0,400);
 assert.equal(c.state.active,false);
 feed(c,[hand('pinch')],500,4100);
 assert.equal(c.state.active,true);
 assert.deepEqual(events,[]);
 c.push([hand('palm')],4200);
 feed(c,[hand('pinch')],4300,4700);
 assert.deepEqual(events.map(event=>event.command),['dragStart']);
});

test('대체 클릭 자세와 변경한 방향에 따라 다른 클릭을 실행한다',()=>{
 const events: InputEvent[]=[];
 const c=new Controller({...DEFAULTS,bindings:{...DEFAULTS.bindings,prepare:'victory'},
  menus:{clickItems:['right','double','click']}},event=>events.push(event));
 c.start();feed(c,[hand('palm')],0,3000);
 c.push([hand('fist')],3100); feed(c,[hand('victory')],3200,3600);
 const shifted=hand('victory');shifted.points=shifted.points.map(p=>({...p,y:p.y-.1}));
 feed(c,[shifted],3800,4300);
 assert.deepEqual(events.map(event=>event.command),['right']);
});

test('내 목록은 진입 자세를 유지해도 즉시 실행하지 않고 지정한 방향에서만 기능을 보낸다',()=>{
 const events: InputEvent[]=[];
 const c=new Controller({...DEFAULTS,menus:{custom:[{id:'mine',name:'편집',gesture:'A01',items:['copy','','']}]}},
  event=>events.push(event));
 c.start();feed(c,[hand('palm')],0,3000);
 const thumb=hand('fist');
 thumb.points[2]={x:.28,y:.72};thumb.points[3]={x:.27,y:.60};thumb.points[4]={x:.26,y:.50};
 feed(c,[thumb],3100,4300);
 assert.equal(c.state.menuId,'mine');
 assert.deepEqual(events,[]);
 const shifted={...thumb,points:thumb.points.map(p=>({...p,y:p.y-.1}))};
 c.push([shifted],4400);
 assert.deepEqual(events,[]);
 c.push([shifted],4650);
 assert.deepEqual(events,[]);
 c.push([shifted],4700);
 assert.deepEqual(events.map(event=>[event.command,event.functionId]),[['shortcut','copy']]);
});

test('내 목록에 보류 기능, 중복 진입 자세, 기본 조작 자세를 등록하지 않는다',()=>{
 const entry={id:'mine',name:'편집',gesture:'victory',items:['copy','','']} as const;
 const custom={...entry,items:[...entry.items] as ['copy','','']};
 assert.ok(validateSettings({...DEFAULTS,menus:{custom:[{...custom,items:['close-all','','']}]}}));
 assert.ok(validateSettings({...DEFAULTS,menus:{custom:[custom,{...custom,id:'second'}]}}));
 assert.ok(validateSettings({...DEFAULTS,scrollPose:'victory',menus:{custom:[custom]}}));
});

test('스킬 목록을 V로 변경하면 합장 대신 V로 열리고, 자세를 푼 뒤 평소 이동 자세로 스킬을 고를 수 있다',()=>{
 const {c,events}=boot();
 c.settings={...c.settings,menus:{skillOpener:'victory'}};
 c.skillBindings=[{id:'palm-skill',gesture:'palm'}];
 feed(c,prayerHands(),3100,4100,100);
 assert.equal(c.state.skillMenu,'idle');
 const before={...c.state.pointer};
 feed(c,[hand('victory')],4200,4800);
 assert.equal(c.state.skillMenu,'idle');
 feed(c,[hand('victory')],4900,5600);
 assert.equal(c.state.skillMenu,'release');
 assert.deepEqual(events,[]);
 feed(c,[hand('palm')],5700,6800);
 assert.equal(c.state.skillMenu,'playing');
 assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['skill','palm-skill']]);
 assert.deepEqual(c.state.pointer,before);
});

test('스킬 목록을 여는 자세는 한 번 풀고 다시 취하면 스킬 발동에도 쓸 수 있다',()=>{
 const {c,events}=boot();
 c.settings={...c.settings,menus:{skillOpener:'victory'}};
 c.skillBindings=[{id:'v-skill',gesture:'victory'}];
 feed(c,[hand('victory')],3100,4500);
 assert.equal(c.state.skillMenu,'release');
 assert.deepEqual(events,[]);
 feed(c,[hand('palm')],4600,4900);
 assert.equal(c.state.skillMenu,'select');
 feed(c,[hand('victory')],5000,5700);
 assert.deepEqual(events.map(e=>[e.command,e.functionId]),[['skill','v-skill']]);
});

test('스킬 목록을 여는 제스처와 같은 상태에서 쓰는 기본 조작·내 목록·추가 연결의 충돌을 막는다',()=>{
 const settings={...DEFAULTS,menus:{skillOpener:'victory' as const}};
 assert.equal(validateSettings(settings),null);
 assert.ok(validateSettings({...settings,scrollPose:'victory'}));
 assert.ok(validateSettings({...settings,menus:{...settings.menus,custom:[{id:'mine',name:'편집',gesture:'victory',items:['copy','','']}]}}));
 const binding={functionId:'copy',side:'Right',gesture:'victory',scope:'sandbox',mode:'active'} as const;
 assert.ok(controlConflict(settings,[binding]));
 assert.equal(controlConflict(settings,[{...binding,side:'Left'}]),null);
});

/** 주먹의 검지 형태를 유지한 채 엄지를 펴서 두 판정의 우선순위를 확인합니다. */
function thumbsUp(side: Hand['side']='Right'){
 const thumb=hand('fist',side);
 thumb.points[2]={x:.28,y:.72};thumb.points[3]={x:.27,y:.60};thumb.points[4]={x:.26,y:.50};
 return thumb;
}

test('여분 손 모양으로 드래그하고 추적이 사라지면 즉시 놓는다',()=>{
 const events: InputEvent[]=[];
 const c=new Controller({...DEFAULTS,bindings:{...DEFAULTS.bindings,drag:'A01'}},e=>events.push(e));
 c.start();feed(c,[hand('palm')],0,3000);
 const fist=hand('fist');
 fist.points[3]={x:.34,y:.72};fist.points[4]={x:.37,y:.69};
 feed(c,[fist],3100,3400);
 assert.deepEqual(events,[]);
 const thumb=thumbsUp();
 feed(c,[thumb],3500,3800);
 assert.equal(c.state.phase,'drag');
 const moved={...thumb,points:thumb.points.map(p=>({...p,x:p.x+.04}))};
 c.push([moved],3900);
 assert.ok(c.state.pointer.x<.5);
 c.push([],4000);
 assert.deepEqual(events.map(e=>e.command),['dragStart','dragEnd']);
 assert.equal(events[1].cancelled,true);
});

test('여분 자세로 제어를 시작·해제하며 원래 자세로는 시작하지 않는다',()=>{
 const c=new Controller({...DEFAULTS,startPose:'A01',releasePose:'F01',menus:{skillOpener:'A03'}},()=>{});
 c.start();feed(c,[hand('palm')],0,3200);assert.equal(c.state.active,false);
 feed(c,[thumbsUp()],3300,6300);assert.equal(c.state.active,true);
 c.push([hand('palm')],6400);
 feed(c,prayerHands(),6500,9400);assert.equal(c.state.active,true);
 feed(c,prayerHands(),9500,9500);assert.equal(c.state.active,false);
});

test('양손 시작 제스처는 손 하나로 시작하지 않고 양손을 유지해야 한다',()=>{
 const c=new Controller({...DEFAULTS,startPose:'F01'},()=>{});
 c.start();feed(c,[prayerHands()[0]],0,3200);assert.equal(c.state.active,false);
 feed(c,prayerHands(),3300,6300);assert.equal(c.state.active,true);
});

test('스크롤에 여분 자세를 쓰면 제어 손의 방향으로 연속 이동한다',()=>{
 const events: InputEvent[]=[];
 const c=new Controller({...DEFAULTS,scrollPose:'A01'},e=>events.push(e));
 c.start();feed(c,[hand('palm')],0,3000);
 feed(c,[thumbsUp()],3100,3900);
 assert.ok(events.length>0);
 assert.ok(events.every(e=>e.command==='scroll'&&e.value!<0));
});

test('순간 동작과 이미 배정된 여분 제스처의 충돌을 막는다',()=>{
 const move={...DEFAULTS,bindings:{...DEFAULTS.bindings,move:'A01' as const}};
 const binding={functionId:'copy',side:'Right',gesture:'A01',scope:'sandbox',mode:'active'} as const;
 assert.equal(validateSettings(move),null);
 assert.ok(controlConflict(move,[binding]));
 assert.ok(validateSettings({...move,menus:{skillOpener:'A01'}}));
 assert.ok(validateSettings({...DEFAULTS,releasePose:'F01'}));
 assert.ok(validateSettings({...DEFAULTS,startPose:'F12' as never}));
});

test('사용자가 정한 제어 시작·해제 시간은 각각 독립적으로 적용된다', () => {
  const controller = new Controller({ ...DEFAULTS, startHold: 1500, releaseHold: 4500 }, () => {});
  controller.start();
  feed(controller, [hand('palm')], 0, 1400);
  assert.equal(controller.state.active, false);
  controller.push([hand('palm')], 1500);
  assert.equal(controller.state.active, true);
  const fists = [hand('fist'), hand('fist', 'Left')];
  feed(controller, fists, 1600, 6000);
  assert.equal(controller.state.active, true);
  controller.push(fists, 6100);
  assert.equal(controller.state.active, false);
  assert.equal(validateSettings(DEFAULTS), null);
  assert.ok(validateSettings({ ...DEFAULTS, skillHold: 0 }));
});

test('스킬 목록을 연 뒤 등록 자세에 사용자 유지 시간을 적용한다', () => {
  const { c, events } = boot();
  c.settings = { ...c.settings, skillHold: 1200 };
  c.skillBindings = [{ id: 'stars', gesture: 'victory' }];
  feed(c, prayerHands(), 3100, 3900);
  assert.equal(c.state.skillMenu, 'release');
  feed(c, [scrollHand('down')], 4000, 4500);
  assert.equal(c.state.skillMenu, 'select');
  feed(c, [hand('victory')], 4600, 5700);
  assert.equal(events.length, 0);
  c.push([hand('victory')], 5800);
  assert.equal(events.at(-1)?.functionId, 'stars');
});

test('방향에 있어도 검지가 구부러진 동안에는 클릭하지 않는다', () => {
  const { c, events } = boot();
  openMenu(c);
  const hook = hand('hook');
  hook.points = hook.points.map(point => ({ ...point, y: point.y - .1 }));
  c.push([hook], 3650);
  assert.equal(events.length, 0);
  assert.equal(c.state.phase, 'menu');
  c.push([movedPoint(0, -.1)], 3700);
  assert.deepEqual(events.map(event => event.command), ['click']);
});

test('무량공처 스크롤 대체는 목록을 연 다음 자세를 풀고 다시 유지해야 발동한다', () => {
  const { c, events } = boot();
  c.skillBindings = [{ id: 'gojo-skill', gesture: 'gojo', scrollFallback: true }];
  const scrolling = [scrollHand('down')];
  feed(c, prayerHands(), 3100, 3900);
  feed(c, scrolling, 4000, 5000);
  assert.equal(c.state.skillMenu, 'select');
  assert.deepEqual(events, []);
  c.push([hand('fist')], 5100);
  feed(c, scrolling, 5200, 5900);
  assert.deepEqual(events.map(event => [event.command, event.functionId]), [['skill', 'gojo-skill']]);
});

test('대체 옵션을 끈 무량공처에는 스크롤 자세가 스킬을 발동하지 않는다', () => {
  const { c, events } = boot();
  c.skillBindings = [{ id: 'gojo-skill', gesture: 'gojo' }];
  feed(c, prayerHands(), 3100, 3900);
  feed(c, [scrollHand('down')], 4000, 4500);
  c.push([hand('fist')], 4600);
  feed(c, [scrollHand('down')], 4700, 5600);
  assert.equal(c.state.skillMenu, 'select');
  assert.deepEqual(events, []);
});
