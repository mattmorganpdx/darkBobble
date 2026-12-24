import { expect, it } from 'vitest';
import { cellAt } from '../grid';
import { begin, foe, kinds, orb, rowsOf, shoot } from '../test-kit';

it('lets go of every orb touching it when parried, and is not hurt by them', () => {
  const def = foe({ traits: ['shed'], poise: 5, health: 100 });
  const parry = (countdown: number) => {
    const state = begin(rowsOf('tg0mg.tt', '.m.....'), { enemies: [{ def, at: { row: 0, col: 2 } }], loadout: { strike: 6, critChance: 0 } });
    state.enemies[0].countdown = countdown;
    return { state, events: shoot(state, orb('ember'), { row: 1, col: 2 }) };
  };
  const { state, events } = parry(1);
  expect(kinds(events)).toContain('stagger');
  for (const [row, col] of [[0, 1], [0, 3], [1, 1], [1, 2]]) expect(cellAt(state.rows, { row, col })).toBeNull();
  // The strike, and half again for the parry.
  expect(state.enemies[0].health).toBe(100 - 9);
  expect(kinds(parry(2).events)).not.toContain('pop');
});
