import { useState } from 'react';
import { BookOpen, Hand, Keyboard, MousePointer2, Play, Settings, ShieldCheck } from 'lucide-react';
import { HandLandmarks } from '../desktop/DesktopLoginArt';
import { asset, type TestMode } from '../SitePages';
import { WindowsDownload } from './WindowsDownload';

const gestures = [
  { image: 'palm', label: '커서 이동', pose: '손바닥을 편 채 손 전체를 움직여요.' },
  { image: 'fist', label: '커서 정지', pose: '주먹을 쥐면 커서가 멈춰요.' },
  { image: 'point', label: '클릭 메뉴', pose: '정지한 뒤 검지만 펴고 잠깐 유지해요.' },
  { image: 'pinch', label: '드래그', pose: '엄지와 검지를 집고 손을 옮겨요.' },
] as const;

const reasons = [
  { icon: Hand, title: '손에 음식이 묻었을 때', description: '간식을 먹는 중에도 손짓으로 영상을 멈추거나 다음 화면을 볼 수 있어요.' },
  { icon: MousePointer2, title: '마우스를 잡기 번거로울 때', description: '짧은 클릭이나 스크롤은 웹캠 앞에서 손만 움직여 실행할 수 있어요.' },
  { icon: Keyboard, title: '다른 입력 방식이 필요할 때', description: '조작할 손과 동작, 반응 속도를 스스로 고르고 손짓을 대체 입력으로 사용할 수 있어요.' },
];

/** 기본 손동작과 화면 반응을 선택해서 읽을 수 있는 예시입니다. */
function GestureIllustration() {
  const [index, setIndex] = useState(0);
  const gesture = gestures[index];
  return (
    <section className="product-gesture-section" aria-labelledby="gesture-preview-title">
      <div>
        <h2 id="gesture-preview-title">손을 움직이면 화면이 이렇게 반응해요</h2>
        <p>기본 손동작을 선택하면 자세와 화면 반응을 볼 수 있어요.</p>
        <div className="product-gesture-choices" role="group" aria-label="손동작 예시">
          {gestures.map((item, i) => (
            <button key={item.image} type="button" className="button secondary"
              onClick={() => setIndex(i)} aria-pressed={index === i}>{item.label}</button>
          ))}
        </div>
      </div>
      <div className="product-gesture-current" aria-live="polite" data-gesture={gesture.image}>
        <img src={asset(`gestures/${gesture.image}.png`)} alt="" loading="lazy" />
        <div><strong>{gesture.label}</strong><p>{gesture.pose}</p></div>
        <div className="product-gesture-output" aria-label={`${gesture.label} 화면 반응 예시`}>
          <img src={asset('practice/coast.webp')} alt="" loading="lazy" />
          <span className="product-example-cursor" aria-hidden="true"><MousePointer2 size={23} fill="currentColor" /></span>
          {gesture.image === 'point' && <span className="product-example-menu">일반 클릭 · 더블클릭 · 우클릭</span>}
        </div>
      </div>
    </section>
  );
}

type HomeProps = {
  open: (page: string) => void;
  practice: (mode: TestMode) => void;
};

export function HomePage({ open, practice }: HomeProps) {
  return (
    <div className="kk-home product-home">
      <section className="product-hero" aria-labelledby="home-title">
        <div className="product-hero-art" aria-hidden="true"><HandLandmarks /></div>
        <div className="product-hero-inner">
          <div className="product-intro">
            <h1 id="home-title">손짓으로 Windows를<br />조작하세요.</h1>
            <p>웹캠 앞에서 손을 움직여 커서 이동, 클릭, 드래그, 스크롤을 해보세요. 까딱은 손짓을 Windows 입력으로 바꿔주는 프로그램이에요.</p>
            <button type="button" className="product-manual-link" onClick={() => open('guide')}>
              <BookOpen size={18} aria-hidden="true" /> 설명서 보기
            </button>
          </div>
          <WindowsDownload installHelp={() => open('guide')} />
        </div>
      </section>

      <section className="product-reasons" aria-labelledby="reasons-title">
        <h2 id="reasons-title">까딱을 만든 이유</h2>
        <p className="product-section-intro">마우스를 바로 쓰기 어려운 순간에도 내 손에 편한 방식으로 컴퓨터를 조작할 수 있도록 만들었어요.</p>
        <div className="product-reasons-list">
          {reasons.map(({ title, description, icon: Icon }) => (
            <article key={title}>
              <Icon size={24} aria-hidden="true" /><h3>{title}</h3><p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <GestureIllustration />

      <section className="home-practice" aria-labelledby="home-practice-title">
        <div className="home-section-copy">
          <h2 id="home-practice-title">설치 전에 웹에서 체험하기</h2>
          <p>로그인 없이 연습용 브라우저 화면을 손짓으로 조작할 수 있어요.</p>
        </div>
        <div className="home-practice-options">
          <article>
            <span className="home-option-icon"><BookOpen size={21} aria-hidden="true" /></span>
            <div><h3>가이드 체험</h3><p>카메라 연결부터 이동과 클릭까지 순서대로 따라 해요.</p></div>
            <button type="button" className="button primary" onClick={() => practice('guide')}>가이드 체험 시작</button>
          </article>
          <article>
            <span className="home-option-icon"><Settings size={21} aria-hidden="true" /></span>
            <div><h3>기능 테스트</h3><p>내가 바꾼 동작과 반응 속도를 확인해요.</p></div>
            <button type="button" className="button secondary" onClick={() => practice('custom')}>기능 테스트 열기</button>
          </article>
        </div>
        <p className="home-privacy"><ShieldCheck size={17} aria-hidden="true" /> 카메라 영상은 내 기기에서 처리해요.</p>
      </section>
    </div>
  );
}

export function DownloadPage({ practice, installHelp }: { practice: () => void; installHelp: () => void }) {
  return (
    <div className="kk-home">
      <section className="home-download" aria-labelledby="download-title">
        <div className="home-hero-copy">
          <h1 id="download-title">까딱 다운로드</h1>
          <p className="home-description">Windows PC와 웹캠이 필요해요. 설치 후 게스트로 시작해서 바로 손으로 조작할 수 있어요.</p>
          <button className="button secondary" type="button" onClick={practice}>
            <Play size={17} aria-hidden="true" /> 웹에서 체험
          </button>
        </div>
        <WindowsDownload installHelp={installHelp} />
      </section>
      <section className="home-gestures" aria-labelledby="install-title">
        <div className="home-section-copy"><h2 id="install-title">설치하고 시작하기</h2></div>
        <ol className="home-install-steps">
          <li><b>설치 파일 실행</b><p>다운로드한 .exe 파일을 열어 설치를 완료해요.</p></li>
          <li><b>게스트로 시작 또는 로그인</b><p>게스트 설정은 이 PC에 저장돼요.</p></li>
          <li><b>카메라 연결 후 제어 시작</b><p>조작할 손을 고르고 제어 시작 안내를 따라 해요.</p></li>
        </ol>
      </section>
    </div>
  );
}
