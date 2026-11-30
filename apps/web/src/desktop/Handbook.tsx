import { ScreenTour } from '../homepage/ScreenTour';
import { WebButton } from '../ui/WebUI';
import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Camera, CircleAlert, FolderDown, Hand, MonitorPlay, MousePointer2, Settings2, Sparkles } from 'lucide-react';
import { asset } from '../SitePages';

const topics = [
  { id: 'start', label: '처음 시작하기', icon: Camera },
  { id: 'click', label: '첫 클릭과 기본 조작', icon: MousePointer2 },
  { id: 'skills', label: '스킬 만들기와 실행', icon: Sparkles },
  { id: 'customize', label: '손동작과 목록 변경', icon: Settings2 },
  { id: 'backup', label: '계정과 설정 백업', icon: FolderDown },
  { id: 'help', label: '문제 해결', icon: CircleAlert },
] as const;

const gestures = [
  { title: '이동', image: 'palm', action: '손바닥을 펴고 손 전체를 움직이세요.' },
  { title: '정지', image: 'fist', action: '커서가 목표 위에 닿으면 주먹을 쥐세요.' },
  { title: '클릭 목록', image: 'point', action: '주먹에서 검지만 펴고 잠깐 유지하세요.' },
  { title: '드래그', image: 'pinch', action: '엄지와 검지를 맞대고 움직인 뒤, 두 손가락을 벌려 놓으세요.' },
  { title: '스크롤', image: 'scroll-flat', action: '검지와 중지를 붙여 펴고 손끝을 위나 아래로 향하게 하세요. 손끝을 수평으로 돌리거나 자세를 풀면 멈춰요.' },
];

type Topic = (typeof topics)[number]['id'];

function Steps({ children }: { children: ReactNode }) {
  return <ol className="handbook-steps">{children}</ol>;
}

