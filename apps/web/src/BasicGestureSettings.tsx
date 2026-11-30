import { WebButton } from './ui/WebUI';
import {useEffect, useId, useRef, useState} from 'react';
import {holdLabel, holdTime} from '../../../packages/core/src/gestureTiming';
import {X} from 'lucide-react';
import {GesturePicker, SPARE_GESTURE_CARDS} from './GesturePicker';
import {
  BINDING_NAMES, CONTROL_BINDINGS, CONTROL_GESTURES, DEFAULTS, controlGestureName, controlPoses, isPairedControl,
  type ControlGesture, type Settings,
} from '../../../packages/core/src/controller';

const names = {...BINDING_NAMES, start: '제어 시작', release: '제어 해제 · 양손', scroll: '방향 스크롤'};
type BasicControl = keyof typeof names;
const activeControls = [...CONTROL_BINDINGS, 'scroll'] as const;
export const BASIC_CONTROLS: Partial<Record<string, BasicControl>> = {
  pointer: 'move', stop: 'stop', 'click-menu': 'prepare', drag: 'drag',
  'start-control': 'start', 'stop-control': 'release', scroll: 'scroll',
};

// 사용 가이드에서 쓰는 손 그림을 기본 조작의 선택 카드에도 표시합니다.
const poseArt = {
  palm: {image:'palm.png', guide:'손바닥이 카메라를 향하도록 손을 펴세요.'},
  fist: {image:'fist.png', guide:'손가락을 안으로 접어 주먹을 쥐세요.'},
  point: {image:'point.png', guide:'다른 손가락은 접고 검지만 펴세요.'},
  pinch: {image:'pinch.png', guide:'엄지와 검지의 끝을 서로 붙이세요.'},
  scroll: {image:'scroll-flat.png', guide:'검지와 중지를 붙여 펴고 원하는 스크롤 방향으로 손끝을 향하게 하세요.'},
};

export const BASIC_GESTURE_CARDS = [
  ...Object.entries(poseArt).map(([id, art]) => ({id: id as keyof typeof poseArt, name:controlGestureName(id as keyof typeof poseArt), ...art})),
  ...SPARE_GESTURE_CARDS,
];
const sustained = (id: (typeof BASIC_GESTURE_CARDS)[number]['id']): id is ControlGesture => CONTROL_GESTURES.some(gesture=>gesture===id);

/** 한 기능의 연결을 바꿉니다. 겹친 활성 자세는 양쪽에서 쓸 수 있을 때만 교환합니다. */
export function BasicGestureSettings({control, settings, save, close}: {
  control: BasicControl;
  settings: Settings;
  save: (next: Settings) => string | null;
  close: () => void;
}) {
  const current = controlPoses(settings);
  const [pose, setPose] = useState(current[control]);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const defaultPose = controlPoses(DEFAULTS)[control];
  const swap = control === 'start' || control === 'release' ? undefined
    : activeControls.find(key => key !== control && current[key] === pose);

  const uses = Object.fromEntries(BASIC_GESTURE_CARDS.map(card => [card.id,
    Object.keys(names).filter(key => key !== control && current[key as BasicControl] === card.id)
      .map(key => names[key as BasicControl]).join(' · '),
  ]));

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    return () => {
      element.close();
      opener?.focus({preventScroll: true});
    };
  }, []);

  return <dialog ref={dialog} className="basic-binding-dialog" aria-labelledby={titleId}
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      close();
    }}>
    <form onSubmit={event => {
      event.preventDefault();
      const next = {...current, ...(swap ? {[swap]: current[control]} : {}), [control]: pose};
      const {start, release, scroll, ...bindings} = next;
      const reason = save({...settings, bindings, startPose: start, releasePose: release, scrollPose: scroll});
      if (reason) setError(reason);
      else close();
    }}>
      <div className="basic-binding-heading">
        <div><small>손동작 연결</small><h3 id={titleId}>{names[control]}</h3></div>
        <WebButton type="button" className="icon-button" onClick={close} aria-label="닫기"><X size={18}/></WebButton>
      </div>
      <div className="basic-binding-content">
        <p>현재 연결 · {controlGestureName(current[control])} <span className="basic-binding-default">기본값 · {controlGestureName(defaultPose)}</span></p>
        <GesturePicker label="새 제스처" value={pose} options={BASIC_GESTURE_CARDS} desktopGrid uses={uses}
          occupied={{
            C04:{label:'순간 동작', status:'기본 조작에 사용 불가', content:<p>기본 조작에는 일정 시간 유지할 수 있는 자세가 필요해요.</p>},
            F12:{label:'순간 동작', status:'기본 조작에 사용 불가', content:<p>기본 조작에는 일정 시간 유지할 수 있는 자세가 필요해요.</p>},
          }}
          onChange={next => {if(sustained(next)){setPose(next);setError('');}}}/>
        {swap && <p role="status">저장하면 ‘{names[swap]}’는 ‘{controlGestureName(current[control])}’로 바뀌어요.</p>}
        {control === 'release' && <p>{isPairedControl(pose) ? '선택한 양손 자세를' : '양손으로 같은 자세를'} {holdLabel(holdTime(settings, 'releaseHold'))} 유지하면 제어가 꺼져요.</p>}
        {control === 'scroll' && pose!=='scroll' && pose!=='point' && pose!=='victory' &&
          <p>이 자세를 유지하면서 제어 손의 손바닥을 위나 아래로 기울여요.</p>}
        {error && <p className="error-box" role="alert">{error}</p>}
      </div>
      <div className="control-actions">
        <WebButton type="submit" className="button primary">변경 저장</WebButton>
        <WebButton type="button" className="button secondary" onClick={()=>{setPose(defaultPose);setError('');}}>기본값 선택</WebButton>
        <WebButton type="button" className="button secondary" onClick={close}>취소</WebButton>
      </div>
    </form>
  </dialog>;
}
