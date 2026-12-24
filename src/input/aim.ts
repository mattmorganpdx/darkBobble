// Turning a finger position into an angle. Pure, so it can be tested in Node.
import { MAX_ANGLE, SLING, type Point } from '../sim/types';

/** Radius around the sling that counts as touching it, in orb diameters. */
export const SLING_REACH = 0.95;

/** The angle from the sling to a point in view space, or `null` below the sling, where a drag cancels. */
export function aimAt(p: Point): number | null {
  const up = SLING.y - p.y;
  if (up <= 0) return null;
  const angle = Math.atan2(p.x - SLING.x, up);
  return Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));
}
