// Storage that never throws, and the options record. The save itself is `src/world/save.ts`.
import { DEFAULT_LEVELS, type Levels } from '../audio';
import type { StorageLike } from '../world/save';

export const OPTIONS_KEY = 'ashen-vigil:options';
const VISITS_KEY = 'ashen-vigil:visits';

/** `localStorage`, or a stand-in that forgets when the browser blocks it. */
export function openStorage(): StorageLike {
  try {
    localStorage.getItem(OPTIONS_KEY);
    return localStorage;
  } catch {
    const kept = new Map<string, string>();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
  }
}

/**
 * How often each wanderer has been called on, this time included. It only chooses what they say, so it is kept beside
 * the save and not in it. `seed` tells one Vigil from another.
 */
export function visit(who: string, seed: number, storage: StorageLike): number {
  let times: Record<string, number> = {};
  try {
    const kept = JSON.parse(storage.getItem(VISITS_KEY) ?? 'null');
    if (kept?.seed === seed && typeof kept.times === 'object' && kept.times) times = kept.times;
    const before = Number.isInteger(times[who]) && times[who] > 0 ? times[who] : 0;
    times = { ...times, [who]: before + 1 };
    storage.setItem(VISITS_KEY, JSON.stringify({ seed, times }));
  } catch {
    // Unreadable or blocked: they greet you as a stranger.
  }
  return times[who] ?? 1;
}

export function forgetVisits(storage: StorageLike): void {
  try {
    storage.setItem(VISITS_KEY, 'null');
  } catch {
    // Blocked, and so nothing was kept.
  }
}

export interface Options {
  levels: Levels;
}

export function loadOptions(storage: StorageLike): Options {
  const levels = { ...DEFAULT_LEVELS };
  try {
    const saved = JSON.parse(storage.getItem(OPTIONS_KEY) ?? '{}')?.levels ?? {};
    for (const key of Object.keys(levels) as Array<keyof Levels>) {
      const value: unknown = saved[key];
      if (typeof value === 'number' && value >= 0 && value <= 1) levels[key] = value;
    }
  } catch {
    // Unreadable options are not worth more than the defaults.
  }
  return { levels };
}

export function saveOptions(options: Options, storage: StorageLike): void {
  try {
    storage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // Full or blocked: the levels still hold until the page closes.
  }
}
