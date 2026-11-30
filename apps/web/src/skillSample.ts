/** 배포본에 포함해 오프라인 게스트도 고를 수 있는 효과 영상과 미리보기 이미지입니다. */
const catalog = [
  { id: 'hud', name: 'SF 홀로그램', duration: 6, description: '시야를 따라 움직이는 홀로그램 계기판' },
  { id: 'prism-pulse', name: '프리즘 펄스', duration: 5.6, description: '빛이 퍼지는 프리즘 파동' },
  { id: 'blast', name: '대폭발', duration: 6, description: '불길과 흙먼지가 번지는 폭발' },
  { id: 'screen-fracture', name: '모니터 균열', duration: 6, description: '화면 위에 금이 퍼지는 투명 효과' },
  { id: 'jumpscare', name: '귀신 갑툭튀', duration: 5.8, description: '차창에 불쑥 나타나는 귀신과 둔탁한 충격음' },
];
export const skillSamples = catalog.map(sample => ({
  ...sample,
  video: import.meta.env.BASE_URL + 'skills/' + sample.id + '.webm',
  poster: import.meta.env.BASE_URL + 'skills/' + sample.id + '.webp',
}));
// 홈에서 소개하는 대표 영상입니다.
export const skillSample = skillSamples[0];
export type SkillSample = typeof skillSample;

/** 선택한 효과를 일반 업로드와 같은 File로 전달해 편집·저장·계정 동기화를 재사용합니다. */
export async function loadSkillSample(sample: SkillSample, signal: AbortSignal): Promise<File> {
  const response = await fetch(sample.video, { signal });
  if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) throw Error('기본 영상을 불러오지 못했어요.');
  return new File([await response.blob()], sample.id + '.webm', { type: 'video/webm' });
}
