// One save in anything shaped like `localStorage`. A save that cannot be read is set aside, never thrown away.

import { sketchOf } from '../data/areas';
import { CHARMS } from '../data/charms';
import { FAR_IDS } from '../data/far';
import { OATH_RANKS, OATHS } from '../data/oaths';
import { ORIGINS } from '../data/origins';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { PHIAL_FROM } from '../data/tuning-spoils';
import { earned, give, topped } from './gains';
import { NO_DEEDS } from './oaths';
import { WELL } from './place';
import { GOODS, STATS, type Carried, type Character, type GameState } from './types';

export const SAVE_KEY = 'ashen-vigil:save';
export const BACKUP_KEY = 'ashen-vigil:save:unreadable';
/** Where builds up to save version 3 kept how often each keeper had been called on, as `{ seed, times }`. */
export const VISITS_KEY = 'ashen-vigil:visits';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type Raw = Record<string, unknown>;

/** To the first version with oaths: nobody has sworn to anything, and nothing has been counted. */
const withOaths = (old: Raw): Raw => ({
  ...old,
  character: isRecord(old.character) && { ...old.character, oath: null, oaths: {} },
  deeds: NO_DEEDS,
});

/** To the first version with lees: nobody has any. */
const withLees = (old: Raw): Raw => ({
  ...old,
  character: isRecord(old.character) && { ...old.character, inventory: isRecord(old.character.inventory) && { ...old.character.inventory, lees: 0 } },
});

/**
 * To the first version where some places give a phial, or room for a charm, for good. Whoever is past one of them has what it
 * gives, and the phials are full. A battle that is on keeps what it was begun with.
 */
function withGains(old: Raw): Raw {
  const { character, cycle, progress, well, carried } = old;
  // Then it is no save, which is for `isGameState` to say.
  if (!isRecord(character) || !isRecord(progress) || !Object.entries(progress).every(isProgress) || !isWell(well) || !isCarried(carried) || !isIdOf(ORIGINS)(character.origin)) return old;
  const { lit, run } = well;
  const had = earned(Number(cycle), progress as GameState['progress']);
  // A Lantern under a floor is lit by beating its warden. The records may be those of somebody else, in a Vigil before this one.
  if (lit >= PHIAL_FROM) had.push({ gain: 'phial', from: WELL });
  const gains = had.map(({ gain }) => gain);
  const fill = (what: Carried): Carried => topped(what, gains);
  return {
    ...old,
    character: had.reduce((c, { gain, from }) => give(c, gain, from), { ...character, once: [] } as unknown as Character),
    carried: fill(carried),
    well: { ...well, run: run && { ...run, outside: fill(run.outside) } },
  };
}

/** `MIGRATIONS[n]` turns a version n save into version n + 1. `visits` is what was under `VISITS_KEY`, parsed. */
const MIGRATIONS: Record<number, (old: Raw, visits: unknown) => Raw> = {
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
  // Version 3 knew of one area at a time, and of nobody.
  3: ({ kindled, cleared, shortcuts, bossesSlain, opened, ...old }, visits) => ({
    ...old,
    progress: {
      [String(old.area)]: {
        kindled,
        cleared,
        shortcuts,
        slain: bossesSlain,
        // They were by chamber id, `<area>/<node>/<cycle>:<what>`.
        opened: isStrings(opened) ? opened.map((id) => id.replace(/^[^/]*\/(.*)\/\d+:/, '$1:')) : opened,
      },
    },
    met: metBefore(old.seed, visits),
    read: [],
    battle: isRecord(old.battle) ? { ...old.battle, scale: { health: 1, harm: 1, guard: 1, motes: 1 } } : old.battle,
  }),
  // Version 4 had no Deepwell, and forgot each Vigil when the next began.
  4: (old) => ({ ...old, well: { dug: 0, lit: 0, run: null }, records: { deepest: {}, fromTop: 0, turns: 0, before: { vigils: 0, motes: 0, deaths: 0, cycles: 0 } } }),
  5: withOaths,
  6: withLees,
  7: withGains,
};
/** What this build writes: one past the last there is a way up from. */
export const SAVE_VERSION = Object.keys(MIGRATIONS).length;

/** The visits kept beside an older save, if they are of the same Vigil. */
function metBefore(seed: unknown, visits: unknown): GameState['met'] {
  if (!isRecord(visits) || visits.seed !== seed || !isRecord(visits.times)) return {};
  const times = Object.entries(visits.times).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && (entry[1] as number) > 0);
  return Object.fromEntries(times.map(([who, n]) => [who, { visits: n, stage: 0, here: 0, given: false }]));
}

