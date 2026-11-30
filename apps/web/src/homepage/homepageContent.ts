/** 홈 하단에서 보여주는 현재 실행 화면 캡처입니다. */
export type HomeMedia = {src:string; label:string; caption:string};
const root=import.meta.env.BASE_URL+'tour/';
export const homeMedia = {
  walkthrough:{src:root+'practice.webp', label:'까딱 웹 연습용 사진 갤러리', caption:'테스트 · 손짓으로 사진을 열고 갤러리를 탐색해요.'},
} satisfies Record<string,HomeMedia>;
