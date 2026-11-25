import { ArrowRight, Camera, Hand, Keyboard } from 'lucide-react';
import { asset } from './SitePages';

const gestures = [
  { title: '커서 이동', image: 'palm', description: '선택한 손의 손바닥을 펴고 움직이면 커서가 따라와요.' },
  { title: '커서 정지', image: 'fist', description: '원하는 위치에서 주먹을 쥐면 커서가 멈춰요.' },
  { title: '클릭 메뉴', image: 'point', description: '주먹을 쥔 뒤 검지만 펴서 유지하세요. 메뉴가 열리면 커서 위치가 고정돼요.', detail: '손 전체를 위로 움직여 클릭, 오른쪽은 더블클릭, 왼쪽은 우클릭. 아래 방향이나 손 모양을 바꿔 취소할 수 있어요.' },
  { title: '드래그', image: 'pinch', description: '엄지와 검지를 붙여 잡고, 손을 옮긴 뒤 두 손가락을 벌려 놓아요.' },
  { title: '스크롤', image: 'scroll-flat', description: '검지와 중지를 붙여 손끝을 위나 아래로 향한 채 유지하세요. 수평으로 돌리거나 자세를 풀면 멈춰요.' },
];

export function UsageGuide({ practice, desktop }: { practice: () => void; desktop: boolean }) {
  return <section className="usage-page">
    <div className="usage-start">
      <div>
        <h2>카메라를 연결하고 시작하세요</h2>
        <p>사용할 손을 고른 뒤 손 전체가 화면에 들어오게 해주세요. 기본 시작 자세는 손바닥을 펴고 3초 유지하는 거예요.</p>
      </div>
      <button className="button primary" onClick={practice}>{desktop ? 'Windows 제어 열기' : '가이드 시작'} <ArrowRight size={17}/></button>
    </div>
    <h2 className="usage-section-title">기본 제스처</h2>
    <div className="usage-grid">
      {gestures.map(({ title, image, description, detail }) => <article className="usage-card" key={image}>
        <div className="usage-picture"><img className={image === 'scroll-flat' ? 'direction-reference' : undefined} src={asset(`gestures/${image}.png`)} alt={title + ' 손 모양'}/></div>
        <div><h3>{title}</h3><p>{description}</p>{detail && <p className="usage-detail">{detail}</p>}</div>
      </article>)}
      <article className="usage-card usage-two-hands">
        <div className="usage-picture"><Hand size={38}/><Hand size={38}/></div>
        <div><h3>양손 조작</h3><p>두 손을 벌리거나 모아 확대·축소해요. 손바닥을 양옆에서 같은 높이로 나란히 두고 약 0.8초 유지하면 창 메뉴가 열려요.</p><p className="usage-detail">스킬 목록은 기본으로 합장해서 열고, 손을 떼어 등록한 자세를 취하면 효과가 재생돼요.</p></div>
      </article>
    </div>
    <div className="usage-stop"><Keyboard size={24}/><div><h3>제어 멈추기</h3><p>중지 버튼 또는 <kbd>{desktop ? 'Ctrl + Alt + F12' : 'Esc'}</kbd>를 누르세요. 기본 해제 자세는 양손 주먹을 3초 유지하는 거예요.</p></div></div>
    <p className="usage-note"><Camera size={16}/> 손 이미지는 자세를 설명하는 예시예요. 제스처를 변경했다면 설정에서 내 동작을 확인하세요.</p>
  </section>;
}
