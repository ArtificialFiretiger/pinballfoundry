import type { SplinePoint, WallElement } from '../types/pinball.ts';

export function getWallKnots(
  wall: Pick<WallElement, 'x1' | 'y1' | 'x2' | 'y2' | 'controlPoints'>
): SplinePoint[] {
  const cps = Array.isArray(wall.controlPoints) ? wall.controlPoints : [];
  return [{ x: wall.x1, y: wall.y1 }, ...cps, { x: wall.x2, y: wall.y2 }];
}

function distAlpha(a: SplinePoint, b: SplinePoint, alpha = 0.5): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return Math.max(1e-3, Math.pow(d, alpha));
}

function evalCentripetalCatmullRom(
  p0: SplinePoint,
  p1: SplinePoint,
  p2: SplinePoint,
  p3: SplinePoint,
  u: number
): SplinePoint {
  const t0 = 0;
  const t1 = t0 + distAlpha(p0, p1);
  const t2 = t1 + distAlpha(p1, p2);
  const t3 = t2 + distAlpha(p2, p3);
  const t = t1 + u * (t2 - t1);

  const lerpPt = (a: SplinePoint, b: SplinePoint, ta: number, tb: number): SplinePoint => {
    const denom = tb - ta;
    if (Math.abs(denom) < 1e-6) return a;
    const w = (t - ta) / denom;
    return {
      x: a.x + (b.x - a.x) * w,
      y: a.y + (b.y - a.y) * w,
    };
  };

  const a1 = lerpPt(p0, p1, t0, t1);
  const a2 = lerpPt(p1, p2, t1, t2);
  const a3 = lerpPt(p2, p3, t2, t3);

  const b1 = lerpPt(a1, a2, t0, t2);
  const b2 = lerpPt(a2, a3, t1, t3);

  return lerpPt(b1, b2, t1, t2);
}

/**
 * Samples a wall into polyline points. Returns 2 points for straight walls
 * and smoothly interpolated centripetal Catmull-Rom points when controlPoints exist.
 */
export function sampleWallSpline(
  wall: Pick<WallElement, 'x1' | 'y1' | 'x2' | 'y2' | 'controlPoints'>,
  segmentsPerSpan = 12
): SplinePoint[] {
  const knots = getWallKnots(wall);
  if (knots.length <= 2) {
    return knots;
  }

  const out: SplinePoint[] = [knots[0]];
  const lastIdx = knots.length - 1;

  for (let i = 0; i < lastIdx; i++) {
    const p1 = knots[i];
    const p2 = knots[i + 1];
    const p0: SplinePoint =
      i > 0
        ? knots[i - 1]
        : { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y };
    const p3: SplinePoint =
      i + 2 <= lastIdx
        ? knots[i + 2]
        : { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };

    for (let s = 1; s <= segmentsPerSpan; s++) {
      const u = s / segmentsPerSpan;
      out.push(evalCentripetalCatmullRom(p0, p1, p2, p3, u));
    }
  }

  return out;
}

/**
 * Finds the best insertion index inside wall.controlPoints for a new point (wx, wy).
 */
export function findBestControlPointInsertIndex(
  wall: Pick<WallElement, 'x1' | 'y1' | 'x2' | 'y2' | 'controlPoints'>,
  wx: number,
  wy: number
): number {
  const knots = getWallKnots(wall);
  let bestSpan = 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i];
    const b = knots[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((wx - a.x) * dx + (wy - a.y) * dy) / lenSq))
        : 0;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const dSq = (wx - px) ** 2 + (wy - py) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSpan = i;
    }
  }

  return bestSpan;
}
