import { expect, it } from 'vitest';
import { begin, foe, orb, rowsOf, shoot } from '../test-kit';

it('mends everyone hurt within its reach, once each, and nobody past it', () => {
  const root = foe({ traits: ['sap'], aura: { reach: 2.5, harm: 1 }, pattern: [{ kind: 'mend', amount: 10, windup: 1 }] });
  const other = foe({ health: 100 });
  const rows = rowsOf('.0.t...e', '.......');
  const at = (col: number) => ({ row: 0, col });
  for (const [id, col] of [[1, 2], [2, 0], [3, 6]]) rows[0][col] = { kind: 'enemy', id };
  const state = begin(rows, { enemies: [{ def: root, at: at(1) }, ...[2, 0, 6].map((col) => ({ def: other, at: at(col) }))], missLimit: 99 });
  [1000, 40, 95, 90].forEach((health, id) => (state.enemies[id].health = health));
  const events = shoot(state, orb('gilt'), { row: 1, col: 3 });
  const mended = events.flatMap((e) => (e.kind === 'act' && e.enemy === 0 ? [e.mended] : []));
  // The worst off by the mending itself, then what the rest are short of.
  expect(mended).toEqual([{ enemy: 1, amount: 10, health: 50 }, { enemy: 2, amount: 5, health: 100 }]);
  expect(state.enemies.map((e) => e.health)).toEqual([1000, 50, 100, 90]);
});