/** 기본 설정에서의 조작 순서를 보여주고, 변경 경로와 문제 해결을 안내합니다. */
export function Handbook({ openControl, openSkills, openSettings, web, openDownload }: {
  web: boolean; openDownload: () => void; openControl: () => void; openSkills: () => void; openSettings: () => void;
}) {
  const [topic, setTopic] = useState<Topic>('start');
  const title = useRef<HTMLHeadingElement>(null);
  const index = topics.findIndex(item => item.id === topic);
  function selectTopic(next: Topic) {
    setTopic(next);
    requestAnimationFrame(() => {
      title.current?.scrollIntoView({ block: 'start' });
      title.current?.focus({ preventScroll: true });
    });
  }

  return <section className={web ? "web-handbook" : "desktop-handbook desktop-handbook-guide"}>
    <nav aria-label="설명서 목차">
      {topics.map(({ id, label, icon: Icon }) => <WebButton className={web ? "justify-start text-left" : undefined} type="button" key={id}
        aria-current={id === topic ? 'page' : undefined} onClick={() => selectTopic(id)}>
        <Icon size={17} aria-hidden="true" />{label}
      </WebButton>)}
    </nav>
    <article className="handbook-article" aria-labelledby="desktop-handbook-title">
      <ScreenTour page="guide" desktop={!web}/>
      <h2 id="desktop-handbook-title" ref={title} tabIndex={-1}>{topics[index].label}</h2>
      {topic === 'start' && <>
        <p className="handbook-intro">{web
          ? '첫 연습은 웹캠이 있는 브라우저에서 시작하세요. 아래 순서대로 연습 화면의 사진을 클릭해 볼 수 있어요.'
          : '까딱은 웹캠으로 손을 읽어 Windows 커서를 움직이는 앱이에요. 계정 없이도 게스트로 시작할 수 있어요.'}</p>
        {web ? <>
          <Steps>
            <li><h3>테스트에서 ‘처음 사용해요’ 열기</h3><p>처음에는 가이드가 이동부터 차례로 안내해요. 이미 설정한 동작은 ‘내 설정 테스트’에서 골라 연습하세요.</p></li>
            <li><h3>카메라 연결하고 손 보여주기</h3><p>왼손과 오른손 중 사용할 손을 고르고 카메라 접근을 허용하세요. 미리보기에 손목부터 손끝까지 들어오면 ‘선택한 손 인식됨’이 표시돼요.</p></li>
            <li><h3>연습 화면에서 첫 클릭하기</h3><p>제어를 시작하고 안내에 따라 시작 자세를 유지하세요. 기본 설정에서는 손바닥으로 사진 위에 커서를 옮기고 주먹으로 멈춰요. 검지만 펴서 게이지를 채운 뒤 클릭 목록의 원하는 방향으로 손을 움직이세요.</p></li>
          </Steps>
          <p>실제 Windows 창을 조작하려면 <WebButton className="product-help-link" onClick={openDownload}>Windows 다운로드</WebButton>에서 설치 파일을 받아 실행하세요.</p>
        </> : (
        <Steps>
          <li><h3>게스트로 시작하고 제어 화면 열기</h3><p>로그인 화면에서 <strong>게스트로 시작</strong>을 누르세요. 앱 왼쪽에서 <strong>제어</strong>를 선택하세요.</p></li>
          <li><h3>웹캠 연결하기</h3><p>카메라를 고르고 <strong>카메라 연결</strong>을 누르세요. 권한을 묻는 창이 뜨면 허용하고, 제어 화면에 내 영상이 나오는지 확인하세요.</p></li>
          <li><h3>조작할 손 보여주기</h3><p>왼손 또는 오른손 하나를 고르세요. 그 손의 손목부터 손끝까지 화면에 보이도록 하고, 상단에 <strong>손 인식됨</strong>이 뜨는지 확인하세요.</p></li>
          <li><h3>제어를 켜고 커서 움직이기</h3><p><strong>제어 시작</strong>을 누른 뒤, 기본 설정이라면 선택한 손의 손바닥을 펴고 3초 유지하세요. <strong>조작 중</strong>이 뜨면 손바닥을 편 채 손 전체를 살짝 움직여 보세요.</p></li>
        </Steps>)}
        <aside className="handbook-tip"><Hand size={19}/><p>{web ? <>연습용 화면을 벗어나려면 <strong>테스트 종료</strong>를 누르세요. 카메라 연결과 손 제어가 함께 종료돼요.</> : <>처음 연습할 때는 <strong>시작하면 창 숨기기</strong>를 꺼 두세요. 창이 이미 숨겨졌다면 Windows 작업 표시줄 오른쪽 알림 영역에서 까딱 아이콘을 눌러 다시 열 수 있어요.</>}</p></aside>
        <WebButton type="button" className="button primary" onClick={openControl}><MonitorPlay size={17} /> {web ? "웹 가이드 체험 열기" : "제어 화면 열기"}</WebButton>
      </>}
      {topic === 'click' && <>
        <p className="handbook-intro">{web ? "연습용 사진 갤러리에서 아래 순서로 사진 한 장을 열어 보세요." : "Windows 앱에서 메모장 같은 창을 열고 기본 손동작으로 눌러 보세요."}</p>
        <Steps>
          <li><h3>커서를 목표에 놓아요</h3><p>손바닥을 편 채 움직여 커서를 목표에 올린 뒤 주먹을 쥐어 멈추세요.</p></li>
          <li><h3>클릭 목록을 열어요</h3><p>주먹 상태에서 검지만 펴고 잠깐 유지하세요. 커서 옆의 게이지가 채워지면 방향을 고르는 목록이 나와요.</p></li>
          <li><h3>원하는 방향으로 손 전체를 옮겨요</h3><p>검지를 편 채 손 전체를 조금 움직이세요. 방향에 닿으면 원래 커서 위치에서 바로 클릭돼요.</p></li>
        </Steps>
        <dl className="handbook-directions">
          <div><dt>↑ 위</dt><dd>일반 클릭</dd></div>
          <div><dt>→ 오른쪽</dt><dd>더블클릭</dd></div>
          <div><dt>← 왼쪽</dt><dd>우클릭</dd></div>
          <div><dt>↓ 아래</dt><dd>취소</dd></div>
        </dl>
        <h3 className="handbook-subtitle">기본 손동작 한눈에 보기</h3>
        <div className="handbook-gestures">{gestures.map(gesture => <section key={gesture.image}>
          <img src={asset(`gestures/${gesture.image}.png`)} alt="" />
          <div><h3>{gesture.title}</h3><p>{gesture.action}</p></div>
        </section>)}</div>
        <aside className="handbook-tip"><MousePointer2 size={19}/><p>제어를 즉시 중지하려면 <kbd>{web ? 'Esc' : 'Ctrl + Alt + F12'}</kbd>를 누르세요. 기본 해제 손동작은 양손 주먹을 3초 유지하는 동작이에요.</p></aside>
      </>}
      {topic === 'skills' && <>
        <p className="handbook-intro">스킬은 손동작으로 영상이나 소리를 재생하는 기능이에요. 먼저 앱에서 효과를 확인하고 제어 중에 실행해 보세요.</p>
        <h3 className="handbook-subtitle">스킬 만들기</h3>
        <Steps>
          <li><h3>새 스킬과 발동 자세 고르기</h3><p><strong>내 스킬 → 새 스킬</strong>을 눌러 생성 탭을 여세요. 이름을 적고 효과를 재생할 손동작을 고르세요.</p></li>
          <li><h3>효과 파일과 재생 방식 정하기</h3><p>영상 또는 음향을 하나 이상 넣으세요. 영상이 있으면 재생 구간과 화면에 표시할 크기를 고르고, 음량은 0~150%에서 조절할 수 있어요.</p></li>
          <li><h3>미리보기하고 저장하기</h3><p><strong>미리보기</strong>로 영상과 소리를 확인한 뒤 <strong>스킬 만들기</strong>를 누르세요. 저장하면 왼쪽 목록에 나타나요. 수정하거나 삭제하려면 목록에서 해당 스킬을 고르세요.</p></li>
        </Steps>
        <h3 className="handbook-subtitle">카메라 테스트와 Windows에서 실행</h3>
        <p><strong>카메라 테스트 → 제스처 테스트 시작</strong>에서 방금 저장한 자세를 취해 보세요. 기본 발동 시간은 0.65초예요.</p>
        <p>Windows 제어 중에는 기본값인 양손 합장으로 스킬 목록을 열고, 손을 뗀 다음 발동 자세를 유지하세요. 효과는 커서가 있는 모니터에 나타나고, 재생 중 <kbd>Esc</kbd>로 영상과 음향을 멈출 수 있어요.</p>
        <WebButton type="button" className="button primary" onClick={openSkills}>내 스킬 열기 <ArrowRight size={16}/></WebButton>
      </>}
      {topic === 'customize' && <>
        <p className="handbook-intro">앞 장의 손 모양과 시간은 기본값이에요. 동작이 불편하면 설정에서 필요한 부분만 바꿔 보세요.</p>
        <dl className="handbook-facts">
          <div><dt>기능·제스처</dt><dd>기능을 검색하고 현재 제스처의 변경 버튼을 누르세요. 추가 단축키 연결은 카메라로 연습할 수 있어요. 연결한 모든 단축키가 Windows에서 실행되는 것은 아니에요.</dd></div>
          <div><dt>조작 편집</dt><dd><strong>클릭 목록</strong>에서 방향과 클릭 종류를 맞바꿀 수 있어요. <strong>스킬 목록</strong>에서 열기 자세·표시·순서를, <strong>내 목록</strong>에서 자신만의 메뉴를 편집하세요.</dd></div>
          <div><dt>반응·손 설정</dt><dd>커서가 너무 많이 움직이면 이동 범위를 줄여 보세요. 클릭 목록을 열기 힘들면 열기 시간을 조절할 수 있어요. 제어 시작·해제와 스킬 발동 시간은 <strong>추가 반응 설정</strong>에 있어요.</dd></div>
        </dl>
      </>}
      {topic === 'backup' && <>
        <dl className="handbook-facts">
          <div><dt>게스트로 사용</dt><dd>계정 서버에 연결하지 않아도 손으로 제어할 수 있어요. 설정과 게스트 스킬은 이 PC에 저장돼요.</dd></div>
          <div><dt>계정으로 로그인</dt><dd>서버에 연결되면 계정의 설정과 스킬을 불러와요. {web ? "웹 오른쪽 위의 내 계정에서 닉네임과 사진을 바꿀 수 있어요." : "왼쪽 아래 프로필에서 닉네임과 사진을 바꿀 수 있어요."}</dd></div>
          <div><dt>설정 백업하기</dt><dd><strong>설정 → 설정 백업 → 설정 파일 내려받기</strong>를 누르세요. 제어 설정과 손동작 연결이 JSON으로 저장돼요.</dd></div>
          <div><dt>백업 적용하기</dt><dd><strong>설정 파일 선택</strong>으로 JSON 파일을 열고, 조작할 손과 연결 개수를 확인한 뒤 <strong>설정 적용</strong>을 누르세요. 영상·음향과 계정 정보는 이 파일에 포함되지 않아요.</dd></div>
        </dl>
        <WebButton type="button" className="button primary" onClick={openSettings}>설정 백업 열기 <ArrowRight size={16}/></WebButton>
      </>}
      {topic === 'help' && <>
        <p className="handbook-intro">화면 상단의 카메라 상태와 커서 근처에 뜨는 까딱 안내를 먼저 확인하세요.</p>
        <dl className="handbook-facts">
          <div><dt>카메라 영상이 안 나와요</dt><dd>제어 화면에서 사용할 카메라를 다시 선택하고 권한을 확인하세요. 다른 앱이 카메라를 사용 중이라면 해당 앱을 닫고 다시 연결해 보세요.</dd></div>
          {web && <div><dt>웹에서 카메라 권한을 거부했어요</dt><dd>브라우저 주소창 옆의 사이트 설정에서 카메라를 허용한 뒤 테스트에서 다시 연결하세요. <WebButton className="product-help-link" type="button" onClick={openControl}>가이드 체험으로 돌아가기</WebButton></dd></div>}
          <div><dt>손 인식 대기에서 그대로예요</dt><dd>선택한 손의 손목과 손끝을 전부 카메라에 보여주세요. 배경과 손이 구분되도록 조명을 조절하세요. 반대 손으로 인식되면 반응·손 설정에서 좌우 손 판정 반전을 확인하세요.</dd></div>
          <div><dt>클릭 목록이 안 열려요</dt><dd>손바닥으로 이동한 뒤 주먹으로 먼저 멈추세요. 다른 손가락은 접은 채 검지만 펴고, 목록이 열린 다음 방향으로 손을 옮기세요.</dd></div>
          <div><dt>스킬이 실행되지 않아요</dt><dd>미리보기에서 파일 재생을 확인하세요. 제어 중 스킬 목록이 열렸는지, 목록을 여는 자세를 먼저 풀었는지, 스킬이 목록에 표시되도록 설정됐는지 확인하세요.</dd></div>
          <div><dt>제어를 멈추고 싶어요</dt><dd>제어 화면에서 중지 버튼을 누르거나 <kbd>{web ? 'Esc' : 'Ctrl + Alt + F12'}</kbd>를 누르세요. 재생 중인 효과만 멈추려면 <kbd>Esc</kbd>를 누르세요.</dd></div>
        </dl>
      </>}
      <footer className="handbook-pagination" aria-label="설명서 장 이동">
        {index > 0 && <WebButton type="button" className="button secondary" onClick={() => selectTopic(topics[index - 1].id)}>
          <ArrowLeft size={16} /> {topics[index - 1].label}
        </WebButton>}
        {index < topics.length - 1 && <WebButton type="button" className="button secondary" onClick={() => selectTopic(topics[index + 1].id)}>
          {topics[index + 1].label} <ArrowRight size={16} />
        </WebButton>}
      </footer>
    </article>
  </section>;
}
