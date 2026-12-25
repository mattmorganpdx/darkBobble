// What is remembered of every descent, and from one Vigil to the next (GDD §6.4).
import { LIFETIME_CAP } from '../data/tuning-character';
import type { GameState, OriginId, Reached, RecordKind, Records } from './types';

export const NO_RECORDS: Records = { deepest: {}, fromTop: 0, turns: 0, before: { vigils: 0, motes: 0, deaths: 0, cycles: 0 } };

/** The deeper, and of two as deep, the one that began higher up. */
export const isDeeper = (a: Reached, b: Reached | undefined): boolean => !b || a.floor > b.floor || (a.floor === b.floor && a.began < b.began);

/** Measures the run under way against the records, now that it has stood on this floor. `kinds` are those it broke. */
export function measured({ records, character, well }: GameState, floor: number): { records: Records; kinds: RecordKind[] } {
  if (!well.run) return { records, kinds: [] };
  const { began, turns } = well.run;
  const reached: Reached = { floor, began };
  const kinds: RecordKind[] = [];
  const next: Records = { ...records };
  if (isDeeper(reached, records.deepest[character.origin])) {
    next.deepest = { ...records.deepest, [character.origin]: reached };
    kinds.push('deepest');
  }
  if (began === 0 && floor > records.fromTop) {
    next.fromTop = floor;
    kinds.push('fromTop');
  }
  if (turns > records.turns) {
    next.turns = turns;
    kinds.push('turns');
  }
  return { records: next, kinds };
}

/** The deepest as any origin, and which. `null` if nobody has been down. */
export function deepestOf({ deepest }: Records): (Reached & { origin: OriginId }) | null {
  const all = (Object.entries(deepest) as Array<[OriginId, Reached]>).map(([origin, reached]) => ({ origin, ...reached }));
  return all.reduce<(Reached & { origin: OriginId }) | null>((best, one) => (isDeeper(one, best ?? undefined) ? one : best), null);
}

/** What this Vigil and all before it come to. Motes stop where the counter does. */
export function inAll({ records: { before }, character, tally, cycle }: GameState): Records['before'] {
  return {
    vigils: before.vigils + 1,
    motes: Math.min(LIFETIME_CAP, before.motes + character.lifetimeMotes),
    deaths: before.deaths + tally.deaths,
    cycles: before.cycles + cycle - 1,
  };
}

/** The records for a Vigil that takes the place of this one. */
export const handedOn = (state: GameState): Records => ({ ...state.records, before: inAll(state) });
