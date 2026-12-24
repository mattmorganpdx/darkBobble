// The way a shot is seen to take: along its trace, or over the clot in an arc. View space, no drawing.
import type { Point, Trace } from '../sim/types';

export interface Path {
  points: Point[];
  /** Distance to the start of each leg, then the whole length. */
  marks: number[];
  /** Thrown over the clot instead of along it. */
  arced: boolean;
}

/** How far to the side an arc bows for each orb diameter of its length, and at most. */
const BOW = 0.16;
const BOW_MOST = 1.5;

export function pathOf({ points }: Pick<Trace, 'points'>, arced = false): Path {
  const marks = [0];
  for (let i = 1; i < points.length; i++) marks.push(marks[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return { points, marks, arced };
}

export const lengthOf = ({ marks }: Path): number => marks[marks.length - 1];

/** Where it is after so far, and how high off the wall: 0 on it, 1 at the top of an arc. Held at either end. */
export function along({ points, marks, arced }: Path, distance: number): Point & { lift: number } {
  const d = Math.max(0, Math.min(marks[marks.length - 1], distance));
  let i = 1;
  while (i < marks.length - 1 && marks[i] < d) i++;
  const [a, b] = [points[i - 1], points[i]];
  const long = marks[i] - marks[i - 1] || 1;
  const t = (d - marks[i - 1]) / long;
  const at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  if (!arced) return { ...at, lift: 0 };
  // It climbs steeply and comes over the top, as a thing thrown does, so it bows to the upper side of the line. Straight
  // up there is no such side: it only grows nearer.
  const lift = 4 * t * (1 - t);
  const [dx, dy] = [(b.x - a.x) / long, (b.y - a.y) / long];
  const lean = dx / (Math.abs(dx) + 0.12);
  const bow = Math.min(BOW_MOST, long * BOW) * lift * lean;
  return { x: at.x + dy * bow, y: at.y - dx * bow, lift };
}

/** How far along a path comes nearest to a point. */
export function nearestTo(path: Path, p: Point): number {
  const { points, marks } = path;
  let best = { off: Infinity, distance: 0 };
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const long = marks[i] - marks[i - 1];
    if (long === 0) continue;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / long ** 2));
    const off = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.y + (b.y - a.y) * t - p.y);
    if (off < best.off) best = { off, distance: marks[i - 1] + t * long };
  }
  return best.distance;
}
