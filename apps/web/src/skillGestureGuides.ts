import type { SkillPose } from './skillStorage';

// 스킬에서 이미 지원하던 자세만 카드로 표시하고 기존 제스처 ID를 그대로 저장합니다.
export const SKILL_CARD_GUIDES: Record<SkillPose, {image: string; guide: string}> = {
  victory: {image: 'spares/A08.webp', guide: '검지와 중지를 벌려 V 모양을 만드세요.'},
  hook: {image: 'spares/hook.webp', guide: '다른 손가락을 접고 검지만 반쯤 구부리세요.'},
  point: {image: 'point.png', guide: '검지만 곧게 펴세요.'},
  fist: {image: 'fist.png', guide: '손가락을 모두 접어 주먹을 쥐세요.'},
  palm: {image: 'palm.png', guide: '손가락을 펴고 손바닥을 보여주세요.'},
  pinch: {image: 'pinch.png', guide: '엄지와 검지 끝을 가볍게 맞대세요.'},
  gojo: {image: 'spares/gojo.webp', guide: '검지와 중지 끝을 교차하고 약지와 새끼손가락을 접으세요.'},
};
