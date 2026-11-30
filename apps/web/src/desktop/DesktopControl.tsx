import { useEffect, useState } from 'react';
import { Camera, Check, ChevronRight, Monitor, Play, Square, VideoOff } from 'lucide-react';
import { controlGestureName, controlPoses, type Settings } from '../../../../packages/core/src/controller';
import { BASIC_GESTURE_CARDS } from '../BasicGestureSettings';
import { HandLandmarks } from './DesktopLoginArt';
import { asset } from '../SitePages';
import { useMacPermissions } from './useMacPermissions';
import type { useVision } from '../useVision';

type Props = {
  vision: ReturnType<typeof useVision>;
  settings: Settings;
  handVisible: boolean;
  onSettings: () => void;
  side: 'Left' | 'Right';
  onSide: (side: 'Left' | 'Right') => void;
  running: boolean;
  listening: boolean;
  lost: boolean;
  starting: boolean;
  progress: number;
  mode: string;
  startPose: string;
  startHold: string;
  notice: string;
  onAction: (deviceId?: string) => void;
  hideOnStart: boolean;
  onHideChange: (checked: boolean) => void;
};

const shortcuts = [
  ['move', '커서 이동'],
  ['stop', '커서 정지'],
  ['prepare', '클릭 목록 열기'],
  ['drag', '드래그'],
  ['scroll', '방향 스크롤'],
] as const;

