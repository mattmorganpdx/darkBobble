// Storage that never throws, and the options record. The save itself is `src/world/save.ts`.
import { DEFAULT_LEVELS, type Levels } from '../audio';
import type { StorageLike } from '../world/save';

export const OPTIONS_KEY = 'ashen-vigil:options';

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

/** Whether what is put in it is still there after a reload. */
export function isLasting(storage: StorageLike): boolean {
  try {
    return storage === localStorage;
  } catch {
    return false;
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
