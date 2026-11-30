import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/** 보이는 장면만 재생합니다. 같은 페이지에 있는 다른 영상이나 열린 팝업과 재생 상태를 분리합니다. */
export function usePreviewPlayback(source: string) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [covered, setCovered] = useState(document.hidden);
  const [paused, setPaused] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const reduceMotion = useReducedMotion();
  const active = visible && !covered && !(paused ?? reduceMotion) && !blocked;

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // 직전 영상에서 자동 재생이 거부되어도 새 장면은 독립적으로 시도합니다.
    setBlocked(false);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting && entry.intersectionRatio >= .12);
    }, { threshold: [0, .12] });
    observer.observe(el);
    function checkDialog() {
      const modal = document.querySelector('dialog[open]');
      setCovered(document.hidden || Boolean(modal && !modal.contains(el)));
    }
    checkDialog();
    document.addEventListener('visibilitychange', checkDialog);
    document.addEventListener('kkaddak-tour', checkDialog);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', checkDialog);
      document.removeEventListener('kkaddak-tour', checkDialog);
    };
  }, [source]);

  useEffect(() => {
    const el = video.current;
    if (!el || !active) return;
    let cancelled = false;
    void el.play().catch(() => { if (!cancelled) setBlocked(true); });
    return () => { cancelled = true; el.pause(); };
  }, [source, active]);

  /** 사용자가 고른 재생 상태는 화면 밖으로 스크롤했다 돌아와도 유지합니다. */
  function setPlaying(play: boolean) {
    setBlocked(false);
    setPaused(!play);
  }
  return { video, active, setPlaying };
}
