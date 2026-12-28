import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { MAX_PLUS } from '../data/tuning-gear';
import { CHAPEL_PASS, DEPTHS } from '../data/tuning-world';
import { NO_SCALE } from '../sim/tuning';
import { PROVING } from '../testing/areas';
import { chamberFor } from './area';
import { loadoutOf, newCharacter } from './character';
import { resolve } from './loot';
import { levelAfter, scaleFor, shardsAt } from './scale';

describe('the way down', () => {
  it('begins at nothing at all, so that the Chapel is as it was', () => {
    expect(scaleFor(AREAS.chapel, 1)).toEqual(NO_SCALE);
    expect(chamberFor(AREAS.chapel, 'nave', 1).scale).toEqual(NO_SCALE);
    expect(shardsAt(AREAS.chapel)).toBe(1);
  });

  it('only ever gets harder and pays better, from one area to the next and over into the next cycle', () => {
    const cycles = [1, 2, 3, 4, 5, 6, 7, 8].map((cycle) => DEPTHS.map((_, i) => scaleFor({ depth: i + 1 }, cycle)));
    const isRising = (numbers: number[]) => expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    for (const part of ['harm', 'guard', 'motes'] as const) isRising(cycles.flat().map((scale) => scale[part]));
    // Health goes by what each area was written for, so it is only to be set beside its own, and its neighbours in the cycle.
    for (const cycle of cycles) isRising(cycle.map((scale) => scale.health));
    DEPTHS.forEach((_, i) => isRising(cycles.map((cycle) => cycle[i].health)));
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

describe('someone who comes ready for an area', () => {
  /** A Lampwright who has bought Vigor and Might by turns. */
  const ready = (level: number, plus: number) => {
    const c = newCharacter('lampwright');
    const stats = { ...c.stats, vigor: 10 + Math.ceil((level - 1) / 2), might: 10 + Math.floor((level - 1) / 2) };
    return loadoutOf({ ...c, level, stats, sling: { ...c.sling, plus } });
  };
  const fresh = ready(1, 0);
  const last = DEPTHS[DEPTHS.length - 1];

  it.each([...DEPTHS.map((d, i) => [`depth ${i + 1}`, d.enter, d.plus, scaleFor({ depth: i + 1 }, 1)] as const), ['the next cycle', last.leave, MAX_PLUS, scaleFor({ depth: 1 }, 2)] as const])('parries with as many orbs as in the Chapel, and stands as many blows: %s', (_, level, plus, scale) => {
    const { power, maxHealth } = ready(level, plus);
    // A hair more guard than this, and what three orbs stagger in the Chapel takes four.
    expect(power / fresh.power).toBeGreaterThanOrEqual(scale.guard);
    expect(power / fresh.power).toBeLessThan(scale.guard * 1.15);
    expect(Math.abs(maxHealth / fresh.maxHealth / scale.harm - 1)).toBeLessThan(0.07);
  });
});

describe('what is rooted, a cycle on', () => {
  /** The level a Lampwright comes to each area at in the second cycle and the third, by `pnpm balance --whole`. */
  const AGAIN = [[43, 49, 55, 62, 66, 69], [76, 81]];
  const ready = (level: number, plus: number) => {
    const c = newCharacter('lampwright');
    const stats = { ...c.stats, vigor: 10 + Math.ceil((level - 1) / 2), might: 10 + Math.floor((level - 1) / 2) };
    return loadoutOf({ ...c, level, stats, sling: { ...c.sling, plus } });
  };
  /** What it loses on a turn, as a rule: it cannot be dropped, so it is the strike, and half an orb freed beside it. */
  const wear = (level: number, plus: number) => {
    const { power, strike } = ready(level, plus);
    return power / 2 + strike;
  };
  it.each(AGAIN.flatMap((levels, i) => levels.map((level, depth) => [i + 2, depth + 1, level] as const)))('is worn down in about as many turns as in the first: cycle %i, depth %i', (cycle, depth, level) => {
    const { enter, plus } = DEPTHS[depth - 1];
    const turns = (at: number, scale: number) => scale / at;
    const was = turns(wear(enter, plus), scaleFor({ depth }, 1).health);
    const is = turns(wear(level, MAX_PLUS), scaleFor({ depth }, cycle).health);
    // More, for the rites, the phials and the two charms more that nobody had on first coming there.
    expect(is / was).toBeGreaterThan(0.95);
    expect(is / was).toBeLessThan(1.4);
  });
  it.each(AGAIN.flatMap((levels, i) => levels.map((level, depth) => [i + 2, depth + 1, level] as const)))('strikes no harder than a character has grown to bear: cycle %i, depth %i', (cycle, depth, level) => {
    // The Chapel's is a little over: there are two phials more to stand it with than there were.
    expect((ready(level, MAX_PLUS).maxHealth / ready(1, 0).maxHealth) * (depth === 1 ? 1.07 : 1)).toBeGreaterThanOrEqual(scaleFor({ depth }, cycle).harm);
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
