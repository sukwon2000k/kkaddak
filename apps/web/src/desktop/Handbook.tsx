import { useState } from 'react';
import { ArrowRight, Camera, CircleAlert, Hand, MonitorPlay, Move, Power, UserRound, Zap } from 'lucide-react';
import { asset } from '../SitePages';

const topics = [
  { id: 'start', label: '처음 시작하기', icon: Power },
  { id: 'gestures', label: '기본 제스처', icon: Hand },
  { id: 'actions', label: '연속 동작과 목록', icon: Move },
  { id: 'skills', label: '스킬 만들기와 발동', icon: Zap },
  { id: 'account', label: '로그인과 게스트', icon: UserRound },
  { id: 'help', label: '주의사항과 문제 해결', icon: CircleAlert },
] as const;

const gestures = [
  { title: '커서 이동', image: 'palm', description: '조작할 손의 손바닥을 펴고 움직이면 커서가 따라옵니다.' },
  { title: '커서 정지', image: 'fist', description: '원하는 위치에서 주먹을 쥐면 커서가 멈춥니다.' },
  { title: '클릭 목록', image: 'point', description: '주먹으로 정지한 뒤 검지만 펴고 유지합니다. 목록이 열린 동안 커서가 고정됩니다.' },
  { title: '드래그', image: 'pinch', description: '엄지와 검지를 붙여 대상물을 잡습니다. 손을 옮긴 뒤 두 손가락을 벌리면 놓습니다.' },
  { title: '스크롤', image: 'scroll-flat', description: '검지와 중지를 붙인 상태로 손끝을 아래 또는 위로 향하면 해당 방향으로 스크롤합니다. 손끝을 수평으로 돌리거나 자세를 풀면 멈춥니다.' },
];

type Topic = (typeof topics)[number]['id'];

