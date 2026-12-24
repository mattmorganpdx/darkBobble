import { describe, expect, it } from 'vitest';
import { cellAt } from '../grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleState, CellRef, EnemyAction, EnemyDef } from '../types';

const at = (row: number, col: number): CellRef => ({ row, col });
const wait: EnemyAction = { kind: 'strike', amount: 1, windup: 9 };
const mend: EnemyAction = { kind: 'mend', amount: 30, windup: 9 };
const twin = (def: Partial<EnemyDef> = {}): string => foe({ traits: ['twinned'], boss: true, rooted: true, health: 200, pattern: [mend, wait], ...def });
/** A shot at 1,3 touches both, one at 1,2 the first, and one at 1,4 the second. */
const CLOSE = rowsOf('...01...', '.......');
const pair = (def: Partial<EnemyDef> = {}, rows = CLOSE, [a, b] = [at(0, 3), at(0, 4)]): BattleState =>
  begin(structuredClone(rows), { goal: { kind: 'boss' }, enemies: [{ def: twin(def), at: a }, { def: twin(def), at: b }], loadout: { power: 10, strike: 5, critChance: 0 }, missLimit: 99 });
const healths = (state: BattleState): number[] => state.enemies.map((e) => e.health);

describe('the twins', () => {
  it('lose together what either loses, and only once', () => {
    const state = pair();
    const events = shoot(state, orb('ember'), at(1, 2));
    expect(healths(state)).toEqual([195, 195]);
    expect(kinds(events).filter((k) => k === 'hurt')).toHaveLength(2);
    // One of them hurt is no trouble to the other's mending.
    expect(state.enemies.map((e) => e.intent.kind)).toEqual(['mend', 'mend']);
  });

  it('drop the thread when both are hurt in one turn, but not in two', () => {
    const state = pair();
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(healths(state)).toEqual([190, 190]);
    expect(state.enemies.map((e) => e.intent.kind)).toEqual(['strike', 'strike']);
    expect(kinds(events)).toContain('trait');
    const apart = pair({}, rowsOf('0.tttt.1', '.......'), [at(0, 0), at(0, 7)]);
    shoot(apart, orb('ember'), at(1, 0));
    shoot(apart, orb('ember'), at(1, 6));
    expect(healths(apart)).toEqual([190, 190]);
    expect(apart.enemies.map((e) => e.intent.kind)).toEqual(['mend', 'mend']);
  });

  it('enter a phase together, and die together', () => {
    const state = pair({ health: 20, phases: [{ belowHealth: 0.8, pattern: [wait] }] });
    shoot(state, orb('ember'), at(1, 2));
    expect(state.enemies.map((e) => e.phase)).toEqual([1, 1]);
    shoot(state, orb('moss'), at(1, 4));
    const events = shoot(state, orb('gilt'), at(1, 3));
    expect(events.filter((e) => e.kind === 'slain')).toHaveLength(2);
    expect([state.phase, ...healths(state)]).toEqual(['won', 0, 0]);
  });

  it('mend together, and never act on the same turn', () => {
    const state = pair({ pattern: [{ ...mend, windup: 2 }] });
    state.enemies.forEach((e) => (e.health = 100));
    shoot(state, orb('gilt'), at(1, 2));
    expect(healths(state)).toEqual([95, 95]);
    expect(state.enemies.map((e) => e.countdown)).toEqual([1, 2]);
    const events = shoot(state, orb('moss'), at(1, 4));
    expect(healths(state)).toEqual([120, 120]);
    expect(events.filter((e) => e.kind === 'act').map((e) => e.kind === 'act' && e.mended?.enemy)).toEqual([0, 1]);
  });

  it('chain what they grow in their second phase, and step together in their third', () => {
    const phases = [0.9, 0.5].map((belowHealth) => ({ belowHealth, pattern: [{ kind: 'grow' as const, amount: 2, windup: 1 }] }));
    const rows = rowsOf('00tttt11', '0mmmmm1', '00....11');
    const shape = [{ dq: 0, dr: -1 }, { dq: 1, dr: -1 }, { dq: -1, dr: 1 }, { dq: 0, dr: 1 }];
    const state = pair({ phases, shape, pattern: [wait] }, rows, [at(1, 0), at(1, 6)]);
    const cols = (id: number): number[] => state.enemies[id].cells.map((c) => c.col);
    const go = (phase: number) => {
      state.enemies.forEach((e, i) => Object.assign(e, { phase, countdown: i ? 9 : 1, intent: phases[0].pattern[0] }));
      return shoot(state, orb('gilt'), at(2, 3));
    };
    const bound = go(1);
    const chained = eventOf(bound, 'trait')!.cells;
    expect(chained).toHaveLength(2);
    for (const { at: where } of chained) expect(cellAt(state.rows, where)).toMatchObject({ mod: 'chained' });
    expect(cols(0)).toEqual([0, 0, 1, 0, 1]);

    const before = structuredClone(state.rows);
    const act = () => (state.enemies.forEach((e, i) => Object.assign(e, { phase: 2, countdown: i ? 9 : 1, intent: wait })), shoot(state, orb('ember'), at(3, 3)));
    act();
    expect(cols(0)).toEqual([1, 1, 2, 1, 2]);
    // What was ahead of it has gone round behind.
    expect(cellAt(state.rows, at(0, 0))).toEqual(cellAt(before, at(0, 2)));
    expect(cellAt(state.rows, at(1, 0))).toEqual(cellAt(before, at(1, 1)));
  });

  it('stop where they touch', () => {
    const state = pair({ phases: [0.9, 0.5].map((belowHealth) => ({ belowHealth, pattern: [wait] })) });
    Object.assign(state.enemies[0], { phase: 2, countdown: 1 });
    expect(kinds(shoot(state, orb('gilt'), at(1, 2)))).not.toContain('trait');
    expect(state.enemies.map((e) => e.cells)).toEqual([[at(0, 3)], [at(0, 4)]]);
  });
});
