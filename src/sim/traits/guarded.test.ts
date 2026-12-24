import { expect, it } from 'vitest';
import { battle } from '../battle';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent } from '../types';

const wounds = (events: BattleEvent[]) => events.flatMap((e) => (e.kind === 'wound' ? [e.amount] : []));
/** It means to press, and is hit by one strike of 5 on this count. */
function struck(countdown: number, poise: number, cell = { row: 1, col: 1 }) {
  const def = foe({ traits: ['guarded'], poise, health: 100, pattern: [{ kind: 'press', amount: 1, windup: 9 }, { kind: 'strike', amount: 9, windup: 9 }] });
  const state = begin(rowsOf('tt0mm.tt', '.......'), { enemies: [{ def, at: { row: 0, col: 2 } }], loadout: { strike: 5, critChance: 0 }, missLimit: 99 });
  state.enemies[0].countdown = countdown;
  return { state, events: shoot(state, orb('ember'), cell) };
}

it('turns aside a blow on its last count that does not stagger it, and strikes besides what it meant to do', () => {
  const { state, events } = struck(1, 6);
  expect(eventOf(events, 'hurt')).toBeUndefined();
  expect(eventOf(events, 'trait')).toMatchObject({ trait: 'guarded', cells: [] });
  expect(events.flatMap((e) => (e.kind === 'act' ? [e.action.kind] : []))).toEqual(['press', 'strike']);
  expect(wounds(events)).toEqual([9]);
  expect(state.enemies[0].health).toBe(100);
});

it('is staggered by one that does, hurt as usual on any other count, and does not answer a shot elsewhere', () => {
  const parried = struck(1, 5);
  expect(kinds(parried.events)).toContain('stagger');
  expect(wounds(parried.events)).toEqual([]);
  const early = struck(2, 6);
  expect(early.state.enemies[0].health).toBe(95);
  expect(wounds(early.events)).toEqual([]);
  expect(wounds(struck(1, 6, { row: 1, col: 6 }).events)).toEqual([]);
});

it('forgets the blow if a rite stops it from answering', () => {
  const { state } = struck(3, 6);
  state.enemies[0].countdown = 1;
  state.boons = { ...state.boons, still: 1 };
  expect(wounds(shoot(state, orb('gilt'), { row: 1, col: 2 }))).toEqual([]);
  const next = battle.act(state, { kind: 'fire', angle: 1 });
  expect(eventOf(next, 'act')?.action.kind).toBe('press');
  expect(wounds(next)).toEqual([]);
});