/** Windows 앱 설명서. 직접 입력을 보내는 화면은 기존 제어 페이지를 엽니다. */
export function Handbook({ openControl }: { openControl: () => void }) {
  const [topic, setTopic] = useState<Topic>('start');
  const active = topics.find(item => item.id === topic) ?? topics[0];

  return (
    <section className="desktop-handbook">
      <nav aria-label="설명서 목차">
        {topics.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} aria-current={id === topic ? 'page' : undefined}
            onClick={() => setTopic(id)}>
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <article className="handbook-article" aria-labelledby="desktop-handbook-title">
        <h2 id="desktop-handbook-title">{active.label}</h2>
        {topic === 'start' && <>
          <ol className="handbook-start-steps">
            <li><Camera size={19} aria-hidden="true" /><b>카메라 연결</b><p>제어 화면에서 카메라를 연결하고 영상이 들어오는지 확인합니다.</p></li>
            <li><Hand size={19} aria-hidden="true" /><b>조작할 손 선택</b><p>왼손 또는 오른손을 선택하고 손목과 손끝까지 화면에 들어오도록 합니다.</p></li>
            <li><Power size={19} aria-hidden="true" /><b>제어 시작</b><p>제어 시작을 누르고 시작 자세를 유지합니다. 기본 자세는 선택한 손의 손바닥을 펴고 3초 유지하는 동작입니다.</p></li>
          </ol>
          <p>‘시작하면 창 숨기기’를 켰다면 Windows 알림 영역의 까딱 아이콘에서 앱을 다시 열 수 있어요.</p>
          <button type="button" className="button primary" onClick={openControl}><MonitorPlay size={17} /> 제어 화면 열기 <ArrowRight size={16} /></button>
        </>}
        {topic === 'gestures' && <>
          <p>그림과 동작은 기본 설정 기준입니다. 기본 자세를 바꿨다면 설정의 기능·제스처에서 확인하세요.</p>
          <div className="handbook-gestures">
            {gestures.map(gesture => (
              <section key={gesture.image}>
                <img src={asset(`gestures/${gesture.image}.png`)} alt={`${gesture.title} 손 모양`} />
                <div><h3>{gesture.title}</h3><p>{gesture.description}</p></div>
              </section>
            ))}
          </div>
        </>}
        {topic === 'actions' && <>
          <h3>클릭과 내 목록</h3>
          <p>주먹으로 커서를 멈추고 검지만 편 자세를 유지해 클릭 목록을 엽니다. 목록이 뜨면 검지를 편 채 손 전체를 원하는 방향으로 조금 옮기면 바로 선택됩니다.</p>
          <dl className="handbook-directions">
            <div><dt>↑ 위</dt><dd>일반 클릭</dd></div>
            <div><dt>→ 오른쪽</dt><dd>더블클릭</dd></div>
            <div><dt>← 왼쪽</dt><dd>우클릭</dd></div>
            <div><dt>↓ 아래</dt><dd>취소</dd></div>
          </dl>
          <p>설정의 조작 편집에서 클릭 방향을 변경하거나, 별도의 여는 자세와 기능을 가진 내 목록을 만들 수 있습니다.</p>
          <h3>양손으로 확대·축소, 창 메뉴 열기</h3>
          <p>두 손의 간격을 벌리면 확대, 모으면 축소를 요청합니다. 창 메뉴는 양손바닥을 양옆으로 같은 높이에 나란히 두고 약 0.8초 유지해 엽니다. 열린 뒤 조작 손을 위나 아래로 조금 옮겨 원하는 항목을 유지하세요.</p>
          <p>Windows 창 조작은 <kbd>Win + D</kbd> 토글을 사용합니다. 다른 방법으로 창 상태를 바꾼 경우 복귀 결과는 Windows의 현재 상태에 따라 달라집니다.</p>
        </>}
        {topic === 'skills' && <>
          <h3>만들기</h3>
          <ol>
            <li>스킬 탭에서 이름과 발동할 제스처를 고릅니다.</li>
            <li>영상이나 음향을 추가합니다. 파일을 선택하거나 끌어다 놓을 수 있습니다.</li>
            <li>영상 구간과 표시 크기를 정하고 저장합니다. 목록의 미리보기에서 효과를 확인합니다.</li>
          </ol>
          <h3>발동하기</h3>
          <p>제어 상태에서 합장을 유지해 스킬 목록을 열고, 손을 뗀 뒤 등록한 자세를 유지합니다. 발동 유지 시간 기본값은 0.65초입니다. 목록을 여는 자세는 설정 → 조작 편집 → 스킬 목록에서, 발동 자세는 각 스킬의 편집 화면에서 바꿀 수 있습니다.</p>
          <p>효과 영상은 커서가 있는 모니터에 표시됩니다. 재생 중 <kbd>Esc</kbd>를 누르면 영상과 음향이 함께 멈춥니다. 원본 크기는 화면보다 큰 경우에 줄어들며, 전체 화면 채우기는 화면 비율에 따라 가장자리가 잘릴 수 있습니다.</p>
        </>}
        {topic === 'account' && <>
          <h3>게스트</h3>
          <p>서버 연결 없이 제어를 시작할 수 있습니다. 제스처 설정과 로컬 스킬 파일은 현재 PC에 저장됩니다.</p>
          <h3>로그인</h3>
          <p>앱이 계정 서버에 연결되면 계정에 저장된 설정과 스킬을 불러옵니다. 왼쪽 아래 프로필에서 닉네임과 사진을 편집합니다.</p>
          <p>게스트 설정을 계정에서도 쓰려면 게스트에서 설정을 내보내고, 로그인한 뒤 가져오기를 사용하세요.</p>
        </>}
        {topic === 'help' && <>
          <h3>제어를 멈추려면</h3>
          <p>기본 해제 자세는 양손 주먹을 3초 유지하는 동작입니다. 즉시 멈추려면 제어 중지 버튼이나 <kbd>Ctrl + Alt + F12</kbd>를 사용하세요.</p>
          <p>시작·해제·스킬 발동 시간은 설정 → 반응·손 설정 → 제스처 유지 시간에서 바꿀 수 있습니다.</p>
          <h3>손 인식이 끊기면</h3>
          <p>손 전체가 보이도록 거리와 조명을 조절합니다. 반대 손으로 표시되면 반응·손 설정의 좌우 손 판정 반전을 확인하세요. 드래그 중 추적을 놓치면 버튼을 놓고, 조작 손으로 이동 자세를 보여주면 제어를 이어갈 수 있습니다.</p>
          <h3>클릭했는데 화면이 그대로라면</h3>
          <p>‘Windows에 클릭 전송됨’이 표시됐는지 확인하고, 커서가 실제 대상 위에 있는지도 확인하세요. 작업표시줄에 여러 창의 미리보기가 뜨면 열려는 미리보기 위에서 일반 클릭을 선택합니다.</p>
        </>}
      </article>
    </section>
  );
}
