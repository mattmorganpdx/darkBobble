import { expect, it } from 'vitest';
import { begin, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent } from '../types';

const all = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) => events.filter((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);

it('puts up a shield while three others live, and takes it down the turn after one dies', () => {
  const mother = foe({ traits: ['brood'], rooted: true, health: 200 });
  const small = foe({ health: 5 });
  const rows = rowsOf('t.0..e.e', '.......');
  const at = (row: number, col: number) => ({ row, col });
  for (const [id, col] of [[1, 4], [2, 6]]) rows[0][col] = { kind: 'enemy', id };
  rows[0][3] = null;
  const state = begin(rows, { enemies: [{ def: mother, at: at(0, 2) }, { def: small, at: at(0, 4) }, { def: small, at: at(0, 6) }], loadout: { strike: 6, critChance: 0 }, missLimit: 99 });
  expect(kinds(shoot(state, orb('gilt'), at(1, 0)))).not.toContain('shield');
  expect(state.enemies[0].shielded).toBeUndefined();

  // A third is called.
  state.enemies.push({ ...structuredClone(state.enemies[1]), id: 3, cells: [at(0, 1)] });
  state.rows[0][1] = { kind: 'enemy', id: 3 };
  expect(all(shoot(state, orb('gilt'), at(2, 0)), 'shield')).toEqual([{ kind: 'shield', enemy: 0, up: true }]);

  // Struck behind it, she takes nothing, but the one beside her dies of the same shot, and that opens her.
  const events = shoot(state, orb('moss'), at(1, 1));
  expect(all(events, 'blocked')).toEqual([{ kind: 'blocked', enemy: 0, by: 'shield' }]);
  expect(all(events, 'slain').map((e) => e.enemy)).toEqual([3]);
  expect(all(events, 'shield')).toEqual([{ kind: 'shield', enemy: 0, up: false }]);
  expect(state.enemies[0]).toMatchObject({ health: 200 });
  expect(state.enemies[0].shielded).toBeUndefined();
  expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
});
