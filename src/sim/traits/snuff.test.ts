import { expect, it } from 'vitest';
import { battle } from '../battle';
import { begin, eventOf, foe, orb, rowsOf, shoot } from '../test-kit';
import type { EnemyAction } from '../types';

const lit = (kind: EnemyAction['kind']) => begin(rowsOf('tmtm.mt0'), { enemies: [{ def: foe({ traits: ['snuff'], pattern: [{ kind, amount: 1, windup: 1 }, { kind: 'press', amount: 1, windup: 9 }] }), at: { row: 0, col: 7 } }], missLimit: 99 });

it('puts the guide out with its fog, until a shot has been thrown', () => {
  const state = lit('shroud');
  expect(state.snuffed).toBeUndefined();
  expect(eventOf(shoot(state, orb('gilt'), { row: 1, col: 0 }), 'trait')).toMatchObject({ trait: 'snuff', cells: [] });
  expect(state.snuffed).toBe(true);
  battle.act(state, { kind: 'swap' });
  expect(state.snuffed).toBe(true);
  shoot(state, orb('gilt'), { row: 1, col: 2 });
  expect(state).not.toHaveProperty('snuffed');
});

it('gives it back even if it is the last thing the shot does to it', () => {
  const state = lit('shroud');
  shoot(state, orb('gilt'), { row: 1, col: 0 });
  state.enemies[0].health = 1;
  shoot(state, orb('ember'), { row: 1, col: 6 });
  expect(state.enemies[0].health).toBe(0);
  expect(state).not.toHaveProperty('snuffed');
});

it('leaves it alone when it does anything else', () => {
  const state = lit('press');
  shoot(state, orb('gilt'), { row: 1, col: 0 });
  expect(state).not.toHaveProperty('snuffed');
});
