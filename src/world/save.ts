// One save in anything shaped like `localStorage`. A save that cannot be read is set aside, never thrown away.

import { AREAS } from '../data/areas';
import { CHARMS } from '../data/charms';
import { ORIGINS } from '../data/origins';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { GOODS, STATS, type GameState } from './types';

export const SAVE_KEY = 'ashen-vigil:save';
export const BACKUP_KEY = 'ashen-vigil:save:unreadable';
export const SAVE_VERSION = 3;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type Raw = Record<string, unknown>;

/** `MIGRATIONS[n]` turns a version n save into version n + 1. */
const MIGRATIONS: Record<number, (old: Raw) => Raw> = {
  // Version 0 is the shape in the design issue: no battle seed, no way back, no record of Lanterns lit.
  0: (old) => ({ ...old, seed: 0, attempts: 0, from: null, kindled: [old.lastLantern] }),
  // Version 1 had no gear: everyone was a Lampwright with a Censer-sling and empty pockets.
  1: (old) => ({
    ...old,
    character: isRecord(old.character) && {
      ...old.character,
      sling: { id: 'censer-sling', plus: 0 },
      slings: [],
      rites: [],
      equippedRites: [],
      charms: [],
      equippedCharms: [],
      charmSlots: 2,
      inventory: { shards: 0, keys: 0, pitch: 0, cure: 0, wick: 0 },
    },
    opened: [],
    lockedChests: [],
    sold: {},
    battle: isRecord(old.battle)
      ? {
          ...old.battle,
          ...(isRecord(old.battle.loadout) && {
            loadout: { ...old.battle.loadout, sling: { id: 'censer-sling', shot: 'plain', pressWeight: 1 }, rites: [], chargeRate: 1, perks: [] },
          }),
          charge: 0,
          chargeMax: 0,
          boons: { still: 0, ward: 0, mend: 0, pitch: 0 },
          mendAmount: 0,
          items: { pitch: 0, cure: 0, wick: 0 },
          loot: [],
          spent: [],
        }
      : old.battle,
  }),
  // Version 2 counted neither deaths nor turns, and gave no hints.
  2: (old) => ({ ...old, tally: { deaths: 0, turns: 0 }, hints: { on: true, seen: [] } }),
};

/** Brings a parsed save up to the current version, or returns `null` if that cannot be done. */
export function migrate(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null;
  let save = raw;
  let version = typeof raw.version === 'number' ? raw.version : 0;
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return null;
    version++;
    save = { ...step(save), version };
  }
  return isGameState(save) ? save : null;
}

/** False if storage refused it (full, or blocked by the browser). */
export function save(state: GameState, storage: StorageLike): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** `null` if there is no save or it cannot be used. An unusable one is copied to `BACKUP_KEY` first. */
export function load(storage: StorageLike): GameState | null {
  let text: string | null = null;
  try {
    text = storage.getItem(SAVE_KEY);
    if (text === null) return null;
    const state = migrate(JSON.parse(text));
    if (state) return state;
  } catch {
    // Not JSON, or storage is blocked. Either way there is nothing to load.
  }
  if (text !== null) {
    try {
      storage.setItem(BACKUP_KEY, text);
    } catch {
      // No room for a backup. The original is still under SAVE_KEY.
    }
  }
  return null;
}

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');

const isIdOf = (table: object) => (v: unknown): boolean => typeof v === 'string' && Object.hasOwn(table, v);
const isSling = (v: unknown): boolean => isRecord(v) && isIdOf(SLINGS)(v.id) && isCount(v.plus);

/** What the character owns and wears. */
function isGear(c: Raw): boolean {
  const { sling, slings, rites, equippedRites, charms, equippedCharms, inventory } = c;
  return (
    isSling(sling) &&
    Array.isArray(slings) &&
    slings.every(isSling) &&
    [rites, equippedRites].every((ids) => Array.isArray(ids) && ids.every(isIdOf(RITES))) &&
    [charms, equippedCharms].every((ids) => Array.isArray(ids) && ids.every(isIdOf(CHARMS))) &&
    isCount(c.charmSlots) &&
    isRecord(inventory) &&
    GOODS.every((kind) => isCount(inventory[kind]))
  );
}

/** Enough to know the world code will not trip over it. A battle is only checked for being there or not. */
function isGameState(v: Raw): v is Raw & GameState {
  const { character, carried, remnant, battle } = v;
  if (v.version !== SAVE_VERSION || typeof v.area !== 'string' || !Object.hasOwn(AREAS, v.area)) return false;
  const nodes = AREAS[v.area].nodes;
  const isNode = (id: unknown): boolean => nodes.some((n) => n.id === id);
  const isLantern = (id: unknown): boolean => nodes.some((n) => n.id === id && n.kind === 'lantern');
  return (
    Number.isFinite(v.seed) &&
    isCount(v.attempts) &&
    isCount(v.cycle) &&
    isNode(v.at) &&
    (v.from === null || isNode(v.from)) &&
    isLantern(v.lastLantern) &&
    isStrings(v.kindled) &&
    isStrings(v.cleared) &&
    v.cleared.every(isNode) &&
    isStrings(v.shortcuts) &&
    isStrings(v.bossesSlain) &&
    isRecord(character) &&
    typeof character.origin === 'string' &&
    Object.hasOwn(ORIGINS, character.origin) &&
    [character.level, character.motes, character.lifetimeMotes, character.phialsMax].every(isCount) &&
    isRecord(character.stats) &&
    STATS.every((stat) => isCount((character.stats as Raw)[stat])) &&
    isGear(character) &&
    isStrings(v.opened) &&
    Array.isArray(v.lockedChests) &&
    v.lockedChests.every((chest) => isRecord(chest) && isIdOf(AREAS)(chest.area) && typeof chest.node === 'string' && isCount(chest.roll)) &&
    isRecord(v.sold) &&
    Object.values(v.sold).every(isCount) &&
    isRecord(v.tally) &&
    [v.tally.deaths, v.tally.turns].every(isCount) &&
    isRecord(v.hints) &&
    typeof v.hints.on === 'boolean' &&
    isStrings(v.hints.seen) &&
    isRecord(carried) &&
    [carried.health, carried.phials, carried.curse].every(isCount) &&
    (remnant === null ||
      (isRecord(remnant) && typeof remnant.area === 'string' && typeof remnant.node === 'string' && isCount(remnant.motes))) &&
    (battle === null || isRecord(battle))
  );
}
