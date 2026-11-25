import { Sparkles, X } from 'lucide-react';
import type { Point } from '../../../packages/core/src/controller';
import type { SkillGesture } from '../../../packages/core/src/skillMenu';
import { SKILL_POSE_NAMES, type Skill } from './skillStorage';

/** 클릭 종류 메뉴처럼 커서 근처에 표시합니다. 각 안내는 등록한 자세로 발동합니다. */
export function SkillSelectionMenu({ phase, prayerOpener, skills, pointer, pose, close }: {
  phase: 'release' | 'select';
  prayerOpener: boolean;
  skills: Skill[];
  pointer: Point;
  pose: SkillGesture | null;
  close: () => void;
}) {
  return <section className="skill-wheel" aria-label="스킬 선택" style={{
    left: `clamp(114px, ${pointer.x * 100}%, calc(100% - 114px))`,
    top: `clamp(94px, ${pointer.y * 100}%, calc(100% - 94px))`,
  }}>
    <div className="skill-wheel-center">
      <Sparkles size={17} aria-hidden="true"/>
      <b>스킬 선택</b>
      <small role="status">{phase === 'release' ? (prayerOpener ? '양손을 떼어주세요' : '여는 자세를 풀어주세요') : '등록 자세 유지'}</small>
      <button type="button" aria-label="스킬 메뉴 닫기" onClick={close}><X size={14}/></button>
    </div>
    <ul>{skills.map((skill, index) => {
      const angle = (index / skills.length - .25) * Math.PI * 2;
      const selected = phase === 'select' && pose === skill.gesture;
      // 일곱 항목에서는 위에 하나, 양쪽에 세 개씩 배치해 글자가 겹치지 않게 합니다.
      const position = skills.length===7&&index>0
        ? {left:index<4?194:34,top:94+((index-1)%3-1)*53}
        : {left:114+82*Math.cos(angle),top:94+68*Math.sin(angle)};
      return <li key={skill.id} className={selected ? 'chosen' : undefined}
        style={position}
        title={`${skill.name} · ${SKILL_POSE_NAMES[skill.gesture]}`}>
        <b>{skill.name}</b><span>{SKILL_POSE_NAMES[skill.gesture]}</span>
      </li>;
    })}</ul>
  </section>;
}
