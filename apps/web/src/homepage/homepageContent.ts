/** 실제 자료가 준비되면 src에 public 폴더 기준 경로를 넣으세요. null이면 빈 영역을 표시합니다. */
export type HomeMedia = {
  src: string | null;
  kind: "video" | "image";
  label: string;
  caption: string;
};
export const homeMedia: Record<
  "walkthrough" | "skills" | "settings",
  HomeMedia
> = {
  walkthrough: {
    src: null,
    kind: "video",
    label: "실제 조작 시연",
    caption: "커서 이동부터 클릭·드래그까지 한 번에",
  },
  skills: {
    src: null,
    kind: "video",
    label: "스킬 재생 시연",
    caption: "손동작에 연결한 영상과 효과음",
  },
  settings: {
    src: null,
    kind: "image",
    label: "내 설정 화면",
    caption: "손동작 연결과 반응 설정",
  },
};
