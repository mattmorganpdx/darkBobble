import { describe, expect, it } from 'vitest';
import { counter } from '../ui/words';
import { newGame } from './run';
import { NO_WELL } from './place';
import { deepestOf, handedOn, inAll, measured, NO_RECORDS } from './records';
import { load, save } from './save';
import type { GameState, Records } from './types';

const running = (began: number, turns: number, records: Records = NO_RECORDS): GameState => {
  const fresh = newGame('votary', 3);
  return { ...fresh, records, well: { ...NO_WELL, run: { seed: 1, level: 1, began, cleared: began, turns, outside: fresh.carried } } };
};

describe('records', () => {
  it('are of the deepest floor stood on, from wherever, as each origin', () => {
    const { records, kinds } = measured(running(20, 30), 24);
    expect(records).toEqual({ ...NO_RECORDS, deepest: { votary: { floor: 24, began: 20 } }, turns: 30 });
    expect(kinds).toEqual(['deepest', 'turns']);
    // As deep from higher up is better; from lower down it is worth nothing.
    expect(measured(running(10, 5, records), 24)).toMatchObject({ kinds: ['deepest'], records: { deepest: { votary: { floor: 24, began: 10 } } } });
    expect(measured(running(20, 5, records), 24)).toEqual({ kinds: [], records });
    expect(measured(running(0, 5, records), 9)).toMatchObject({ kinds: ['fromTop'], records: { fromTop: 9, deepest: records.deepest } });
  });

  it('know the deepest of all, and whose it was', () => {
    expect(deepestOf(NO_RECORDS)).toBeNull();
    expect(deepestOf({ ...NO_RECORDS, deepest: { wretch: { floor: 12, began: 5 }, votary: { floor: 12, began: 0 }, gleaner: { floor: 3, began: 0 } } })).toEqual({ origin: 'votary', floor: 12, began: 0 });
  });

  it('go on to the next Vigil, with what this one came to', () => {
    const fresh = newGame('votary', 3);
    const first: GameState = { ...fresh, cycle: 3, character: { ...fresh.character, lifetimeMotes: 700_000_000 }, tally: { deaths: 9, turns: 80 }, records: { ...NO_RECORDS, fromTop: 12 } };
    const second: GameState = { ...first, cycle: 1, tally: { deaths: 1, turns: 2 }, records: handedOn(first) };
    expect(second.records).toEqual({ ...NO_RECORDS, fromTop: 12, before: { vigils: 1, motes: 700_000_000, deaths: 9, cycles: 2 } });
    expect(inAll(second)).toEqual({ vigils: 2, motes: 999_999_999, deaths: 10, cycles: 2 });
    expect(handedOn({ ...second, records: handedOn(second) }).before.motes).toBe(999_999_999);
  });

  it('keep the counter at its stop, on the screen and in the save', () => {
    const data: Record<string, string> = {};
    const storage = { getItem: (key: string) => data[key] ?? null, setItem: (key: string, text: string) => void (data[key] = text) };
    const fresh = newGame('votary', 3);
    const full = { ...fresh, character: { ...fresh.character, lifetimeMotes: 999_999_999 }, records: { ...NO_RECORDS, before: { vigils: 4, motes: 999_999_999, deaths: 1, cycles: 0 } } };
    expect(save(full, storage)).toBe(true);
    expect(load(storage)).toEqual(full);
    expect(counter(load(storage)!.character.lifetimeMotes)).toBe('999 999 999');
  });
});
