import { describe, expect, it } from 'vitest';
import { MAX_ANGLE, SLING } from '../sim/types';
import { aimAt } from './aim';

describe('aimAt', () => {
  it('points the sling at the finger', () => {
    expect(aimAt({ x: SLING.x, y: 0 })).toBe(0);
    expect(aimAt({ x: SLING.x + 2, y: SLING.y - 2 })).toBeCloseTo(Math.PI / 4);
    expect(aimAt({ x: SLING.x - 2, y: SLING.y - 2 })).toBeCloseTo(-Math.PI / 4);
  });
  it('stops at the steepest angle', () => {
    expect(aimAt({ x: 8, y: SLING.y - 0.01 })).toBe(MAX_ANGLE);
  });
  it('cancels below the sling', () => {
    expect(aimAt({ x: 1, y: SLING.y + 0.1 })).toBeNull();
  });
});
