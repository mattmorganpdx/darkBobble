import { describe, expect, it } from 'vitest';
import { cellAt } from '../grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { EnemyDef } from '../types';

/** One cell, which is then its own clapper; or two, side by side, the clapper on the right. */
const bell = (def: Partial<EnemyDef> = {}) => foe({ traits: ['toll'], poise: 1e6, health: 1000, rooted: true, pattern: [{ kind: 'strike', amount: 20, windup: 3 }, { kind: 'press', amount: 1, windup: 4 }], ...def });
const side = [{ dq: 1, dr: 0 }];
const strong = { power: 500, strike: 5, critChance: 0 };

describe('the toll', () => {
  const wide = () => begin(rowsOf('ee.00.mm', '.......'), { enemies: [{ def: bell({ shape: side, health: 9000 }), at: { row: 0, col: 3 } }], loadout: strong, missLimit: 99 });

  it('is stopped by an orb freed beside the clapper on the turn before it, and by nothing else', () => {
    const stopped = wide();
    stopped.enemies[0].countdown = 1;
    const events = shoot(stopped, orb('moss'), { row: 0, col: 5 });
    expect(kinds(events)).toContain('stagger');
    expect(kinds(events)).not.toContain('wound');
    // Half again, as for any other.
    expect(eventOf(events, 'hurt')?.amount).toBe(8);
    expect(stopped.enemies[0]).toMatchObject({ intent: { kind: 'press' }, countdown: 4, staggered: false });

    const struck = wide();
    struck.enemies[0].countdown = 1;
    const far = shoot(struck, orb('ember'), { row: 0, col: 2 });
    expect(eventOf(far, 'pop')).toBeDefined();
    expect(kinds(far)).not.toContain('stagger');
    expect(eventOf(far, 'wound')?.amount).toBe(20);
  });

  it('is not stopped a turn too soon', () => {
    const state = wide();
    state.enemies[0].countdown = 2;
    const events = shoot(state, orb('moss'), { row: 0, col: 5 });
    expect(kinds(events)).not.toContain('stagger');
    // It says that the next turn is the one.
    expect(eventOf(events, 'trait')).toMatchObject({ trait: 'toll', cells: [] });
  });
});

describe('its meal', () => {
  const pattern: EnemyDef['pattern'] = [{ kind: 'mend', amount: 10, windup: 1 }, { kind: 'strike', amount: 1, windup: 9 }];

  it('is the lowest row, and it mends for each orb of it, after', () => {
    const state = begin(rowsOf('tt0mmgg.', '....ge.'), { enemies: [{ def: bell({ pattern }), at: { row: 0, col: 2 } }], loadout: strong, missLimit: 99 });
    state.enemies[0].health = 500;
    const events = shoot(state, orb('ember'), { row: 1, col: 3 });
    const [eaten, act] = [eventOf(events, 'trait')!, eventOf(events, 'act')!];
    expect(eaten.cells.map((c) => c.at)).toEqual([{ row: 1, col: 3 }, { row: 1, col: 4 }, { row: 1, col: 5 }]);
    expect(events.indexOf(eaten)).toBeLessThan(events.indexOf(act));
    expect(cellAt(state.rows, { row: 1, col: 4 })).toBeNull();
    expect(act.mended).toEqual({ enemy: 0, amount: 30, health: state.enemies[0].health });
  });

  it('never takes a relic, nor mends past whole', () => {
    const state = begin(rowsOf('tt0mm.gg', '...$...'), { enemies: [{ def: bell({ pattern }), at: { row: 0, col: 2 } }], loadout: strong, missLimit: 99 });
    state.enemies[0].health = 995;
    const events = shoot(state, orb('ember'), { row: 1, col: 5 });
    expect(eventOf(events, 'trait')!.cells.map((c) => c.at)).toEqual([{ row: 1, col: 5 }]);
    expect(cellAt(state.rows, { row: 1, col: 3 })?.kind).toBe('relic');
    expect(state.enemies[0].health).toBe(1000);
  });
});
