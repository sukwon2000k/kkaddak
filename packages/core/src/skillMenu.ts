import type { Hand, Pose } from './controller';
import { SkillTrigger } from './skillTrigger';

export type SkillMenuPhase = 'idle' | 'preparing' | 'release' | 'select' | 'playing';
export type SkillGesture = Pose | 'gojo';
export type SkillImagePose = 'gojo' | 'pending' | null;
export type SkillBinding = { id: string; gesture: SkillGesture; scrollFallback?: boolean };

/** 사진이 겹친 손가락을 확인하는 동안 비슷한 자세만 잠시 기다립니다. */
export function skillGestureOf(pose: Pose, image: SkillImagePose, scrollFallback = false, scrollReady = true): SkillGesture | null {
  if (scrollFallback && pose === 'scroll') return scrollReady ? 'gojo' : null;
  if (image === 'gojo') return 'gojo';
  if (image === 'pending' && (pose === 'victory' || pose === 'pinch' || pose === 'point' || pose === 'hook')) return null;
  return pose;
}
export const PRAYER_HOLD_MS = 800;
export const SKILL_MENU_TIMEOUT_MS = 8000;
const SEPARATION_HOLD_MS = 180;
const MAX_FRAME_GAP_MS = 350;
const PRAYER_OCCLUSION_MS = 260;
const MAX_HOLD_STEP_MS = 125;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const palmLength = (hand: Hand) => distance(hand.points[0], hand.points[9]);

/** 위로 향하는 손의 옆면을 봅니다. 손가락끼리 벌어진 간격은 조건에 넣지 않습니다. */
function uprightEdge(hand: Hand): boolean {
  const p = hand.points;
  const length = palmLength(hand);
  if (length < .025 || (p[0].y - p[9].y) / length < .75) return false;
  if (distance(p[5], p[17]) / length > .76) return false;
  // 붙인 손가락이 겹치면 한 끝점이 흔들릴 수 있으므로 세 손가락 중 두 개로 판단합니다.
  return [5, 9, 13].filter(root => p[root].y - p[root + 3].y >= length * .40).length >= 2;
}

/** 손끝 한 점이 흔들려도 양손이 맞닿는 쪽의 중심을 유지합니다. */
function fingertipCenter(hand: Hand) {
  const p = hand.points;
  return { x: (p[8].x + p[12].x + p[16].x) / 3, y: (p[8].y + p[12].y + p[16].y) / 3 };
}

/** 두 손의 옆면이 바짝 나란한 합장입니다. 카메라를 정면으로 보는 두 손바닥은 제외합니다. */
export function isPrayerPose(hands: readonly Hand[]): boolean {
  if (hands.length !== 2 || hands[0].side === hands[1].side) return false;
  if (hands.some(hand => hand.score < .6 || hand.points.length !== 21 ||
      hand.points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)))) return false;
  const [a, b] = hands;
  if (!uprightEdge(a) || !uprightEdge(b)) return false;
  const length = (palmLength(a) + palmLength(b)) / 2;
  const width = (distance(a.points[5], a.points[17]) + distance(b.points[5], b.points[17])) / 2;
  return width / length <= .66
    && distance(a.points[0], b.points[0]) / length <= 1.14
    && distance(a.points[9], b.points[9]) / length <= .90
    && distance(fingertipCenter(a), fingertipCenter(b)) / length <= .60;
}

/** 합장의 시작, 자세 풀기, 등록 제스처 선택을 서로 다른 시간 구간에서 처리합니다. */
export class SkillMenu {
  phase: SkillMenuPhase = 'idle';
  progress = 0;
  candidate: SkillGesture | null = null;
  private held = 0;
  private lastAt = -Infinity;
  private openedAt = 0;
  private separatedAt: number | null = null;
  private openingPose: Pose = 'other';
  private trigger: SkillTrigger | null = null;
  private anchor: Hand[] = [];
  private occluded = false;
  private singleHandOpening = false;

  get open() { return this.phase === 'release' || this.phase === 'select' || this.phase === 'playing'; }

  /** 다음 시도에 이전 손 위치나 유지 시간이 남지 않게 초기화합니다. */
  reset() {
    this.phase = 'idle';
    this.progress = 0;
    this.candidate = null;
    this.held = 0;
    this.lastAt = -Infinity;
    this.separatedAt = null;
    this.trigger = null;
    this.anchor = [];
    this.occluded = false;
    this.singleHandOpening = false;
  }

