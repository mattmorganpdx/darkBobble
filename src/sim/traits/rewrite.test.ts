import { expect, it } from 'vitest';
import { cellAt } from '../grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent, EnemyAction, EnemyDef } from '../types';

const reads: EnemyAction = { kind: 'recolour', amount: 0, windup: 1 };
const waits: EnemyAction = { kind: 'press', amount: 1, windup: 9 };
const at = (row: number, col: number) => ({ row, col });
/** At the left of a clot three lines deep, and something hanging off the last one that is no line. */
const reading = (def: Partial<EnemyDef>, health = 100) => {
  const state = begin(rowsOf('0ttttmmm', 'gttteme', '.mte...t', '.t.....'), { enemies: [{ def: foe({ traits: ['rewrite'], rooted: true, health: 100, ...def }), at: at(0, 0) }], loadout: { strike: 1, power: 1, critChance: 0 }, missLimit: 99 });
  state.enemies[0].health = health;
  return state;
};
const traits = (events: BattleEvent[]) => events.filter((e) => e.kind === 'trait');
const line = (state: ReturnType<typeof reading>, row: number) => state.rows[row].map((c) => (c?.kind === 'orb' ? c.humour[0] : c ? '0' : '.')).join('');

it('makes each orb of the lowest line the next humour, and leaves the others alone', () => {
  const state = reading({ pattern: [reads] });
  // Ember to tide, tide to moss, moss to ember. The row at the foot has too few to be a line.
  const events = shoot(state, orb('gilt'), at(3, 0));
  expect(traits(events)).toHaveLength(1);
  expect([0, 1, 2, 3].map((row) => line(state, row))).toEqual(['0ttttmmm', 'gttteme', '.emt...m', 'gt.....']);
});

it('reads two once it is hurt, and keeps what is wrong with an orb', () => {
  const state = reading({ pattern: [waits], phases: [{ belowHealth: 0.6, pattern: [reads] }, { belowHealth: 0.1, pattern: [waits] }] }, 50);
  state.enemies[0].phase = 1;
  state.enemies[0].intent = reads;
  state.enemies[0].countdown = 1;
  state.rows[1][1] = { kind: 'orb', humour: 'tide', mod: 'chained' };
  shoot(state, orb('gilt'), at(3, 0));
  expect([line(state, 1), line(state, 2)]).toEqual(['emmmtet', '.emt...m']);
  expect(cellAt(state.rows, at(1, 1))).toEqual({ kind: 'orb', humour: 'moss', mod: 'chained' });
});

it('does nothing when it recolours in the ordinary way', () => {
  expect(kinds(shoot(reading({ pattern: [{ ...reads, amount: 2 }] }), orb('gilt'), at(3, 0)))).not.toContain('trait');
});

it('puts out the lights in its last phase, but for what touches it, and again when it acts', () => {
  const phases = [{ belowHealth: 0.5, pattern: [{ ...waits, windup: 2 }] }];
  const state = reading({ pattern: [waits], phases }, 50);
  const fogged = () => state.rows.flatMap((row, r) => row.flatMap((c, col) => (c?.kind === 'orb' && c.mod === 'fog' ? [`${r},${col}`] : [])));
  // The one below its edge: the strike is what takes it into the phase.
  state.rows[1][0] = null;
  state.rows[2][1] = null;
  const entered = shoot(state, orb('gilt'), at(1, 0));
  expect(eventOf(entered, 'phase')).toBeDefined();
  expect(traits(entered)).toHaveLength(1);
  const all = state.rows.flat().filter((c) => c?.kind === 'orb').length;
  // Beside it hang the shot and the first of the ceiling.
  expect(fogged()).toHaveLength(all - 2);
  expect(fogged()).not.toContain('0,1');

  // What is shot in is there to be seen, until it next acts.
  shoot(state, orb('gilt'), at(3, 0));
  const last = cellAt(state.rows, at(3, 0));
  expect(state.enemies[0].countdown).toBe(2);
  expect(last).toEqual({ kind: 'orb', humour: 'gilt', mod: 'fog' });
});

it('takes the clot back up a row when parried, if it has been pressed', () => {
  const parried = (pressed: number) => {
    const state = reading({ pattern: [{ ...waits, windup: 2 }], poise: 1 });
    state.rows[1][0] = null;
    state.rows[2][1] = null;
    state.enemies[0].countdown = 1;
    state.pressed = pressed;
    state.scroll = -pressed;
    const events = shoot(state, orb('gilt'), at(1, 0));
    expect(kinds(events)).toContain('stagger');
    return { left: state.pressed, moved: events.flatMap((e) => (e.kind === 'scroll' ? [e.reason] : [])) };
  };
  expect(parried(2)).toEqual({ left: 1, moved: ['pushback'] });
  expect(parried(0)).toEqual({ left: 0, moved: [] });
});
