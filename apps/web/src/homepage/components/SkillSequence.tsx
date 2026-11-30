import { useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { usePreviewPlayback } from './usePreviewPlayback';

const chapters = [
  { file: 'desktop-skill-build', title: '스킬 만들기', description: 'SF 홀로그램을 골라 주먹에 연결하고 내 스킬에 저장하는 화면 녹화' },
  { file: 'skill-perform', title: '손짓으로 실행', description: '합장으로 목록을 열고 주먹을 쥐어 SF 홀로그램을 재생하는 시연' },
] as const;

/** 홈에 보이면 가이드북 4번부터 재생하고, 저장이 끝나면 같은 스킬의 발동 장면으로 이어갑니다. */
export function SkillSequence() {
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const chapter = chapters[index];
  const { video, active, setPlaying } = usePreviewPlayback(chapter.file);
  const url = import.meta.env.BASE_URL + 'tour/' + chapter.file;

  function jump(next: number) {
    // 같은 장을 다시 눌러도 처음부터 볼 수 있게 합니다.
    if (next === index && video.current) video.current.currentTime = 0;
    setIndex(next);
    setFinished(false);
    setPlaying(true);
  }

  function advance() {
    if (index === 0) setIndex(1);
    else {
      setFinished(true);
      setPlaying(false);
    }
  }

  return <div className="skill-sequence">
    <video key={chapter.file} ref={video} src={url+'.webm'} poster={url+'.webp'}
      muted playsInline preload="none" aria-label={chapter.description} onEnded={advance}/>
    <div className="sequence-controls">
      <div role="group" aria-label="스킬 시연 장면">
        {chapters.map((item, i) => <button type="button" key={item.file}
          aria-pressed={index === i} onClick={() => jump(i)}>{item.title}</button>)}
      </div>
      <button type="button" className="sequence-play"
        aria-label={finished ? '처음부터 다시 보기' : active ? '스킬 시연 일시정지' : '스킬 시연 재생'}
        onClick={() => finished ? jump(0) : setPlaying(!active)}>
        {finished ? <RotateCcw size={17}/> : active ? <Pause size={17}/> : <Play size={17}/>}
      </button>
    </div>
  </div>;
}
