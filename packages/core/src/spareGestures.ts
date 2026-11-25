import type { Hand, Point, Pose } from './controller';
import { isPrayerPose } from './skillMenu';

export const SPARE_GESTURES = [
  ['A01', 'A01', '엄지 척', '엄지만 펴서 위로 향하세요.', 'hold'],
  ['A02', 'A02', '엄지 아래', '엄지만 펴서 아래로 향하세요.', 'hold'],
  ['A03', 'A03', '새끼손가락만 펴기', '새끼만 펴고 엄지를 접으세요.', 'hold'],
  ['A04', 'A04', '샤카·전화 모양', '엄지와 새끼만 펴세요.', 'hold'],
  ['A05', 'A05', 'L자·손가락 총', '엄지와 검지를 직각에 가깝게 펴세요.', 'hold'],
  ['A06', 'A06', '뿔 모양', '검지와 새끼만 펴고 엄지를 접으세요.', 'hold'],
  ['A07', 'A07', 'ILY 모양', '엄지와 검지, 새끼를 펴세요.', 'hold'],
  ['victory', 'A08', '검지·중지 V', '검지와 중지를 벌리세요. 붙인 두 손가락은 스크롤 자세예요.', 'hold'],
  ['A09', 'A09', 'W자', '검지와 중지, 약지만 펴세요.', 'hold'],
  ['A10', 'A10', '엄지·검지·중지 펴기', '엄지와 검지, 중지를 펴세요.', 'hold'],
  ['A11', 'A11', '네 손가락 펴기', '엄지를 손바닥에 접고 나머지는 펴세요.', 'hold'],
  ['A12', 'A12', '중지만 펴기', '중지만 펴고 나머지는 모두 접으세요.', 'hold'],
  ['C04', 'C04', '손바닥 → 손등', '같은 손의 손바닥을 보여주고 손목을 돌려 손등을 보여주세요.', 'motion'],
  ['F01', 'F01', '합장', '손끝을 위로 두고 두 손을 모으세요. 실험실에서는 스킬 메뉴를 여는 자세예요.', 'pair'],
  ['F02', 'F02', '양손 삼각형', '두 검지 끝을 위에서, 두 엄지 끝을 아래에서 가까이 모으세요. 손이 겹치면 손끝을 조금 떼어보세요.', 'pair'],
  ['F03', 'F03', '큰 하트', '구부린 검지 끝은 위에서, 엄지 끝은 아래에서 가까이 모으세요. 손이 겹치면 손끝을 조금 떼어보세요.', 'pair'],
  ['F05', 'F05', '손목 X', '양손을 펼친 채 손목을 교차하세요.', 'pair'],
  ['F12', 'F12', '손가락 튕기기', '엄지와 중지를 붙였다가 중지를 손바닥 쪽으로 빠르게 튕기세요.', 'motion'],
  ['hook', '', '검지 반쯤 구부리기', '검지만 반쯤 접어요. 주먹에서 검지를 펴는 중에는 기존 클릭 준비가 우선이에요.', 'hold'],
] as const;

export type SpareGesture = typeof SPARE_GESTURES[number][0];
export type BindableGesture = Exclude<SpareGesture, 'F01'>;
type GestureReading = { id: SpareGesture; progress: number };
const FINGER_ROOTS = [5, 9, 13, 17];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const area = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const palm = (p: Point[]) => Math.max(.025, distance(p[0], p[9]), distance(p[5], p[17]) * .62);

/** 각도와 손목에서 떨어진 정도를 함께 보며 화면에서 손이 돌아가도 펴진 손가락을 찾습니다. */
function extended(p: Point[], root: number): boolean {
  const a = p[root], b = p[root + 1], c = p[root + 3];
  const cosine = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y))
    / Math.max(.00001, distance(a, b) * distance(b, c));
  return cosine > .8 && distance(a, c) >= palm(p) * .52 && distance(c, p[0]) >= distance(b, p[0]) * 1.08;
}

/** 엄지는 펴짐과 손바닥 바깥 위치를 확인합니다. 집게처럼 검지와 밀착한 엄지는 따로 봅니다. */
function thumbExtended(p: Point[]): boolean {
  const size = palm(p);
  return distance(p[4], p[2]) > size * .58 && distance(p[4], p[5]) > size * .53
    && distance(p[4], p[0]) > distance(p[3], p[0]) * .97;
}

/** 손가락 조합을 여분 제스처로 분류합니다. 기본 조작을 사용자 지정할 때도 같은 판정을 씁니다. */
export function oneHandGesture(p: Point[], pose: Pose): SpareGesture | null {
  if (pose === 'hook') return pose;
  if (pose === 'pinch' || pose === 'scroll') return null;
  const mask = FINGER_ROOTS.reduce((value, root, index) => value + (extended(p, root) ? 1 << index : 0), 0);
  const thumb = thumbExtended(p);
  if (mask === 0 && thumb) {
    const dy = p[4].y - p[2].y;
    if (Math.abs(dy) / distance(p[4], p[2]) < .67) return null;
    return dy < 0 ? 'A01' : 'A02';
  }
  if (mask === 1 && thumb) {
    const a = {x: p[4].x - p[2].x, y: p[4].y - p[2].y};
    const b = {x: p[8].x - p[5].x, y: p[8].y - p[5].y};
    return Math.abs(a.x * b.x + a.y * b.y) / Math.max(.00001, Math.hypot(a.x,a.y) * Math.hypot(b.x,b.y)) < .70 ? 'A05' : null;
  }
  if (mask === 8) return thumb ? 'A04' : 'A03';
  if (mask === 9) return thumb ? 'A07' : 'A06';
  if (mask === 7 && !thumb) return 'A09';
  // 끝이 크게 벌어진 기존 V는 엄지 오차 때문에 A10으로 바꾸지 않습니다.
  if (mask === 3 && thumb && distance(p[8],p[12]) < distance(p[5],p[9]) * 2.35) return 'A10';
  if (pose === 'victory') return pose;
  if (mask === 15 && !thumb && distance(p[4],p[9]) < palm(p) * .70) return 'A11';
  if (mask === 2 && !thumb) return 'A12';
  return null;
}

