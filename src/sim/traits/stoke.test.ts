import { expect, it } from 'vitest';
import { begin, eventOf, foe, orb, rowsOf, shoot } from '../test-kit';

/** The bellows at 0,1, and another beside it or five orbs away. */
const lofts = (col: number, countdown: number) => {
  const slow = foe({ pattern: [{ kind: 'strike', amount: 7, windup: 9 }] });
  const bellows = foe({ traits: ['stoke'], aura: { reach: 2.6, harm: 1 }, pattern: [{ kind: 'shroud', amount: 1, windup: 2 }] });
  const rows = rowsOf('t0tmmgg.', '.......');
  rows[0][col] = { kind: 'enemy', id: 1 };
  const state = begin(rows, { enemies: [{ def: bellows, at: { row: 0, col: 1 } }, { def: slow, at: { row: 0, col } }], missLimit: 99 });
  state.enemies[0].countdown = 1;
  state.enemies[1].countdown = countdown;
  return { state, events: shoot(state, orb('ember'), { row: 1, col: 4 }) };
};

it('brings whoever is near it a turn closer to acting', () => {
  const { state, events } = lofts(2, 5);
  expect(eventOf(events, 'trait')?.trait).toBe('stoke');
  // One for the turn, and one for the bellows.
  expect(state.enemies[1].countdown).toBe(3);
  // Only as it acts.
  shoot(state, orb('ember'), { row: 1, col: 2 });
  expect(state.enemies[1].countdown).toBe(2);
});

it('never makes anything act unannounced, and does not reach far', () => {
  const near = lofts(2, 2);
  expect(near.state.enemies[1].countdown).toBe(1);
  expect(eventOf(near.events, 'trait')).toBeUndefined();
  expect(eventOf(near.events, 'wound')).toBeUndefined();
  expect(lofts(6, 5).state.enemies[1].countdown).toBe(4);
});
