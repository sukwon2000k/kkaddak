import { ControlPreview } from './components/ControlPreview';
import { useReducedMotion } from 'motion/react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, GalleryHorizontalEnd, X, ZoomIn, ZoomOut } from 'lucide-react';
import './screen-tour.css';

type Step = { kind:'picture'|'cursor'|'video'; asset:string; title:string; detail:string; alt:string };
const webSteps:Step[] = [
  {kind:'picture', asset:'start', title:'앱에서 웹캠을 연결해요', detail:'웹에서는 테스트 화면에서 사용할 손을 고르고 ‘카메라 연결하기’를 누르세요. 카메라 접근을 허용하고 손목과 손끝을 함께 보여주세요.', alt:'웹 테스트의 손 선택과 카메라 연결 버튼'},
  {kind:'cursor', asset:'move', title:'간단한 손짓으로 모니터를 조작해봐요', detail:'손바닥을 펴서 커서를 옮기고, 주먹을 쥐어 멈춰요. 검지만 펴서 클릭 목록을 연 뒤 손을 위로 움직이면 클릭돼요.', alt:'손바닥으로 사진 위까지 커서를 이동하고 주먹으로 정지하는 예시'},
  {kind:'picture', asset:'settings', title:'커서 속도와 반응을 내 취향에 맞춰요', detail:'설정 → 반응·손 설정에서 ‘커서 이동 범위’를 높이면 손을 조금만 움직여도 커서가 멀리 가요. 손떨림에 민감하면 ‘커서 반응’을 잔잔하게 낮춰보세요.', alt:'커서 반응과 이동 범위를 조절하는 두 슬라이더'},
  {kind:'video', asset:'web-skill-build', title:'나만의 스킬을 만들어 저장해요', detail:'스킬 탭에서 ‘SF 홀로그램’을 골라 ‘이 영상으로 스킬 만들기’를 누르세요. 발동 손짓으로 주먹을 선택하고 저장하면 내 스킬 목록에 나타나요. 직접 찍은 영상은 ‘새 스킬’에서 고를 수 있어요.', alt:'SF 홀로그램 선택부터 주먹 지정, 저장, 내 스킬 목록 확인까지의 화면 녹화'},
  {kind:'video', asset:'skill-perform', title:'합장으로 목록을 열고 주먹으로 실행해요', detail:'제어 중에 두 손바닥을 모아 스킬 목록을 여세요. 목록이 뜨면 두 손을 떼고, 방금 등록한 주먹 자세를 유지해요. 연결한 SF 홀로그램이 화면에 재생돼요.', alt:'합장으로 목록을 열고 두 손을 뗀 뒤 주먹을 쥐어 SF 홀로그램을 재생하는 시연'},
];
// 홈과 앱 설명서에는 데스크톱 녹화본, 웹 설명서에는 브라우저 녹화본을 사용합니다.
const appSteps = webSteps.map(step => ({
  ...step,
  asset: step.kind==='picture' ? 'desktop-'+step.asset : step.asset==='web-skill-build' ? 'desktop-skill-build' : step.asset,
  ...(step.asset==='start' ? {
    detail:'제어 화면에서 사용할 손과 웹캠을 고르고 ‘카메라 연결’을 누르세요. 손목과 손끝이 보이면 ‘제어 시작’을 누르고 안내된 시작 자세를 유지하세요.',
    alt:'제어 화면의 카메라 미리보기와 카메라 연결 버튼',
  } : {}),
}));