/** 양손 끝점과 손목의 관계로 삼각형·하트·손목 교차를 판정합니다. */
export function pairGesture(hands: readonly Hand[]): SpareGesture | null {
  if (hands.length !== 2) return null;
  if (isPrayerPose(hands)) return 'F01';
  const [a, b] = hands.map(hand => hand.points);
  const size = (palm(a) + palm(b)) / 2;
  const alignedTips = distance(a[4],b[4]) < size * .46 && distance(a[8],b[8]) < size * .46
    && Math.min(a[4].y,b[4].y) - Math.max(a[8].y,b[8].y) > size * .48;
  if (alignedTips && distance(a[5], b[5]) > size * .76) {
    const straight = [a,b].every(p => extended(p,5) && !extended(p,9) && !extended(p,13) && !extended(p,17));
    if (straight) return 'F02';
    if ([a,b].every(p => p[8].y - Math.min(p[6].y,p[7].y) > size * .10)
        && distance(a[6],b[6]) > size * 1.05) return 'F03';
  }
  // 팔 관절은 없으므로, 가까운 손목과 손바닥 방향을 사용해 손목 아래쪽 교차를 추정합니다.
  if (distance(a[0],b[0]) < size * .70 && distance(a[9],b[9]) > size * .85 &&
      [a,b].every(p => FINGER_ROOTS.every(root => extended(p,root)))) {
    const endpoint = (p: Point[]) => ({ x: p[0].x * 1.85 - p[9].x * .85, y: p[0].y * 1.85 - p[9].y * .85 });
    const c = endpoint(a), e = endpoint(b);
    if (area(c,a[9],e)*area(c,a[9],b[9])<0 && area(e,b[9],c)*area(e,b[9],a[9])<0) return 'F05';
  }
  return null;
}

/** 시험과 실행에서 같은 유지 시간과 추적 상실 규칙을 사용합니다. */
export class SpareGestureRecognizer {
  private at = -Infinity;
  private side: Hand['side'] | null = null;
  private candidate: SpareGesture | null = null;
  private since = 0;
  private front: number | null = null;
  private primedUntil = 0;
  private back: number | null = null;
  private snap: { began: number; touchAt: number; projection: number } | null = null;

  /** 카메라 손이나 조작 상태가 바뀌면 앞서 쌓은 유지 시간을 지웁니다. */
  reset() {
    this.at = -Infinity;
    this.side = null;
    this.candidate = null;
    this.front = this.back = null;
    this.primedUntil = 0;
    this.snap = null;
  }

  /** 유효한 선택 손의 프레임을 받습니다. 움직이는 자세는 끝 동작에서만 한 번 반환합니다. */
  push(hands: Hand[], selected: Hand, pose: Pose, at: number): GestureReading | null {
    if (at <= this.at) return null;
    if (selected.side !== this.side || at - this.at > 350) this.reset();
    this.at = at;
    this.side = selected.side;
    const pair = pairGesture(hands);
    const motion = !pair && hands.length === 1 ? this.movement(selected, at) : null;
    if (pair || hands.length !== 1) {
      this.front = this.back = null;
      this.primedUntil = 0;
      this.snap = null;
    }
    if (motion) {
      this.candidate = null;
      return { id: motion, progress: 1 };
    }
    const id = pair ?? (hands.length === 1 ? oneHandGesture(selected.points, pose) : null);
    if (id !== this.candidate) {
      this.candidate = id;
      this.since = at;
    }
    return id ? { id, progress: Math.min(1, (at - this.since) / 650) } : null;
  }

  /** 같은 손의 손바닥→손등 전환과 엄지에 붙인 중지의 급격한 분리를 구분합니다. */
  private movement(hand: Hand, at: number): 'C04' | 'F12' | null {
    const p = hand.points, size = palm(p);
    const face = area(p[0],p[5],p[17]) / (size * size) * (hand.side === 'Right' ? -1 : 1);
    const spread = FINGER_ROOTS.filter(root => extended(p,root)).length >= 3;
    if (spread && face >= .30) {
      this.front ??= at;
      if (at - this.front >= 220) this.primedUntil = at + 1500;
    } else this.front = null;
    if (spread && face <= -.30 && this.primedUntil >= at && this.primedUntil > 0) {
      this.back ??= at;
      if (at - this.back >= 160) {
        this.primedUntil = 0;
        this.back = null;
        return 'C04';
      }
    } else this.back = null;

    const gap = distance(p[4],p[12]) / size;
    const axis = { x: p[9].x - p[0].x, y: p[9].y - p[0].y };
    const projection = ((p[12].x - p[9].x) * axis.x + (p[12].y - p[9].y) * axis.y) / (size * size);
    if (gap < .19 && !extended(p,13) && !extended(p,17)) {
      this.snap = { began: this.snap?.began ?? at, touchAt: at, projection };
    } else if (this.snap && at - this.snap.touchAt <= 220) {
      if (gap > .35 && this.snap.touchAt - this.snap.began >= 100 && this.snap.projection - projection > .26) {
        this.snap = null;
        return 'F12';
      }
    } else this.snap = null;
    return null;
  }
}
