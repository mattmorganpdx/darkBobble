import { describe, expect, it } from 'vitest';
import { LIFETIME_CAP, STAT_CAP } from '../data/tuning-character';
import { addLifetime, effective, levelCost, levelUp, loadoutOf, newCharacter } from './character';
import { STATS, type Character, type Stat } from './types';

const withStat = (stat: Stat, value: number): Character => {
  const c = newCharacter('lampwright');
  return { ...c, stats: { ...c.stats, [stat]: value } };
};

describe('levelling', () => {
  it('starts the Lampwright at 10 in everything', () => {
    const c = newCharacter('lampwright');
    expect(STATS.map((s) => c.stats[s])).toEqual([10, 10, 10, 10, 10, 10]);
    expect(c.level).toBe(1);
  });

  it('costs more every level, by more each time', () => {
    for (let level = 1; level < 600; level++) {
      const step = levelCost(level + 1) - levelCost(level);
      expect(step).toBeGreaterThan(0);
      expect(levelCost(level + 2) - levelCost(level + 1)).toBeGreaterThan(step);
    }
  });

  it('takes the motes and raises only the stat asked for', () => {
    const before = { ...newCharacter('lampwright'), motes: levelCost(1) + 7 };
    const after = levelUp(before, 'might')!;
    expect(after).toEqual({ ...before, motes: 7, level: 2, stats: { ...before.stats, might: 11 } });
    expect(before.stats.might).toBe(10);
  });

  it('refuses when motes are short or the stat is capped', () => {
    expect(levelUp({ ...newCharacter('lampwright'), motes: levelCost(1) - 1 }, 'vigor')).toBeNull();
    expect(levelUp({ ...withStat('vigor', STAT_CAP), motes: 1e9 }, 'vigor')).toBeNull();
  });

  it('stops the lifetime count at nine nines', () => {
    const c = { ...newCharacter('lampwright'), lifetimeMotes: LIFETIME_CAP - 5 };
    expect(addLifetime(c, 4).lifetimeMotes).toBe(999_999_998);
    expect(addLifetime(c, 6).lifetimeMotes).toBe(999_999_999);
  });
});

describe('loadout', () => {
  it('gives less per point after 20 and again after 40, but never nothing', () => {
    const early = effective(20) - effective(19);
    const middle = effective(21) - effective(20);
    const late = effective(41) - effective(40);
    expect(early).toBe(1);
    expect(middle).toBeLessThan(early);
    expect(late).toBeLessThan(middle);
    expect(late).toBeGreaterThan(0);
  });

  it('bends max health at the soft caps', () => {
    const health = (vigor: number): number => loadoutOf(withStat('vigor', vigor)).maxHealth;
    const first = health(20) - health(10);
    const second = health(30) - health(20);
    const third = health(50) - health(40);
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(third);
    expect(third).toBeGreaterThan(0);
  });

  it('moves the fields each stat owns, and no others', () => {
    const base = loadoutOf(newCharacter('lampwright'));
    const changed = (stat: Stat): string[] => {
      const raised = loadoutOf(withStat(stat, 40));
      return (Object.keys(base) as Array<keyof typeof base>).filter((k) => raised[k] > base[k]).sort();
    };
    expect(changed('vigor')).toEqual(['maxHealth', 'phialHeal']);
    expect(changed('might')).toEqual(['power']);
    expect(changed('finesse')).toEqual(['critChance', 'strike']);
    expect(changed('insight')).toEqual(['guideBounces', 'guideLength', 'queueDepth']);
    expect(changed('attunement')).toEqual(['chargeRate']);
    expect(changed('fortune')).toEqual(['moteGain', 'wildChance']);
  });

  it('steps bounces 0, 1, 2 and queue depth 1, 2, 3 with Insight', () => {
    const steps = (field: 'guideBounces' | 'queueDepth'): number[] => [
      ...new Set(Array.from({ length: 90 }, (_, i) => loadoutOf(withStat('insight', 10 + i))[field])),
    ];
    expect(steps('guideBounces')).toEqual([0, 1, 2]);
    expect(steps('queueDepth')).toEqual([1, 2, 3]);
  });

  it('stays sane at the floor and the cap', () => {
    for (const value of [1, STAT_CAP]) {
      const c = newCharacter('lampwright');
      const l = loadoutOf({ ...c, stats: { vigor: value, might: value, finesse: value, insight: value, attunement: value, fortune: value } });
      expect(l.maxHealth).toBeGreaterThan(0);
      expect(l.power).toBeGreaterThan(0);
      expect(l.critChance).toBeGreaterThanOrEqual(0);
      expect(l.critChance).toBeLessThan(1);
      expect(l.wildChance).toBeGreaterThanOrEqual(0);
      expect(l.wildChance).toBeLessThan(0.25);
    }
  });
});
