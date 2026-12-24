import { describe, expect, it } from 'vitest';
import { along, lengthOf, nearestTo, pathOf } from './flight';

const points = [{ x: 4, y: 10 }, { x: 7, y: 6 }, { x: 4, y: 2 }];

describe('a flight', () => {
  it('goes from corner to corner, and stops at the ends', () => {
    const path = pathOf({ points });
    expect(lengthOf(path)).toBe(10);
    expect(along(path, -1)).toEqual({ x: 4, y: 10, lift: 0 });
    expect(along(path, 5)).toEqual({ x: 7, y: 6, lift: 0 });
    expect(along(path, 99)).toEqual({ x: 4, y: 2, lift: 0 });
  });

  it('touches every corner when it arcs, and climbs before it leans between them', () => {
    const path = pathOf({ points }, true);
    for (const [d, p] of [[0, points[0]], [5, points[1]], [10, points[2]]] as const) {
      expect(along(path, d).x).toBeCloseTo(p.x);
      expect(along(path, d).y).toBeCloseTo(p.y);
    }
    const top = along(path, 2.5);
    expect(top.lift).toBeCloseTo(1);
    expect(top.x).toBeLessThan(5.5);
    expect(top.y).toBeLessThan(8);
    // Off the wall it leans the other way.
    expect(along(path, 7.5).x).toBeGreaterThan(5.5);
  });

  it('only rises when thrown straight up', () => {
    const p = along(pathOf({ points: [{ x: 4, y: 10 }, { x: 4, y: 2 }] }, true), 4);
    expect(p.x).toBe(4);
    expect(p.y).toBeCloseTo(6);
    expect(p.lift).toBe(1);
  });

  it('knows when it passes a place', () => {
    expect(nearestTo(pathOf({ points }), { x: 7.5, y: 6 })).toBeCloseTo(5);
    expect(nearestTo(pathOf({ points }), { x: 4, y: 10 })).toBe(0);
  });
});
