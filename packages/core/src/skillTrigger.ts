import { GESTURE_TIMING } from './gestureTiming';
const RELEASE_MS = 200;
const MAX_FRAME_GAP_MS = 350;

/** 한 자세를 한 번만 발동합니다. 발동 뒤에는 등록 자세를 풀었다는 관측이 필요합니다. */
export class SkillTrigger {
  private lastAt: number;
  private candidate: string | null = null;
  private heldSince = 0;
  private releasedSince: number | null = null;
  private waitingForRelease = false;
  private scrollReleased = false;

  /** armAt 이전에 촬영된 프레임은 새 테스트의 입력으로 받지 않습니다. */
  constructor(armAt: number, private readonly holdMs: number = GESTURE_TIMING.skillHold.initial) {
    this.lastAt = armAt;
  }

  /** 스킬 진입 전에 이미 잡고 있던 스크롤 자세는 손을 한 번 풀어야 사용할 수 있습니다. */
  canUseScroll(tracked: boolean, scrolling: boolean, playing = false): boolean {
    if (!tracked) this.scrollReleased = false;
    else if (!playing && !scrolling) this.scrollReleased = true;
    return this.scrollReleased;
  }

  /**
   * 유효한 카메라 프레임의 스킬 ID와 시간을 받아, 유지가 끝난 스킬을 한 번 반환합니다.
   * 선택 손이 없거나 재생 중인 프레임은 발동과 자세 풀기의 근거로 사용하지 않습니다.
   */
  push(at: number, skillId: string | null, tracked: boolean, playing: boolean): string | null {
    if (!Number.isFinite(at) || at <= this.lastAt) return null;
    if (at - this.lastAt > MAX_FRAME_GAP_MS || !tracked || playing) {
      this.candidate = null;
      this.releasedSince = null;
    }
    this.lastAt = at;
    if (!tracked || playing) return null;

    if (this.waitingForRelease) {
      this.releasedSince = skillId ? null : this.releasedSince ?? at;
      if (this.releasedSince !== null && at - this.releasedSince >= RELEASE_MS) {
        this.waitingForRelease = false;
      }
      return null;
    }

    if (skillId !== this.candidate) {
      this.candidate = skillId;
      this.heldSince = at;
    }
    if (!skillId || at - this.heldSince < this.holdMs) return null;

    this.candidate = null;
    this.releasedSince = null;
    this.waitingForRelease = true;
    return skillId;
  }
}
