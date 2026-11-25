import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import {skillVolume, videoClipFor, type Skill} from './skillStorage';

type Playback = { urls: string[]; tracks: HTMLMediaElement[]; timer?: number; video: HTMLVideoElement | null; end: number; onFinish: (status: string) => void };
export type SkillPlayerHandle = {
  play: (skill: Skill, onFinish: Playback['onFinish']) => boolean;
  stop: () => void;
};

const AUDIO_ONLY_MS = 5000;

/** 미리보기·손 인식·합장 메뉴가 같은 영상과 음향 재생기를 사용합니다. */
export function SkillPlayer({ playerRef }: { playerRef: Ref<SkillPlayerHandle> }) {
  const [playing, setPlaying] = useState<Skill | null>(null);
  const [frameVisible, setFrameVisible] = useState(false);
  const playback = useRef<Playback | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const sound = useRef<{ context: AudioContext; gain: GainNode } | null>(null);

  /** HTML 미디어 음량은 100%까지입니다. 그 이상은 재사용 가능한 Web Audio 증폭기로 처리합니다. */
  const setVolume = useCallback((tracks: HTMLMediaElement[], percent: number) => {
    const level = skillVolume(percent) / 100;
    if (!sound.current && level > 1 && video.current && audio.current && typeof AudioContext !== 'undefined') {
      const context = new AudioContext();
      const gain = context.createGain();
      for (const element of [video.current, audio.current]) {
        context.createMediaElementSource(element).connect(gain);
      }
      gain.connect(context.destination);
      sound.current = { context, gain };
    }
    const graph = sound.current;
    for (const track of tracks) track.volume = graph ? 1 : Math.min(1, level);
    if (!graph) return;
    graph.gain.gain.value = level;
    if (graph.context.state === 'suspended') void graph.context.resume().catch(() => {});
  }, []);

  /** 재생을 정리하고 기존 파일의 임시 URL과 타이머를 해제합니다. */
  const release = useCallback(() => {
    const current = playback.current;
    playback.current = null;
    if (!current) return null;
    window.clearTimeout(current.timer);
    for (const track of current.tracks) {
      track.pause();
      track.removeAttribute('src');
      track.load();
    }
    current.urls.forEach(url => URL.revokeObjectURL(url));
    return current;
  }, []);

  const finish = useCallback((status: string) => {
    const current = release();
    if (!current) return;
    setPlaying(null);
    setFrameVisible(false);
    current.onFinish(status);
  }, [release]);

  /** 한 효과만 재생합니다. 별도 음향이 있으면 영상 내장음은 끕니다. */
  const play = useCallback((skill: Skill, onFinish: Playback['onFinish']) => {
    if (playback.current) return false;
    const clip = videoClipFor(skill.videoClip);
    const current: Playback = { urls: [], tracks: [], video: null, end: clip.end, onFinish };
    if (skill.video && video.current) {
      video.current.muted = Boolean(skill.audio);
      video.current.src = URL.createObjectURL(skill.video);
      current.video = video.current;
      video.current.currentTime = clip.start;
      current.tracks.push(video.current);
      current.urls.push(video.current.src);
    }
    if (skill.audio && audio.current) {
      audio.current.src = URL.createObjectURL(skill.audio);
      current.tracks.push(audio.current);
      current.urls.push(audio.current.src);
    }
    if (!current.tracks.length) return false;
    setVolume(current.tracks, skillVolume(skill.volume));
    playback.current = current;
    setPlaying(skill);
    if (!current.video) current.timer = window.setTimeout(() => finish('스킬 효과 재생 완료'), AUDIO_ONLY_MS);
    Promise.all(current.tracks.map(track => track.play())).catch(error => {
      if (playback.current !== current) return;
      finish(error?.name === 'NotAllowedError'
        ? '브라우저가 소리 재생을 막았어요. 스킬 탭에서 미리보기를 한 번 재생한 뒤 다시 해보세요.'
        : '효과 파일을 재생할 수 없어요. 다른 영상이나 음향 파일을 선택해주세요.');
    });
    return true;
  }, [finish, setVolume]);

  useEffect(() => {
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || !playback.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish('스킬 효과를 멈췄어요.');
    }
    window.addEventListener('keydown', cancelOnEscape, true);
    return () => window.removeEventListener('keydown', cancelOnEscape, true);
  }, [finish]);

  useImperativeHandle(playerRef, () => ({ play, stop: () => finish('스킬 효과를 멈췄어요.') }), [play, finish]);
  useEffect(() => () => {
    release();
    const graph = sound.current;
    sound.current = null;
    if (graph && graph.context.state !== 'closed') void graph.context.close().catch(() => {});
  }, [release]);

  /** 로딩이 느려도 실제 영상 시계를 기준으로 구간 끝에서 영상과 음향을 함께 멈춥니다. */
  function finishAtClipEnd() {
    const current = playback.current;
    const element = current?.video;
    if (!current || !element || element.paused || !Number.isFinite(element.duration)) return;
    const remaining = Math.min(current.end, element.duration) - element.currentTime;
    window.clearTimeout(current.timer);
    if (remaining <= .025) finish('스킬 효과 재생 완료');
    else current.timer = window.setTimeout(finishAtClipEnd, Math.max(30, remaining * 1000));
  }

  return <div className="skill-overlay" hidden={!playing} aria-label="재생 중인 스킬 효과" role="region">
    <video ref={video} hidden={!playing?.video} playsInline aria-label={playing?.name}
      className={`skill-effect-video ${playing?.displayMode ?? 'original'} ${frameVisible ? 'visible' : ''}`}
      onPlaying={() => { if (playback.current) setFrameVisible(true); finishAtClipEnd(); }}
      onTimeUpdate={finishAtClipEnd}
      onEnded={() => finish('스킬 효과 재생 완료')}/>
    <audio ref={audio} onEnded={() => { if (!playback.current?.video) finish('스킬 효과 재생 완료'); }}/>
  </div>;
}
