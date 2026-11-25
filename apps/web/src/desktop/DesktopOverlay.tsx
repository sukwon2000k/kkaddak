import { useEffect, useRef, useState } from 'react';
import { DirectionalMenu } from '../DirectionalMenu';
import { SkillPlayer, type SkillPlayerHandle } from '../SkillPlayer';
import type { DesktopFeedback } from '../desktopBridge';
import './overlay.css';

type Frame = DesktopFeedback & {
  x: number;
  y: number;
  clickResult?: 'sent' | 'rejected' | null;
};

/** 작업 영역 바깥의 커서 위치도 게이지는 안쪽으로 옮겨 온전히 보여줍니다. */
function visibleAnchor(x: number, y: number, margin: number) {
  return {
    left: Math.max(margin, Math.min(x, innerWidth - margin)),
    top: Math.max(margin, Math.min(y, innerHeight - margin)),
  };
}

/** 별도 Windows 창에서 현재 모드, 커서 메뉴와 로컬 효과를 표시합니다. */
export function DesktopOverlay() {
  const [state, setState] = useState<Frame | null>(null);
  const [playing, setPlaying] = useState(false);
  const player = useRef<SkillPlayerHandle>(null);

  useEffect(() => {
    const bridge = window.kkaddakOverlay;
    if (!bridge) return;
    let generation = 0;
    const stop = () => {
      generation++;
      player.current?.stop();
      setPlaying(false);
    };
    const drawOff = bridge.onDraw(setState);
    const stopOff = bridge.onStop(stop);
    const playOff = bridge.onPlay(async media => {
      const request = ++generation;
      async function getFile(url: string | null, name: string) {
        if (!url) return null;
        const response = await fetch(url);
        if (!response.ok) throw Error('효과 파일 읽기 실패');
        const blob = await response.blob();
        return new File([blob], name, { type: blob.type });
      }
      try {
        const [video, audio] = await Promise.all([
          getFile(media.video, 'skill-video'),
          getFile(media.audio, 'skill-audio'),
        ]);
        if (request !== generation) return;
        const started = player.current?.play({
          id: media.id,
          name: '스킬 효과',
          gesture: 'palm',
          video,
          audio,
          displayMode: media.displayMode,
          volume: media.volume,
          videoClip: { start: media.start, end: media.end },
        }, status => {
          if (request !== generation) return;
          setPlaying(false);
          bridge.complete(media.id, status === '스킬 효과 재생 완료' ? 'complete' : 'error');
        });
        if (!started) throw Error('효과 재생 실패');
        setPlaying(true);
      } catch {
        if (request === generation) bridge.complete(media.id, 'error');
      }
    });
    bridge.ready();
    return () => {
      drawOff();
      stopOff();
      playOff();
      stop();
    };
  }, []);

  const anchor = state ? visibleAnchor(state.x, state.y, 112) : {};
  const gaugeAnchor = state ? visibleAnchor(state.x, state.y, 28) : {};
  return (
    <div className="windows-overlay">
      <SkillPlayer playerRef={player} />
      {state && !playing && (
        <>
          <div className={`overlay-badge ${state.lost ? 'tracking-lost' : ''}`}>
            <i />
            <div>
              <strong>{state.active ? state.lost ? '제어 중 · 손 찾는 중' : '조작 중' : '제어 대기'}</strong>
              <small>{state.mode === '커서 정지' ? '커서 정지 · 클릭 목록 자세를 유지하세요' : state.mode}</small>
              {state.clickResult && (
                <small className="overlay-click-result" data-result={state.clickResult} role="status">
                  {state.clickResult === 'sent' ? 'Windows에 클릭 전송됨' : 'Windows 클릭 전송 실패'}
                </small>
              )}
            </div>
          </div>
          {state.kind === 'opening' && (
            <div className="overlay-gauge" style={gaugeAnchor}>
              <svg viewBox="0 0 48 48" aria-label="클릭 목록 열기 진행">
                <circle cx="24" cy="24" r="20" className="gauge-track" />
                <circle cx="24" cy="24" r="20" pathLength="1"
                  strokeDasharray={`${state.progress} 1`} className="gauge-progress" />
              </svg>
            </div>
          )}
          {state.kind === 'menu' && (
            <DirectionalMenu label={state.title} names={state.labels} highlighted={state.selected} style={anchor}>
              <span className="menu-stick-label">{state.title}</span>
              {state.progress > 0 && <progress className="overlay-selection-progress" max={1} value={state.progress} />}
            </DirectionalMenu>
          )}
          {(state.kind === 'skills' || state.kind === 'windows') && (
            <div className="overlay-options" style={anchor}>
              <strong>{state.title}</strong>
              {state.labels.map((label, index) => (
                <span key={index} className={index === state.selected ? 'chosen' : ''}>{label}</span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
