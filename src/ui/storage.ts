// Storage that never throws, and the options record. The save itself is `src/world/save.ts`.
import { readOptions, type Options } from '../core/options';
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

/** Has the browser promised to keep what is stored, however short of room it is? `null` if it does not say. */
export async function isKeptForGood(): Promise<boolean | null> {
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

let isAsked = false;

/** Asks for that promise, unless it has been given. Some browsers ask the player, so once is enough; others make up their own mind. */
export async function askToKeep(): Promise<void> {
  if (isAsked) return;
  isAsked = true;
  if ((await isKeptForGood()) === false) await navigator.storage.persist().catch(() => {});
}

export function loadOptions(storage: StorageLike): Options {
  try {
    return readOptions(JSON.parse(storage.getItem(OPTIONS_KEY) ?? 'null'));
  } catch {
    // Unreadable options are not worth more than the defaults.
    return readOptions(null);
  }
}

export function saveOptions(options: Options, storage: StorageLike): void {
  try {
    storage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // Full or blocked: they still hold until the page closes.
  }
}
