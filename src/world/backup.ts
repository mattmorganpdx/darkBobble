// A save as text that can be kept anywhere and brought back: in a file, or pasted. Nothing here is loaded until it is asked for.
//
//   ashen-vigil 1 <checksum> <the save as JSON, in base64>
//
// Base64 because what people paste text into changes quotes and dashes, and a checksum because it also cuts text short.
import { migrate, save, SAVE_KEY, SAVE_VERSION, type StorageLike } from './save';
import type { GameState } from './types';

const NAME = 'ashen-vigil';
/** Of the wrapping, not of the save in it. */
const FORMAT = 1;
/** The Vigil that was there before the last one was brought in. */
export const ASIDE_KEY = 'ashen-vigil:save:aside';
/** Far more than any save, in characters. */
export const BACKUP_MOST = 2_000_000;

/** Why a text is not a save that can be played. */
export type Refusal = 'empty' | 'foreign' | 'damaged' | 'newer' | 'unusable';
export type Backup = { state: GameState } | { why: Refusal };

export function exportSave(state: GameState): string {
  let bytes = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(state))) bytes += String.fromCharCode(byte);
  const body = btoa(bytes);
  return `${NAME} ${FORMAT} ${checksum(body)} ${body}`;
}

/** Reads a backup, bringing it up from an older version if need be. A save as bare JSON will do too. It changes nothing. */
export function readBackup(text: string): Backup {
  // Some editors begin a file with a mark of their own.
  const given = text.replace(/^\uFEFF/, '').trim();
  if (given === '') return { why: 'empty' };
  if (given.length > BACKUP_MOST) return { why: 'foreign' };
  if (given.startsWith('{')) return readSave(given);
  // Lines may have been broken anywhere in the body.
  const [name, format, sum, ...body] = given.split(/\s+/);
  if (name.toLowerCase() !== NAME) return { why: 'foreign' };
  if (Number(format) > FORMAT) return { why: 'newer' };
  const whole = body.join('');
  if (Number(format) !== FORMAT || sum !== checksum(whole)) return { why: 'damaged' };
  try {
    return readSave(new TextDecoder().decode(Uint8Array.from(atob(whole), (c) => c.charCodeAt(0))));
  } catch {
    return { why: 'damaged' };
  }
}

function readSave(json: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { why: 'damaged' };
  }
  const version = (raw as { version?: unknown } | null)?.version;
  // Every save there has ever been says its version, and a file that does not is something else's.
  if (typeof version !== 'number') return { why: 'foreign' };
  if (version > SAVE_VERSION) return { why: 'newer' };
  try {
    const state = migrate(raw);
    return state ? { state } : { why: 'unusable' };
  } catch {
    return { why: 'unusable' };
  }
}

/**
 * Puts another Vigil in the place of the present one, which is set aside first. False if storage would not have both: then
 * the present one is still where it was.
 */
export function replaceSave(next: GameState, present: GameState | null, storage: StorageLike): boolean {
  try {
    const old = present ? JSON.stringify(present) : storage.getItem(SAVE_KEY);
    if (old !== null) storage.setItem(ASIDE_KEY, old);
  } catch {
    return false;
  }
  return save(next, storage);
}

/** The Vigil that was set aside, if there is one. */
export function setAside(storage: StorageLike): GameState | null {
  try {
    return migrate(JSON.parse(storage.getItem(ASIDE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** FNV-1a, in eight hex digits. */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
