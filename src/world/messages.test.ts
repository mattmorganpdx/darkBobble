import { describe, expect, it } from 'vitest';
import { AREAS, WORDS } from '../data/areas';
import { chambersOf, EVERY_AREA } from '../testing/areas';
import { chamberFor } from './area';
import { marksIn, MOST_MARKS, read } from './messages';
import { newGame } from './run';

const CYCLES = Array.from({ length: 60 }, (_, i) => i + 1);

describe('scratched messages', () => {
  it.each(chambersOf(EVERY_AREA))('%s has none, one or two, on walls of their own, that belong there', (_, area, node) => {
    const counts = new Set<number>();
    for (const cycle of CYCLES) {
      const marks = marksIn(area.id, node, cycle);
      expect(marksIn(area.id, node, cycle)).toEqual(marks);
      counts.add(marks.length);
      expect(new Set(marks.map((m) => m.id)).size).toBe(marks.length);
      if (marks.length === 2) expect(marks[0].side).not.toBe(marks[1].side);
      for (const { id, text, height } of marks) {
        const message = WORDS[area.id].messages.find((m) => `${area.id}/${m.id}` === id)!;
        expect(message.text).toBe(text);
        expect(!message.at || message.at.includes(node)).toBe(true);
        expect(height >= 0 && height < 1).toBe(true);
      }
    }
    expect([...counts].sort()).toEqual([0, 1, 2]);
    expect(MOST_MARKS).toBe(2);
  });

  it('are not in the clot, nor anywhere there is no battle', () => {
    expect(marksIn('chapel', 'door-lantern', 1)).toEqual([]);
    expect(chamberFor(AREAS.chapel, 'nave', 1)).not.toHaveProperty('marks');
  });

  it('are remembered once read', () => {
    const state = newGame('lampwright', 1);
    const once = read(state, { id: 'chapel/neck-first' });
    expect(once.read).toEqual(['chapel/neck-first']);
    expect(read(once, { id: 'chapel/neck-first' })).toBe(once);
    expect(state.read).toEqual([]);
  });

  it('can be met somewhere in the first cycle of the Chapel, the true and the false', () => {
    const found = AREAS.chapel.nodes.flatMap((n) => marksIn('chapel', n.id, 1).map((m) => WORDS.chapel.messages.find(({ id }) => m.id.endsWith(`/${id}`))!));
    expect(found.some((m) => m.lie)).toBe(true);
    expect(found.some((m) => !m.lie)).toBe(true);
  });
});
