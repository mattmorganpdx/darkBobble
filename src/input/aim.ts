// Turning a finger position into an angle. Pure, so it can be tested in Node.
import { MAX_ANGLE, SLING, type Point } from '../sim/types';

/** Radius around the sling that counts as touching it, in orb diameters. */
export const SLING_REACH = 0.95;

const within = (angle: number): number => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));

/** The angle from the sling to a point in view space, or `null` below the sling, where a drag cancels. */
export function aimAt(p: Point): number | null {
  const up = SLING.y - p.y;
  if (up <= 0) return null;
  return within(Math.atan2(p.x - SLING.x, up));
}

/** A fine aim: radians for each pixel a slow finger goes across, and how many times that for a quick one. */
const FINE = { turn: 0.0025, most: 4 };
/** Pixels a millisecond up to which a finger is slow, and from which it is as quick as counts. */
const PACES = { slow: 0.15, quick: 1.2 };

/** Where the sling points after a finger has gone `dx` pixels across in `ms`. It reaches the walls in one swipe, and a hair's breadth in a slow one. */
export function turnedBy(angle: number, dx: number, ms: number, speed: number): number {
  const haste = Math.max(0, Math.min(1, (Math.abs(dx) / Math.max(1, ms) - PACES.slow) / (PACES.quick - PACES.slow)));
  return within(angle + dx * FINE.turn * (1 + (FINE.most - 1) * haste) * speed);
}
