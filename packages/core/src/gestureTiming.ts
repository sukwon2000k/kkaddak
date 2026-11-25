export const GESTURE_TIMING = {
  startHold: { initial: 3000, min: 1000, max: 6000 },
  releaseHold: { initial: 3000, min: 1000, max: 6000 },
  skillHold: { initial: 650, min: 300, max: 2000 },
} as const;

export type GestureTimingKey = keyof typeof GESTURE_TIMING;
export type GestureTimingSettings = Partial<Record<GestureTimingKey, number>>;

/** 시간이 저장되지 않은 기존 설정에는 각 동작의 기본 유지 시간을 사용합니다. */
export function holdTime(settings: GestureTimingSettings, key: GestureTimingKey): number {
  return settings[key] ?? GESTURE_TIMING[key].initial;
}

/** 밀리초 단위로 저장한 시간을 화면에서 읽을 수 있는 초 단위로 바꿉니다. */
export function holdLabel(ms: number): string {
  return `${ms / 1000}초`;
}