/** 페이지에 진입할 때 실행 화면을 안내하고, 닫은 뒤에도 같은 버튼으로 다시 볼 수 있습니다. */
export function ScreenTour({page, desktop=false}:{page:'home'|'guide';desktop?:boolean}) {
  const reduceMotion=useReducedMotion();
  const app=desktop||page==='home';
  const steps=app?appSteps:webSteps;
  const storageKey='kkaddak.tour.v1.'+page+'.'+(app?'app':'web');
  const [open,setOpen]=useState(()=>{
    try {return sessionStorage.getItem(storageKey)!=='hide';} catch {return true;}
  });
  const [index,setIndex]=useState(0);
  const [zoom,setZoom]=useState(false);
  const [hide,setHide]=useState(!open);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const touch=useRef<{x:number;y:number}|null>(null);
  const step=steps[index];
  const last=index===steps.length-1;
  useEffect(()=>{
    const el=dialog.current;
    if(!open||!el) return;
    el.showModal();
    document.dispatchEvent(new Event('kkaddak-tour'));
    return ()=>{
      el.close();
      document.dispatchEvent(new Event('kkaddak-tour'));
    };
  },[open]);
  function slide(next:number) {
    setIndex(Math.max(0,Math.min(steps.length-1,next)));setZoom(false);
  }
  function close() {
    try {if(hide) sessionStorage.setItem(storageKey,'hide'); else sessionStorage.removeItem(storageKey);} catch { /* 저장이 차단되어도 안내는 닫습니다. */ }
    setOpen(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  return <>
    <button ref={trigger} type="button" className="tour-launch" onClick={()=>{slide(0);setOpen(true);}}>
      <GalleryHorizontalEnd size={16}/> 가이드북 보기
    </button>
    {open&&createPortal(<dialog className="tour-dialog" ref={dialog} aria-label="까딱 가이드북"
      onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}
      onKeyDown={e=>{
        if(zoom || e.target instanceof HTMLVideoElement)return;
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slide(index+(e.key==='ArrowLeft'?-1:1));}
      }}>
      <div className="tour-card"><header><div><span>{app?'Windows 앱':'웹 브라우저'} 실행 화면</span>
        <h2>까딱 가이드북</h2></div>
        <button type="button" className="tour-icon" onClick={close} aria-label="가이드북 닫기" autoFocus><X size={18}/>닫기</button></header>
        <div className="tour-visual" onTouchStart={e=>{touch.current=e.target instanceof HTMLVideoElement ? null : {x:e.touches[0].clientX,y:e.touches[0].clientY};}}
          onTouchEnd={e=>{const p=touch.current;touch.current=null;if(!p||zoom)return;
            const dx=e.changedTouches[0].clientX-p.x,dy=e.changedTouches[0].clientY-p.y;
            if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy))slide(index+(dx<0?1:-1));}}>
          {step.kind==='cursor' ? <ControlPreview layout="guide"/> : step.kind==='video' ? (
            <video key={step.asset} className="tour-film" controls playsInline muted autoPlay={!reduceMotion}
              poster={import.meta.env.BASE_URL+'tour/'+step.asset+'.webp'}
              src={import.meta.env.BASE_URL+'tour/'+step.asset+'.webm'} aria-label={step.alt}/>
          ) : <>
          <div key={step.asset} className={'tour-picture'+(zoom?' zoom':'')} tabIndex={zoom?0:undefined}>
            <img src={import.meta.env.BASE_URL+'tour/'+step.asset+'.webp'} alt={step.alt} draggable={false}/></div>
          <button type="button" className="tour-zoom" aria-pressed={zoom} aria-label={zoom?'이미지 축소':'이미지 확대'} onClick={()=>setZoom(!zoom)}>
            {zoom?<ZoomOut size={17}/>:<ZoomIn size={17}/>}</button></>}
        </div>
        <div className="tour-copy" aria-live="polite" aria-atomic="true"><small>{index+1} / {steps.length}</small><h3>{step.title}</h3><p>{step.detail}</p></div>
        <footer><label><input type="checkbox" checked={hide} onChange={e=>setHide(e.target.checked)}/>이 탭에서 다시 자동으로 열지 않기</label>
          <div><button type="button" className="tour-icon" disabled={index===0} onClick={()=>slide(index-1)} ><ArrowLeft size={17}/>이전</button>
          <button type="button" className="tour-next" onClick={last?close:()=>slide(index+1)}>{last ? <>확인<Check size={16}/></> : <>다음<ArrowRight size={16}/></>}</button></div></footer>
      </div>
    </dialog>,document.body)}
  </>;
}
