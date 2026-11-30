import { useEffect, useRef, useState } from 'react';
import { Check, FolderHeart, Hand, MousePointer2, Pause, Play } from 'lucide-react';
import { usePreviewPlayback } from './usePreviewPlayback';
import './gesture-preview.css';

const scenes = [
  {id:'move', name:'커서 이동', hint:'손바닥을 펴서 오른쪽으로 움직이고, 사진 위에서 주먹을 쥐어 멈춰요.'},
  {id:'click', name:'클릭 목록', hint:'주먹에서 검지만 펴면 목록이 열려요. 손을 위로 움직여 일반 클릭을 골라요.'},
  {id:'drag', name:'드래그', hint:'사진 위에서 엄지와 검지를 집어 옮기고, 보관함 위에서 손을 펴요.'},
  {id:'scroll', name:'스크롤', hint:'검지와 중지를 붙여 손끝을 위로 향하면 갤러리의 앞쪽 사진으로 올라가요.'},
  {id:'skill', name:'스킬 발동', hint:'합장으로 목록을 열고 두 손을 떼요. 이 예시에서는 등록한 주먹 자세로 SF 홀로그램을 실행해요.'},
] as const;
type Scene = (typeof scenes)[number]['id'];
const pictures = [['mountain','설악산 풍경'],['coast','동해 바다'],['forest','숲속 산책로'],['field','봄날의 들판'],['lake','호수 풍경'],['waves','해변의 파도']] as const;
const base = import.meta.env.BASE_URL;
const photo = (id:string) => base+'practice/'+id+'.webp';
function ramp(t:number, start:number, end:number) {
  const x=Math.min(1,Math.max(0,(t-start)/(end-start)));
  return x*x*(3-2*x);
}

/** 손 영상의 실제 재생 시각에 맞춰 갤러리에서 일어나는 결과를 그립니다. */
function ScreenResult({id, t, active}: {id:Scene; t:number; active:boolean}) {
  const motion = id==='drag' ? ramp(t,.26,.72) : ramp(t,.12,.66);
  const x = id==='move' ? 16+52*motion : id==='drag' ? 23+51*motion : 33;
  const y = id==='drag' ? 53+8*motion : id==='move' ? 77-29*motion : 50;
  const opened = id==='click' && t>=.7;
  const menu = id==='click' && t>.3 && !opened;
  const landed = id==='drag' && t>=.79;
  const skillVideo=useRef<HTMLVideoElement>(null);
  const menuOpened=t>=.24;
  const showEffect=id==='skill' && t>=.69;
  useEffect(()=>{
    const el=skillVideo.current;
    if (!el) return;
    if (!showEffect) { el.pause(); el.currentTime=0; }
    else if (active) void el.play().catch(()=>{});
    else el.pause();
  },[active,showEffect]);
  return <div className="gp-display" aria-hidden="true">
    <div className="gp-chrome"><span className="gp-window-lights"><i/><i/><i/></span>{id==='skill'?'내 스킬':'사진 갤러리'}</div>
    <div className="gp-canvas">
      {id==='skill' ? <>
        <div className="gp-skill-choice">
          {menuOpened ? <><img src={base+'skills/hud.webp'} alt=""/><b>SF 홀로그램</b><span>{t<.54?'두 손을 떼세요':'등록한 손짓 · 주먹'}</span></> : <><Hand size={26}/><b>합장으로 목록 열기</b></>}
          <i style={{width:(100*(menuOpened?ramp(t,.54,.69):ramp(t,.10,.24)))+'%'}}/>
        </div>
        <video className={showEffect?'gp-prism visible':'gp-prism'} ref={skillVideo} src={base+'skills/hud.webm'} muted playsInline preload="metadata" />
      </> : opened ? <div className="gp-detail"><img src={photo('mountain')} alt=""/><b>설악산 풍경</b></div>
      : id==='drag' ? <>
        <div className="gp-drop"><FolderHeart size={30}/><b>{landed?'사진 1장 저장됨':'사진 보관함'}</b></div>
        <div className="gp-flying" style={{left:(7+49*motion)+'%',top:(16+13*motion)+'%',transform:'scale('+(1-.31*motion)+') rotate('+(-4*Math.sin(motion*Math.PI))+'deg)'}}><img src={photo('mountain')} alt=""/>{landed&&<Check/>}</div>
      </> : <div className="gp-photos" style={{transform:'translateY(-'+(id==='scroll'?37*(1-ramp(t,.12,.8)):0)+'%)'}}>
        {(id==='scroll'?pictures:pictures.slice(0,2)).map(([key,title],index)=><div key={key} className={id==='move'&&index===1&&t>.64?'highlight':''}><img src={photo(key)} alt=""/><b>{title}</b></div>)}
      </div>}
      {id!=='skill'&&id!=='scroll'&&<MousePointer2 className="gp-pointer" style={{left:x+'%',top:y+'%'}} size={25} fill="white"/>}
      {menu&&<div className="gp-wheel"><b className={t>.54?'picked':''}>클릭</b><i>우클릭</i><i>더블</i><i>취소</i></div>}
    </div>
  </div>;
}

