import { expect, it } from 'vitest';
import { cellAt } from '../grid';
import { begin, eventOf, foe, orb, rowsOf, shoot } from '../test-kit';

const pouring = (countdown: number) => {
  const def = foe({ traits: ['pour'], rooted: true, health: 9000, pattern: [{ kind: 'petrify', amount: 0, windup: 3 }] });
  const state = begin(rowsOf('0ttmmgee', '....mm.', '.....t..'), { enemies: [{ def, at: { row: 0, col: 0 } }], missLimit: 99 });
  state.enemies[0].countdown = countdown;
  return { state, events: shoot(state, orb('moss'), { row: 1, col: 3 }) };
};

it('fills the holes made on the turn it pours, but not the ceiling', () => {
  const { state, events } = pouring(1);
  const poured = eventOf(events, 'trait')!;
  expect(poured.trait).toBe('pour');
  expect(poured.cells.every(({ at, cell }) => at.row > 0 && cell?.kind === 'stone')).toBe(true);
  expect(poured.cells.length).toBeGreaterThan(0);
  expect(cellAt(state.rows, { row: 0, col: 3 })).toBeNull();
  expect(state.rows.flat().filter((c) => c?.kind === 'stone')).toHaveLength(poured.cells.length);
});

it('leaves the holes made on any other turn', () => {
  const { state, events } = pouring(2);
  expect(eventOf(events, 'pop')).toBeDefined();
  expect(eventOf(events, 'trait')).toBeUndefined();
  expect(state.rows.flat().some((c) => c?.kind === 'stone')).toBe(false);
});

it('does not wall itself in', () => {
  const def = foe({ traits: ['pour'], rooted: true, health: 9000, pattern: [{ kind: 'petrify', amount: 0, windup: 1 }] });
  const state = begin(rowsOf('gg0gg.tt', '.mm....'), { enemies: [{ def, at: { row: 0, col: 2 } }], missLimit: 99 });
  const events = shoot(state, orb('moss'), { row: 1, col: 3 });
  expect(eventOf(events, 'pop')?.cells).toHaveLength(3);
  // Of the three, only the one that does not touch it.
  expect(eventOf(events, 'trait')!.cells.map((c) => c.at)).toEqual([{ row: 1, col: 3 }]);
});
