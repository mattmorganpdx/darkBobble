import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { CHAPEL_PASS, DEPTHS } from '../data/tuning-world';
import { NO_SCALE } from '../sim/tuning';
import { PROVING } from '../testing/areas';
import { chamberFor } from './area';
import { newCharacter } from './character';
import { resolve } from './loot';
import { levelAfter, scaleFor, shardsAt } from './scale';

describe('the way down', () => {
  it('begins at nothing at all, so that the Chapel is as it was', () => {
    expect(scaleFor(AREAS.chapel, 1)).toEqual(NO_SCALE);
    expect(chamberFor(AREAS.chapel, 'nave', 1).scale).toEqual(NO_SCALE);
    expect(shardsAt(AREAS.chapel)).toBe(1);
  });

  it('only ever gets harder and pays better, from one area to the next and over into the next cycle', () => {
    const all = [1, 2, 3].flatMap((cycle) => DEPTHS.map((_, i) => scaleFor({ depth: i + 1 }, cycle)));
    for (const part of ['health', 'harm', 'guard', 'motes'] as const) {
      const numbers = all.map((scale) => scale[part]);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    }
  });

  it('is worth six to nine levels an area on a first pass, each beginning where the last left off', () => {
    DEPTHS.forEach(({ enter, leave, motes }, i) => {
      if (i > 0) expect(enter).toBe(DEPTHS[i - 1].leave);
      const after = levelAfter(enter, CHAPEL_PASS * motes);
      expect(after - enter, `depth ${i + 1}`).toBeGreaterThanOrEqual(6);
      expect(after - enter, `depth ${i + 1}`).toBeLessThanOrEqual(9);
      expect(Math.abs(after - leave), `depth ${i + 1}`).toBeLessThan(1);
    });
  });
});

describe('an area further down', () => {
  it('has more in its caches, and shards in larger lots', () => {
    const cached = (motes: number) => chamberFor({ ...PROVING, depth: motes }, 'masses', 1).rows.flat().find((c) => c?.kind === 'relic' && c.relic === 'motes');
    expect(cached(1)).toMatchObject({ value: 50 });
    expect(cached(2)).toMatchObject({ value: 50 * DEPTHS[1].motes });

    const vault = (depth: number) => {
      AREAS['test-vault'] = { ...PROVING, id: 'test-vault', depth };
      const { found } = resolve({ character: newCharacter('lampwright'), seed: 1 }, 'test-vault', { source: 'chest', roll: 1 });
      delete AREAS['test-vault'];
      return found?.item;
    };
    expect([1, 3, 6].map(vault)).toEqual([1, 3, 6].map((depth) => ({ kind: 'shards', count: DEPTHS[depth - 1].shards })));
  });
});