/** 카메라와 단계별 안내를 표시하고 실제 제어 명령은 기존 컨트롤러에 맡깁니다. */
export function DesktopControl({
  vision, settings, handVisible, onSettings, side, onSide, running, listening, lost, starting,
  progress, mode, startPose, startHold, notice, onAction, hideOnStart, onHideChange,
}: Props) {
  const [showLandmarks, setShowLandmarks] = useState(
    () => localStorage.getItem('kkaddak.desktop.landmarks') !== 'false',
  );
  const [mirrored, setMirrored] = useState(
    () => localStorage.getItem('kkaddak.desktop.preview-mirror') !== 'false',
  );
  const [deviceId, setDeviceId] = useState('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const devices = navigator.mediaDevices;
    if (!devices?.enumerateDevices) return;
    let active = true;
    // 권한 승인 후 장치 이름이 공개되므로 연결 상태가 바뀌면 목록을 다시 읽습니다.
    const refresh = () => void devices.enumerateDevices().then(items => {
      if (!active) return;
      const inputs = items.filter(item => item.kind === 'videoinput' && item.deviceId);
      setCameras(inputs);
      setDeviceId(previous => inputs.some(item => item.deviceId === previous) ? previous : '');
    }).catch(() => {});
    refresh();
    devices.addEventListener?.('devicechange', refresh);
    return () => {
      active = false;
      devices.removeEventListener?.('devicechange', refresh);
    };
  }, [vision.status]);
  const live = vision.status === 'ready';
  const connecting = vision.status === 'loading';
  const canStop = running || listening || starting;
  const { permissions, openSettings, opening, help } = useMacPermissions(vision.status);
  // 카메라 체험은 손쉬운 사용 승인 전에도 가능하고, 동작 중에는 항상 중지 버튼을 우선한다.
  const camera = !canStop && !live ? permissions?.camera : undefined;
  const needControl = !canStop && live && permissions?.accessibility === false;
  const settingsPanel = camera === 'denied' ? 'camera' : needControl ? 'accessibility' : null;
  const permissionLabel = camera === 'denied' ? '카메라 허용하러 가기'
    : camera === 'restricted' ? '카메라 사용이 제한됨'
    : needControl ? '손쉬운 사용 허용하러 가기'
    : camera === 'not-determined' ? '카메라 허용하고 연결' : '';
  const permissionHint = camera === 'denied' ? '카메라 목록에서 까딱을 켜 주세요. 변경이 반영되지 않으면 까딱을 완전히 종료한 뒤 다시 열어 주세요.'
    : camera === 'restricted' ? '이 Mac의 사용 제한이 카메라 접근을 막고 있어요. 기기 관리자에게 문의해 주세요.'
    : needControl ? '실제 커서를 움직이려면 손쉬운 사용 목록에서 까딱을 켜 주세요.'
    : '';
  const step = !live ? 0 : running && !lost ? 3 : !handVisible ? 1 : 2;
  const stages = [
    ['카메라 연결', '카메라 영상을 확인해요.'],
    ['손 보여주기', '선택한 손의 손목과 손끝을 모두 보여줘요.'],
    ['제어 시작', `‘${startPose}’ 자세를 ${startHold} 유지해요.`],
  ];
  const poses = controlPoses(settings);

  return (
    <section className="desktop-control" aria-labelledby="desktop-control-title">
      <header className="desktop-work-heading">
        <h1 id="desktop-control-title">{window.kkaddakDesktop?.platform === 'darwin' ? 'macOS' : 'Windows'} 제어</h1>
        <p>카메라에 손을 보여주고 화면의 커서·클릭·드래그를 손짓으로 조작하세요.</p>
      </header>
      <div className="desktop-control-body">
        <div className="desktop-camera-column">
          <div className={`desktop-camera-display${live ? ' is-live' : ''}${mirrored ? ' is-mirrored' : ''}`}>
            <video ref={vision.video} autoPlay muted playsInline aria-label="카메라 영상" />
            <canvas ref={vision.canvas} hidden={!showLandmarks} aria-hidden="true" />
            {!live && <div className="desktop-camera-example">
              <div className="desktop-hand-sample" aria-hidden="true"><HandLandmarks /></div>
              <strong>{connecting ? '카메라 연결 중' : '카메라를 연결해 주세요'}</strong>
              <p>{connecting ? '카메라가 준비되면 손이 보이는지 확인하세요.' : '시작할 카메라를 선택하고 연결하세요.'}</p>
            </div>}
          </div>
          <div className="desktop-camera-tools">
            {live ? (
              <button type="button" className="desktop-camera-link" onClick={vision.disconnect}>
                <Check size={15} /> 카메라 끄기
              </button>
            ) : <span className="desktop-camera-link"><VideoOff size={15} /> 카메라 꺼짐</span>}
            <div className="desktop-camera-toggles">
              <label className="desktop-switch" title="카메라 미리보기만 뒤집습니다">
                미리보기 반전
                <input type="checkbox" checked={mirrored} onChange={event => {
                  setMirrored(event.target.checked);
                  localStorage.setItem('kkaddak.desktop.preview-mirror', String(event.target.checked));
                }} />
              </label>
              <label className="desktop-switch">
                관절선 표시
                <input type="checkbox" checked={showLandmarks} onChange={event => {
                  setShowLandmarks(event.target.checked);
                  localStorage.setItem('kkaddak.desktop.landmarks', String(event.target.checked));
                }} />
              </label>
            </div>
          </div>
        </div>
        <div className="desktop-control-side">
          <section className="desktop-control-copy" aria-label="제어 시작">
            <h2 className="desktop-session-title">{running ? '제어 상태' : '제어 준비'}</h2>
            <div className="desktop-hand-row">
              <b id="desktop-hand-label">조작할 손</b>
              <div className="desktop-choices" role="group" aria-labelledby="desktop-hand-label">
                <button type="button" aria-pressed={side === 'Left'} onClick={() => onSide('Left')}>왼손</button>
                <button type="button" aria-pressed={side === 'Right'} onClick={() => onSide('Right')}>오른손</button>
              </div>
            </div>
            <label className="desktop-device-select">
              카메라
              <select value={deviceId} disabled={canStop || connecting} onChange={event => {
                const selected = event.target.value;
                setDeviceId(selected);
                if (live) void vision.connect(selected || undefined);
              }}>
                <option value="">시스템 기본 카메라</option>
                {cameras.map((camera, index) => <option key={camera.deviceId} value={camera.deviceId}>
                  {camera.label || `카메라 ${index + 1}`}
                </option>)}
              </select>
            </label>
            <ol className="desktop-setup-steps">
              {stages.map(([label, description], index) => (
                <li key={label} aria-current={step === index ? 'step' : undefined} data-complete={index < step}>
                  <span>{index < step ? <Check size={13} /> : index + 1}</span>
                  <div><b>{label}</b><small>{description}</small></div>
                </li>
              ))}
            </ol>
            {canStop && <div className="desktop-live-feedback" role="status">
              <b>{running ? lost ? '손을 찾는 중' : '조작 중' : '시작 자세 대기'}</b>
              <small>{mode}</small>
              {progress > 0 && <progress aria-label="제스처 유지 진행" max={1} value={progress} />}
            </div>}
            <button type="button" className={`desktop-primary${canStop ? ' stopping' : ''}`}
              disabled={!canStop && (connecting || opening || camera === 'restricted')}
              onClick={() => settingsPanel ? void openSettings(settingsPanel) : onAction(deviceId || undefined)}>
              {canStop ? <Square /> : live ? <Play /> : <Camera />}
              {canStop ? '제어 중지' : connecting ? '카메라 연결 중…' : permissionLabel || (live ? '제어 시작' : '카메라 연결')}
            </button>
            {permissionHint && <p className="desktop-camera-error" role="status">{help || permissionHint}</p>}
            {vision.error && !permissionHint && <p className="desktop-camera-error" role="alert">{vision.error}</p>}
            {!canStop && notice.includes('입력을 시작하지 못했어요.') && <p role="alert">{notice}</p>}
            <label className="desktop-switch desktop-hide-switch">
              <Monitor size={16} /> 시작하면 창 숨기기
              <input type="checkbox" checked={hideOnStart} onChange={event => onHideChange(event.target.checked)} />
            </label>
          </section>
        </div>
          <section className="desktop-control-summary" aria-label="현재 조작 제스처">
            <header><h2>현재 손동작</h2><button type="button" className="text-button" onClick={onSettings}>변경 <ChevronRight size={14} /></button></header>
            <ul>
              {shortcuts.map(([key, label]) => {
                const image = BASIC_GESTURE_CARDS.find(card => card.id === poses[key])?.image;
                return <li key={key}>
                  {image && <img src={asset(`gestures/${image}`)} alt="" />}
                  <div><b>{label}</b><span>{controlGestureName(poses[key])}</span></div>
                </li>;
              })}
            </ul>
            <p>정지 후 클릭 목록을 열고 원하는 방향으로 옮기면 바로 실행돼요.</p>
          </section>
      </div>
    </section>
  );
}
