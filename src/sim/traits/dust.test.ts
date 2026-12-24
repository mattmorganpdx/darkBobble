import { expect, it } from 'vitest';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { EnemyAction } from '../types';

const taints = (amount: number) => {
  const pattern: EnemyAction[] = [{ kind: 'taint', amount, windup: 1 }];
  const state = begin(rowsOf('tt0etemg', 'temtemt', '#.mFteg.', '.......'), { enemies: [{ def: foe({ traits: ['dust'], pattern }), at: { row: 0, col: 2 } }], missLimit: 99 });
  return { state, events: shoot(state, orb('gilt'), { row: 3, col: 6 }) };
};

it('curses the whole of the fullest row, and nothing else', () => {
  const { state, events } = taints(0);
  const cells = eventOf(events, 'trait')!.cells;
  expect(cells.map((c) => c.at)).toEqual([0, 1, 2, 3, 4, 5, 6].map((col) => ({ row: 1, col })));
  expect(cells[0].cell).toEqual({ kind: 'orb', humour: 'tide', mod: 'cursed' });
  expect(state.rows[1].every((c) => c?.kind === 'orb' && c.mod === 'cursed')).toBe(true);
  expect(state.rows.flat().filter((c) => c?.kind === 'orb' && c.mod === 'cursed')).toHaveLength(7);
});

it('only falls: a fuller row above it is left alone', () => {
  const def = foe({ traits: ['dust'], pattern: [{ kind: 'taint', amount: 0, windup: 1 }] });
  const state = begin(rowsOf('ttmmeett', 'mm0..ee', '.t....m.', '.......'), { enemies: [{ def, at: { row: 1, col: 2 } }], missLimit: 99 });
  const { cells } = eventOf(shoot(state, orb('gilt'), { row: 3, col: 6 }), 'trait')!;
  expect(cells.map((c) => c.at)).toEqual([0, 1, 5, 6].map((col) => ({ row: 1, col })));
});

it('leaves an ordinary taint as it is', () => expect(kinds(taints(1).events)).not.toContain('trait'));