  /** 두 손이 확인된 시간만 모읍니다. 짧은 가림 중에는 이전 진행률만 남깁니다. */
  prepare(hands: Hand[], pose: Pose, at: number): boolean {
    if (!isPrayerPose(hands)) {
      this.reset();
      return false;
    }
    const moved = this.anchor.some(previous => {
      const current = hands.find(hand => hand.side === previous.side)!;
      return distance(current.points[9], previous.points[9]) > palmLength(current) * .22;
    });
    if (this.phase !== 'preparing' || moved || at - this.lastAt > PRAYER_OCCLUSION_MS) {
      this.held = 0;
      this.anchor = hands;
    } else if (!this.occluded) {
      this.held += Math.min(MAX_HOLD_STEP_MS, at - this.lastAt);
    }
    this.occluded = false;
    this.lastAt = at;
    this.phase = 'preparing';
    this.progress = Math.min(1, this.held / PRAYER_HOLD_MS);
    if (this.progress === 1) {
      this.phase = 'release';
      this.openingPose = pose;
      this.openedAt = at;
      this.progress = 0;
    }
    return true;
  }

  /** 한 손 제스처는 공통 여분 동작 판정에서 유지 시간을 확인한 뒤 진입합니다. */
  openWithOneHand(at: number) {
    this.reset();
    this.singleHandOpening = true;
    this.openingPose = 'other';
    this.phase = 'release';
    this.openedAt = this.lastAt = at;
  }

  /** 직전에 합장하던 한 손만 잠깐 보이면 게이지를 보류하고, 한 손만으로는 메뉴를 열지 않습니다. */
  keepPreparing(hand: Hand, at: number): boolean {
    if (this.phase !== 'preparing' || at - this.lastAt > PRAYER_OCCLUSION_MS || !uprightEdge(hand)) return false;
    const previous = this.anchor.find(item => item.side === hand.side);
    if (!previous || distance(hand.points[9], previous.points[9]) / palmLength(hand) > .34) return false;
    this.occluded = true;
    return true;
  }

  /** 메뉴 중 관절만 사용합니다. 합장 중 한 손이 가려진 프레임으로 선택을 시작하지 않습니다. */
  choose(hands: Hand[], selected: Hand, pose: Pose, bindings: readonly SkillBinding[], at: number, image: SkillImagePose, openerHeld = false, skillHold?: number): string | null {
    if (this.phase === 'playing') return null;
    if (at - this.openedAt >= SKILL_MENU_TIMEOUT_MS) {
      this.reset();
      return null;
    }
    if (this.phase === 'release') {
      const separated = this.singleHandOpening ? hands.length === 1 && !openerHeld
        : hands.length === 2 ? distance(hands[0].points[9], hands[1].points[9]) > (palmLength(hands[0]) + palmLength(hands[1])) * .46
        : this.releasedOneHand(selected, pose);
      if (!separated || at - this.lastAt > MAX_FRAME_GAP_MS) this.separatedAt = null;
      if (separated) {
        this.separatedAt ??= at;
        if (at - this.separatedAt >= SEPARATION_HOLD_MS) {
          this.phase = 'select';
          this.trigger = new SkillTrigger(at, skillHold);
        }
      }
      this.lastAt = at;
      return null;
    }
    // 합장을 풀 때 시작 때와 같은 자세가 유지되면 스킬 입력에 사용하지 않습니다.
    if (pose !== this.openingPose) this.openingPose = 'other';
    const canUseScroll = this.trigger?.canUseScroll(true, pose === 'scroll') ?? false;
    const scrollFallback = bindings.some(binding => binding.gesture === 'gojo' && binding.scrollFallback === true);
    this.candidate = (pose === this.openingPose && image !== 'gojo') || (!this.singleHandOpening && isPrayerPose(hands)) ? null : skillGestureOf(pose, image, scrollFallback, canUseScroll);
    const skillId = bindings.find(binding => binding.gesture === this.candidate)?.id ?? null;
    const chosen = this.trigger?.push(at, skillId, true, false) ?? null;
    if (chosen) this.phase = 'playing';
    return chosen;
  }

  /** 한 손만 보일 때는 손의 이동이나 새 제스처를 확인합니다. V자도 손끝이 위를 향할 수 있습니다. */
  private releasedOneHand(hand: Hand, pose: Pose): boolean {
    if (pose === 'other') return false;
    const previous = this.anchor.find(item => item.side === hand.side);
    const moved = previous && distance(previous.points[9], hand.points[9]) > palmLength(hand) * .65;
    const newPose = pose !== 'palm' && pose !== this.openingPose;
    return newPose || !uprightEdge(hand) || Boolean(moved);
  }
}