/** Brings a parsed save up to the current version, or returns `null` if that cannot be done. */
export function migrate(raw: unknown, visits: unknown = null): GameState | null {
  if (!isRecord(raw)) return null;
  let save = raw;
  let version = typeof raw.version === 'number' ? raw.version : 0;
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return null;
    version++;
    save = { ...step(save, visits), version };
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
    const state = migrate(JSON.parse(text), visitsIn(storage));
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

function visitsIn(storage: StorageLike): unknown {
  try {
    return JSON.parse(storage.getItem(VISITS_KEY) ?? 'null');
  } catch {
    // They greet you as a stranger.
    return null;
  }
}

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');

const isIdOf = (table: object) => (v: unknown): boolean => typeof v === 'string' && Object.hasOwn(table, v);
/** Or of something at the far end of the game, which may not be loaded yet. */
const isGearOf = (table: object, far: string[]) => (v: unknown): boolean => isIdOf(table)(v) || far.includes(v as string);
const isSling = (v: unknown): boolean => isRecord(v) && isGearOf(SLINGS, FAR_IDS.slings)(v.id) && isCount(v.plus) && (v.infused === undefined || FAR_IDS.infusions.includes(v.infused as string));

/** What the character owns and wears. */
function isGear(c: Raw): boolean {
  const { sling, slings, rites, equippedRites, charms, equippedCharms, inventory } = c;
  return (
    isSling(sling) &&
    Array.isArray(slings) &&
    slings.every(isSling) &&
    [rites, equippedRites].every((ids) => Array.isArray(ids) && ids.every(isGearOf(RITES, FAR_IDS.rites))) &&
    [charms, equippedCharms].every((ids) => Array.isArray(ids) && ids.every(isGearOf(CHARMS, FAR_IDS.charms))) &&
    isCount(c.charmSlots) &&
    isStrings(c.once) &&
    isRecord(inventory) &&
    GOODS.every((kind) => isCount(inventory[kind]))
  );
}

const isCounts = (v: unknown): boolean => isRecord(v) && Object.values(v).every(isCount);
/** An oath this build does not have is let be, unless it is the one sworn. */
function isOaths({ oath, oaths }: Raw): boolean {
  if (!isRecord(oaths) || !Object.values(oaths).every((kept) => isRecord(kept) && isCount(kept.rank) && kept.rank <= OATH_RANKS && isCounts(kept.counts))) return false;
  return oath === null || (isIdOf(OATHS)(oath) && isIdOf(oaths)(oath));
}

/** An area this build does not have is let be: it is in no list and on no map until it is back. */
const isProgress = ([id, v]: [string, unknown]): boolean =>
  isRecord(v) &&
  [v.kindled, v.cleared, v.shortcuts, v.slain, v.opened].every(isStrings) &&
  (v.cleared as string[]).every((node) => sketchOf(id)?.nodes.some((n) => n.id === node) ?? true);
const isAcquaintance = (v: unknown): boolean => isRecord(v) && [v.visits, v.stage, v.here].every(isCount) && typeof v.given === 'boolean';

const isReached = (v: unknown): boolean => isRecord(v) && [v.floor, v.began].every(isCount);
const isRecords = (v: unknown): boolean =>
  isRecord(v) && isRecord(v.deepest) && Object.entries(v.deepest).every(([origin, reached]) => isIdOf(ORIGINS)(origin) && isReached(reached)) && [v.fromTop, v.turns].every(isCount) && isRecord(v.before) && [v.before.vigils, v.before.motes, v.before.deaths, v.before.cycles].every(isCount);

const isCarried = (v: unknown): v is Carried => isRecord(v) && [v.health, v.phials, v.curse].every(isCount);
const isRun = (v: unknown): boolean => isRecord(v) && Number.isFinite(v.seed) && [v.level, v.began, v.cleared, v.turns].every(isCount) && isCarried(v.outside);
const isWell = (v: unknown): v is GameState['well'] => isRecord(v) && [v.dug, v.lit].every(isCount) && (v.run === null || isRun(v.run));

/** Enough to know the world code will not trip over it. A battle is only checked for being there or not. */
function isGameState(v: Raw): v is Raw & GameState {
  const { character, carried, remnant, battle } = v;
  // The area may not be loaded yet, which is no fault of the save's.
  const nodes = typeof v.area === 'string' ? sketchOf(v.area)?.nodes : undefined;
  if (v.version !== SAVE_VERSION || !nodes) return false;
  const isNode = (id: unknown): boolean => nodes.some((n) => n.id === id);
  const isLantern = (id: unknown): boolean => nodes.some((n) => n.id === id && n.kind === 'lantern');
  return (
    Number.isFinite(v.seed) &&
    isCount(v.attempts) &&
    isCount(v.cycle) &&
    isNode(v.at) &&
    (v.from === null || isNode(v.from)) &&
    isLantern(v.lastLantern) &&
    isRecord(v.progress) &&
    Object.entries(v.progress).every(isProgress) &&
    isRecord(v.met) &&
    Object.values(v.met).every(isAcquaintance) &&
    isStrings(v.read) &&
    isRecord(character) &&
    typeof character.origin === 'string' &&
    Object.hasOwn(ORIGINS, character.origin) &&
    [character.level, character.motes, character.lifetimeMotes, character.phialsMax].every(isCount) &&
    isRecord(character.stats) &&
    STATS.every((stat) => isCount((character.stats as Raw)[stat])) &&
    isGear(character) &&
    isOaths(character) &&
    Array.isArray(v.lockedChests) &&
    v.lockedChests.every((chest) => isRecord(chest) && typeof chest.area === 'string' && sketchOf(chest.area) !== undefined && typeof chest.node === 'string' && isCount(chest.roll)) &&
    isRecord(v.sold) &&
    Object.values(v.sold).every(isCount) &&
    isRecord(v.tally) &&
    [v.tally.deaths, v.tally.turns].every(isCount) &&
    isRecord(v.deeds) &&
    Object.keys(NO_DEEDS).every((deed) => isCount((v.deeds as Raw)[deed])) &&
    isRecord(v.hints) &&
    typeof v.hints.on === 'boolean' &&
    isStrings(v.hints.seen) &&
    isCarried(carried) &&
    isWell(v.well) &&
    isRecords(v.records) &&
    (remnant === null ||
      (isRecord(remnant) && typeof remnant.area === 'string' && typeof remnant.node === 'string' && isCount(remnant.motes))) &&
    (battle === null || isRecord(battle))
  );
}
