import { WebButton } from './ui/WebUI';
import {useEffect, useRef, useState} from 'react';
import {Play} from 'lucide-react';
import {videoClipFor, type VideoClip} from './skillStorage';

/** 영상 파일은 그대로 두고 재생할 시작·종료 지점만 지정합니다. */
export function VideoClipEditor({file, value, onChange, onReady}: {
  file: File;
  value?: VideoClip;
  onChange: (clip: VideoClip) => void;
  onReady: (ready: boolean, duration?: number, size?: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const clip = videoClipFor(value, duration);
  const minimum = Math.min(.1, duration);

  useEffect(() => {
    const element = video.current!;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => {
      window.clearTimeout(timer.current);
      element.pause();
      element.removeAttribute('src');
      element.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);

  /** 이동한 핸들의 시간을 고정하고 다른 핸들이 앞지르지 않도록 제한합니다. */
  function change(edge: keyof VideoClip, time: number) {
    const next = edge === 'start'
      ? {...clip, start: Math.max(0, Math.min(time, clip.end - minimum))}
      : {...clip, end: Math.min(duration, Math.max(time, clip.start + minimum))};
    const element = video.current!;
    element.pause();
    window.clearTimeout(timer.current);
    element.currentTime = Math.min(next[edge], Math.max(0, duration - .01));
    onChange(next);
  }

  /** 네이티브 영상 시계에 맞춰 끝점에서 미리보기를 정지합니다. */
  function stopAtEnd() {
    window.clearTimeout(timer.current);
    const element = video.current!;
    if (element.paused) return;
    const remaining = clip.end - element.currentTime;
    if (remaining <= .025) {
      element.pause();
      element.currentTime = clip.end;
    } else {
      timer.current = window.setTimeout(stopAtEnd, Math.max(30, remaining * 1000));
    }
  }

  return <fieldset className="video-clip">
    <legend>영상 재생 구간</legend>
    <video ref={video} preload="metadata" playsInline muted aria-label="편집할 영상 미리보기"
      onLoadedMetadata={event => {
        const element = event.currentTarget;
        if (!Number.isFinite(element.duration) || element.duration <= 0) {
          setError('영상 길이를 읽을 수 없어요. 다른 파일을 선택해주세요.');
          return;
        }
        setDuration(element.duration);
        const initial = videoClipFor(value, element.duration);
        element.currentTime = initial.start;
        onChange(initial);
        onReady(true, element.duration, `${element.videoWidth} × ${element.videoHeight}`);
      }}
      onPlaying={stopAtEnd}
      onTimeUpdate={stopAtEnd}
      onError={() => {
        onReady(false);
        setError('이 브라우저에서 영상을 열 수 없어요. 다른 MP4 또는 WebM 파일을 선택해주세요.');
      }}/>
    {error ? <p role="alert">{error}</p> : duration > 0 ? <>
      <p className="video-clip-times">{clip.start.toFixed(2)}초 → {clip.end.toFixed(2)}초
        <span>{(clip.end - clip.start).toFixed(2)}초 재생 · 전체 {duration.toFixed(2)}초</span>
      </p>
      <label>시작점 (초)<input type="range" min={0} max={duration} step="any" value={clip.start}
        onChange={event => change('start', event.currentTarget.valueAsNumber)}/></label>
      <label>끝점 (초)<input type="range" min={0} max={duration} step="any" value={clip.end}
        onChange={event => change('end', event.currentTarget.valueAsNumber)}/></label>
      <div className="skill-actions">
        <WebButton type="button" className="button secondary" onClick={() => {
          const element = video.current!;
          element.currentTime = clip.start;
          void element.play().catch(() => setError('미리보기를 재생할 수 없어요.'));
        }}><Play size={14}/> 구간 미리보기</WebButton>
        <WebButton type="button" className="text-button" onClick={() => {
          const element = video.current!;
          element.pause();
          window.clearTimeout(timer.current);
          element.currentTime = 0;
          onChange(videoClipFor(undefined, duration));
        }}>처음 5초로</WebButton>
      </div>
    </> : <p role="status">영상 길이를 읽는 중이에요.</p>}
  </fieldset>;
}
