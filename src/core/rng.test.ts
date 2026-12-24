import { describe, expect, it } from 'vitest';
import { rngOf, seedFrom } from './rng';

describe('rng', () => {
  it('repeats for the same seed', () => {
    const a = { rng: seedFrom('chapel-1') };
    const b = { rng: seedFrom('chapel-1') };
    expect(Array.from({ length: 5 }, () => rngOf(a).int(100))).toEqual(Array.from({ length: 5 }, () => rngOf(b).int(100)));
  });
  it('stays in range', () => {
    const h = { rng: 1 };
    for (let i = 0; i < 1000; i++) {
      const v = rngOf(h).float();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
