import { expect, it } from 'vitest';
import { ENEMIES } from '../../data/enemies';
import { cellAt, type Rows } from '../grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent, EnemyDef } from '../types';

const THROW = { kind: 'grow', amount: 0, windup: 1 } as const;
const WAIT = { kind: 'press', amount: 1, windup: 9 } as const;
const cup = { row: 3, col: 3 };
/** The First Lampwright under two tide orbs, with this in its cup. */
function seated(held: string, over: Partial<EnemyDef> = {}, rows?: Rows) {
  const def = foe({ ...ENEMIES['first-lampwright'], health: 1000, poise: 1000, pattern: [THROW, WAIT], phases: [{ belowHealth: 0.01, pattern: [WAIT] }], ...over });
  const board = rows ?? rowsOf('mm.gg.tt', '...0...', '...00...', `..0${held}0..`);
  return begin(board, { enemies: [{ def, at: { row: 1, col: 3 } }], loadout: { strike: 5, critChance: 0 }, missLimit: 99 });
}
const thrown = (events: BattleEvent[]) => events.flatMap((e) => (e.kind === 'trait' ? [e.cells] : []));
const away = { row: 1, col: 0 };

it('is the shape its cup is a gap in', () => {
  const state = seated('t');
  expect(state.enemies[0].cells).toHaveLength(5);
  expect(cellAt(state.rows, cup)?.kind).toBe('orb');
});

it('throws what is in its cup at the most of that humour, and a match strikes', () => {
  const state = seated('t');
  const events = shoot(state, orb('ember'), away);
  const [flight, match, reload] = thrown(events);
  expect(flight[0]).toEqual({ at: cup, cell: null });
  expect(flight[1].cell).toEqual(orb('tide'));
  expect(match).toHaveLength(3);
  expect(match.every((c) => c.cell === null)).toBe(true);
  expect(cellAt(state.rows, { row: 0, col: 6 })).toBeNull();
  expect(eventOf(events, 'wound')).toMatchObject({ amount: 15, from: 0 });
  expect(reload).toEqual([{ at: cup, cell: cellAt(state.rows, cup) }]);
  // What it frees is not the player's.
  expect(kinds(events)).not.toContain('pop');
});

it('only adds to the clot when there is no match to make, and only loads when its cup is empty', () => {
  const lone = seated('t', {}, rowsOf('mm.gg.t.', '...0...', '...00...', '..0t0..'));
  const events = shoot(lone, orb('ember'), away);
  expect(thrown(events)).toHaveLength(2);
  expect(eventOf(events, 'wound')).toBeUndefined();
  const empty = seated('.');
  const loading = shoot(empty, orb('ember'), away);
  expect(thrown(loading)).toEqual([[{ at: cup, cell: cellAt(empty.rows, cup) }]]);
  expect(eventOf(loading, 'wound')).toBeUndefined();
});

it('can have its cup emptied by a match with what is in it', () => {
  const state = seated('t', { pattern: [WAIT] }, rowsOf('mm.gg.tt', '...0...', '...00...', '..0t0..', '...t....'));
  shoot(state, orb('tide'), { row: 4, col: 4 });
  expect(cellAt(state.rows, cup)).toBeNull();
});

it('drinks once, and can be made to spill it', () => {
  const phases = [{ belowHealth: 0.9, pattern: [WAIT] }, { belowHealth: 0.5, pattern: [WAIT] }];
  const state = seated('t', { pattern: [WAIT], phases, poise: 5 });
  state.enemies[0].health = 901;
  shoot(state, orb('ember'), { row: 4, col: 2 });
  expect(state.enemies[0]).toMatchObject({ phase: 1, countdown: 1, intent: { kind: 'mend' } });
  const spilt = structuredClone(state);
  expect(eventOf(shoot(state, orb('ember'), away), 'act')?.mended?.amount).toBeGreaterThan(50);
  expect(kinds(shoot(spilt, orb('ember'), { row: 4, col: 4 }))).toContain('stagger');
  expect(spilt.enemies[0].intent.kind).toBe('press');
  state.enemies[0].health = 501;
  shoot(state, orb('gilt'), { row: 4, col: 4 });
  expect(state.enemies[0]).toMatchObject({ phase: 2, intent: { kind: 'press' } });
});

it('at the last, changes its orb for the next of yours', () => {
  const state = seated('t', { pattern: [WAIT], phases: [{ belowHealth: 0.5, pattern: [WAIT] }] });
  state.queue = [{ kind: 'orb', humour: 'gilt' }];
  shoot(state, orb('ember'), away);
  expect(cellAt(state.rows, cup)).toEqual(orb('tide'));
  Object.assign(state.enemies[0], { phase: 1 });
  state.queue = [{ kind: 'orb', humour: 'gilt' }];
  shoot(state, orb('ember'), { row: 1, col: 1 });
  expect(cellAt(state.rows, cup)).toEqual(orb('gilt'));
  expect(state.loaded).toEqual(orb('tide'));
  // A shot with no humour is not worth having.
  state.queue = [{ kind: 'stone' }];
  shoot(state, orb('ember'), { row: 1, col: 5 });
  expect(cellAt(state.rows, cup)).toEqual(orb('gilt'));
});
