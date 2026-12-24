import { expect, it } from 'vitest';
import { begin, foe, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent, EnemyAction } from '../types';

const waiting = (windup: number): string => foe({ pattern: [{ kind: 'strike', amount: 1, windup }] });
function hall(call: EnemyAction, windups: [number, number]) {
  const crier = foe({ traits: ['fanfare'], pattern: [call, { kind: 'press', amount: 1, windup: 9 }] });
  const rows = rowsOf('0tm1mt.m');
  rows[0][7] = { kind: 'enemy', id: 2 };
  // One before it in the list and one after.
  return begin(rows, { enemies: [{ def: waiting(windups[0]), at: { row: 0, col: 0 } }, { def: crier, at: { row: 0, col: 3 } }, { def: waiting(windups[1]), at: { row: 0, col: 7 } }], missLimit: 99 });
}
const acted = (events: BattleEvent[]): number[] => events.flatMap((e) => (e.kind === 'act' ? [e.enemy] : []));
const countdowns = (state: ReturnType<typeof begin>): number[] => state.enemies.map((e) => e.countdown);

it('has every other Gloam act a turn sooner, but never before their last count is seen', () => {
  const state = hall({ kind: 'recolour', amount: 0, windup: 1 }, [5, 2]);
  const events = shoot(state, orb('gilt'), { row: 1, col: 4 });
  expect(acted(events)).toEqual([1]);
  expect(countdowns(state)).toEqual([3, 9, 1]);
  const last = events.findIndex((e) => e.kind === 'trait');
  expect(events.slice(last).flatMap((e) => (e.kind === 'intent' ? [[e.enemy, e.countdown]] : []))).toEqual([[0, 3]]);
  expect(acted(shoot(state, orb('gilt'), { row: 1, col: 1 }))).toEqual([2]);
});

it('does so once for each call, and not for a real change of humours', () => {
  const state = hall({ kind: 'recolour', amount: 0, windup: 1 }, [9, 9]);
  shoot(state, orb('gilt'), { row: 1, col: 4 });
  shoot(state, orb('gilt'), { row: 1, col: 1 });
  expect(countdowns(state)).toEqual([6, 8, 6]);
  const other = hall({ kind: 'recolour', amount: 1, windup: 1 }, [9, 9]);
  shoot(other, orb('gilt'), { row: 1, col: 4 });
  expect(countdowns(other)).toEqual([8, 9, 8]);
});
