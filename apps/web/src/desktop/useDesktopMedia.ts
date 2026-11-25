import { useEffect, useRef } from 'react';
import { skillVolume, videoClipFor, type Skill } from '../skillStorage';

type Play = {
  id: string;
  urls: string[];
  onFinish: (message: string) => void;
};

/** 원본 파일의 임시 주소만 전달하고, 재생이 끝나면 참조를 해제합니다. */
export function useDesktopMedia(bridge: Window['kkaddakDesktop']) {
  const current = useRef<Play | null>(null);

  function clear(id?: string) {
    const playing = current.current;
    if (!playing || (id && id !== playing.id)) return null;
    current.current = null;
    playing.urls.forEach(url => URL.revokeObjectURL(url));
    return playing;
  }

  useEffect(() => {
    const unsubscribe = bridge?.onMediaDone((id, result) => {
      clear(id)?.onFinish(result === 'complete'
        ? '스킬 효과 재생 완료'
        : result === 'cancelled' ? '스킬 효과를 멈췄어요.' : '모니터에서 효과를 재생할 수 없어요.');
    });
    return () => {
      unsubscribe?.();
      if (clear()) bridge?.stopMedia();
    };
  }, [bridge]);

  function play(skill: Skill, onFinish: Play['onFinish']) {
    if (!bridge || current.current || (!skill.video && !skill.audio)) return false;
    const id = crypto.randomUUID();
    const video = skill.video ? URL.createObjectURL(skill.video) : null;
    const audio = skill.audio ? URL.createObjectURL(skill.audio) : null;
    const clip = videoClipFor(skill.videoClip);
    current.current = { id, urls: [video, audio].filter((url): url is string => Boolean(url)), onFinish };
    void bridge.playMedia({
      id, video, audio, start: clip.start, end: clip.end,
      displayMode: skill.displayMode, volume: skillVolume(skill.volume),
    }).then(sent => {
      if (!sent) clear(id)?.onFinish('모니터에서 효과를 시작할 수 없어요.');
    }).catch(() => clear(id)?.onFinish('모니터에서 효과를 시작할 수 없어요.'));
    return true;
  }

  function stop() {
    if (clear()) bridge?.stopMedia();
  }

  /** 창에 포커스가 있을 때도 기존 취소 응답으로 조작 복귀를 처리합니다. */
  function cancel() {
    if (!bridge || !current.current) return false;
    bridge.stopMedia();
    return true;
  }

  return { play, stop, cancel };
}
