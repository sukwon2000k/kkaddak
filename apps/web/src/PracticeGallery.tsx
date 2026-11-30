import { WebButton } from './ui/WebUI';
import { ArrowLeft, ArrowRight, Image, RotateCcw, Star } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { asset, photos } from './SitePages';

export type PracticeStep = 'move' | 'click' | 'scroll' | 'drag' | 'finish';
export const PRACTICE_STEPS: { id: PracticeStep; label: string; title: string; art: string }[] = [
  {id:'move', label:'이동', title:'첫 사진까지 커서를 움직여요', art:'palm.png'},
  {id:'click', label:'클릭', title:'사진을 열어보세요', art:'point.png'},
  {id:'scroll', label:'스크롤', title:'갤러리 아래쪽을 살펴보세요', art:'scroll-flat.png'},
  {id:'drag', label:'드래그', title:'사진을 보관함에 넣어보세요', art:'pinch.png'},
  {id:'finish', label:'종료', title:'손 제어를 종료해보세요', art:'release.png'},
];

type GalleryProps = {
  gallery: RefObject<HTMLDivElement | null>;
  photo: string | null;
  openPhoto: (photo: string | null) => void;
  drag: boolean;
  action: 'click' | 'right' | 'double';
  children?: ReactNode;
};

/** 작은 브라우저 안에서 사진 탐색, 스크롤, 보관함 연습을 실행합니다. */
export function PracticeGallery({gallery, photo, openPhoto, drag, action, children}: GalleryProps) {
  const selected = photos.find(([id]) => id === photo);
  return <div className="practice-browser">
    <div className="browser-controls"><div className="browser-tab"><Image size={16}/> 사진 갤러리</div><div className="browser-toolbar">
      <WebButton onClick={() => { if (selected) openPhoto(null); else gallery.current?.scrollTo(0,0); }} aria-label="사진 목록으로"><ArrowLeft size={16}/></WebButton>
      <ArrowRight size={16} className="toolbar-muted"/><WebButton onClick={() => {openPhoto(null); gallery.current?.scrollTo(0,0);}} aria-label="갤러리 초기화"><RotateCcw size={15}/></WebButton>
      <span>까딱 체험 / 사진 갤러리</span><Star size={16}/></div></div>
    <div className="practice-gallery" ref={gallery} tabIndex={0} aria-label="연습용 사진 갤러리">
      <h3>{selected ? selected[1] : '사진 갤러리'}</h3>
      {drag ? children : selected ? <div className="practice-photo-detail">
        <img src={asset(`practice/${selected[0]}.webp`)} alt={selected[1]}/>
        <WebButton data-action="click" className="button secondary" onClick={() => openPhoto(null)}><ArrowLeft size={17}/> 사진 목록으로</WebButton>
      </div> : <div className="practice-photo-grid">{photos.map(([id, title]) => <WebButton
        type="button" className="practice-photo-card" key={id} data-action={action} data-photo={id} onClick={() => openPhoto(id)}>
        <img src={asset(`practice/${id}.webp`)} alt=""/><b>{title}</b><span>상세 보기</span>
      </WebButton>)}</div>}
    </div>
  </div>;
}
