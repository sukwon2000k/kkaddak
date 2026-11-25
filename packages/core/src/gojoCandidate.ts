import type { Point } from './controller';

/** 손목과 손바닥을 기준으로 검지·중지가 모두 접힌 확실한 주먹을 거릅니다. */
export function hasExtendedCrossingFinger(points: Point[], aspect: number): boolean {
  if (points.length !== 21 || !Number.isFinite(aspect) || aspect <= 0 ||
      points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z ?? 0))) return false;
  const distance = (a: number, b: number) => Math.hypot(
    points[a].x - points[b].x,
    (points[a].y - points[b].y) / aspect,
    0.65 * ((points[a].z ?? 0) - (points[b].z ?? 0)),
  );
  const palm = distance(0, 9);
  if (palm < 0.015) return false;
  // 겹친 두 손가락 중 하나가 가려질 수 있으므로, 한 손가락의 뻗음만 확인합니다.
  return [5, 9].some(base => {
    const tip = base + 3;
    const pip = base + 1;
    return distance(base, tip) >= 0.52 * palm && distance(0, tip) >= 0.95 * distance(0, pip);
  });
}