/** 보이는 동안만 무음으로 재생하며, 탭 전환과 일시정지 뒤에도 손 영상과 결과를 같은 시점에 맞춥니다. */
export function ControlPreview({layout="gallery"}:{layout?:"gallery"|"guide"|"card"}) {
  const [index,setIndex]=useState(0);
  const [t,setTime]=useState(0);
  // 카드와 가이드 2장은 같은 커서 이동 장면을 반복하고, 갤러리만 다음 동작으로 넘어갑니다.
  const embedded=layout!=="gallery";
  const scene=scenes[embedded ? 0 : index];
  const media=scene.id==='skill'?'skill-prayer':scene.id;
  const {video:clip, active, setPlaying}=usePreviewPlayback(media);
  useEffect(()=>{
    if (!active) return;
    let frame=0;
    function tick() {
      const el=clip.current;
      if(el && el.duration>0) setTime(el.currentTime/el.duration);
      frame=requestAnimationFrame(tick);
    }
    tick();
    return ()=>cancelAnimationFrame(frame);
  },[active,media,clip]);
  function select(i:number) {
    if(i===index) return;
    setTime(0);setIndex(i);
  }
  return <section className={layout==='guide'?'gesture-preview guide-cursor':layout==='card'?'gesture-preview gp-cursor-card':'gesture-preview'} aria-label={embedded?'커서 이동 미리보기':undefined} aria-labelledby={embedded?undefined:'gp-title'}>
    {!embedded&&<><header><div><h2 id="gp-title">손이 움직이면 화면은 어떻게 반응할까?</h2><p>손 모양과 화면의 변화를 나란히 살펴보세요.</p></div></header>
    <div className="gp-choices" role="group" aria-label="미리보기 동작">{scenes.map((item,i)=>
      <button type="button" key={item.id} aria-pressed={index===i} onClick={()=>select(i)}>{item.name}</button>)}</div></>}
    <div className="gp-stage">
      <div className="gp-hand"><video key={scene.id} ref={clip} muted playsInline preload="none"
        poster={base+'gesture-preview/'+media+'.webp'} src={base+'gesture-preview/'+media+'.webm'}
        aria-label={scene.name+' 실사풍 손동작'} loop={embedded} onEnded={()=>{if(!embedded) select((index+1)%scenes.length);}}/>
        <span><Hand size={14}/>손동작</span></div>
      <ScreenResult key={scene.id} id={scene.id} t={t} active={active}/>
    </div>
    <footer><div><b>{scene.name}</b>{!embedded&&<p>{scene.hint}</p>}<small>AI로 재현한 손동작 예시</small></div>
      <button type="button" onClick={()=>setPlaying(!active)} aria-label={active?'미리보기 일시정지':'미리보기 재생'}>{active?<Pause size={18}/>:<Play size={18}/>}</button></footer>
    <div className="gp-progress" aria-hidden="true"><i style={{transform:'scaleX('+t+')'}}/></div>
  </section>;
}
