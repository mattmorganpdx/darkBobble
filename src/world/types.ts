// The world contract (GDD §5, §6): the character, the map and the run. All plain JSON, so a `GameState` is a save.

import type { BattleState, CarriedIn, ChamberDef, Goal, Humour, Loadout, Perk, RelicKind, RiteEffect, ShotKind } from '../sim/types';

export const STATS = ['vigor', 'might', 'finesse', 'insight', 'attunement', 'fortune'] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

/** In the order to offer them. What each is lives in `src/data/origins.ts`. */
export const ORIGIN_IDS = ['lampwright', 'bellfounder', 'glasscutter', 'votary', 'gleaner', 'wretch'] as const;
export type OriginId = (typeof ORIGIN_IDS)[number];

/** Things that are only counted. The last three are used in battle. */
export const GOODS = ['shards', 'keys', 'pitch', 'cure', 'wick'] as const;
export type Goods = (typeof GOODS)[number];
export type Inventory = Record<Goods, number>;

/** Anything that can be found, bought or sold. */
export type Item = { kind: 'sling' | 'rite' | 'charm'; id: string } | { kind: Goods; count: number };

export interface OwnedSling {
  id: string;
  /** Times reinforced, 0 to `MAX_PLUS`. */
  plus: number;
}

export interface Character {
  origin: OriginId;
  stats: Stats;
  /** Starts at 1 and goes up one per stat point bought. */
  level: number;
  /** Carried motes: spent on levels, dropped on death. */
  motes: number;
  /** Every mote ever freed. The game's score. */
  lifetimeMotes: number;
  phialsMax: number;
  /** The one in hand. */
  sling: OwnedSling;
  /** The others owned. The one in hand is not among them. */
  slings: OwnedSling[];
  /** Ids of every rite known, in the order learned. */
  rites: string[];
  /** The rites taken into battle, in slot order. No gaps, and no more than `riteSlots(character)`. */
  equippedRites: string[];
  /** Ids of every charm owned, worn or not. */
  charms: string[];
  /** The charms worn, in slot order. No gaps, and no more than `charmSlots`. */
  equippedCharms: string[];
  charmSlots: number;
  inventory: Inventory;
}

/** The fields of a loadout that are one number. */
export type LoadoutStat = { [K in keyof Loadout]: Loadout[K] extends number ? K : never }[keyof Loadout];

/**
 * What a charm or a sling does. A `stat` changes a number of the loadout as it is put together, so the whole game sees
 * it (max health at a Lantern, say): first every `times`, then every `add`. The rest are for the sim to work out in battle.
 */
export type GearPerk = Perk | { kind: 'stat'; stat: LoadoutStat; times?: number; add?: number };

/** How much of a stat goes into a sling's harm. `GRADE_WORTH` in `src/data/tuning-gear.ts` has the numbers. */
export type Grade = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

/** `src/data/slings.ts` */
export interface SlingDef {
  id: string;
  name: string;
  description: string;
  shot: ShotKind;
  /** What a turn that frees nothing adds to the miss count. */
  pressWeight: number;
  /** Harm at a stat of 10, as multiples of the Censer-sling's: `power` for orbs freed, `strike` for a direct hit. */
  power: number;
  strike: number;
  /** What each kind of harm grows with. */
  scaling: { power: Partial<Record<Stat, Grade>>; strike: Partial<Record<Stat, Grade>> };
  perks: GearPerk[];
  /** Shards for +1, +2 and so on. `MAX_PLUS` of them. */
  reinforce: number[];
  /** In motes, from a merchant. They pay less. */
  price: number;
}

/** `src/data/rites.ts` */
export interface RiteDef {
  id: string;
  name: string;
  description: string;
  /** Charge for each use. No more than `CHARGE_MAX`. */
  cost: number;
  effect: RiteEffect;
  /** Attunement needed to equip it. */
  attunement: number;
  price: number;
}

/** `src/data/charms.ts` */
export interface CharmDef {
  id: string;
  name: string;
  description: string;
  perks: GearPerk[];
  price: number;
}

/** `src/data/origins.ts` */
export interface OriginDef {
  name: string;
  description: string;
  stats: Stats;
  phials: number;
  /** What it starts with. Rites and charms start equipped. */
  kit: { sling: string; rites?: string[]; charms?: string[]; goods?: Partial<Inventory> };
}

/** One line of a loot table. `null` is nothing. Fortune makes nothing rarer. */
export interface LootEntry {
  weight: number;
  item: Item | null;
}
export interface AreaLoot {
  chest: LootEntry[];
  /** For any enemy without a table of its own. */
  slain: LootEntry[];
  /** By enemy def id. */
  named?: Record<string, LootEntry[]>;
}

/** Something a merchant sells. */
export interface Ware {
  /** Unique at its node. */
  id: string;
  item: Item;
  /** In motes. `priceOf(item)` if left out. */
  price?: number;
  /** How many there will ever be. No limit if left out. Gear can only be bought once whatever this says. */
  limit?: number;
}

/** How one stretch of a clot hangs. See `src/world/silhouette.ts`. */
export type ShapeKind = 'bulb' | 'pendant' | 'censer' | 'twins' | 'curtain';

/** Where the generator should put something. It takes the nearest cell that suits. */
export interface Placement {
  /** 0 is the ceiling, 1 the bottom of the clot. */
  depth: number;
  /** `pair` places two, mirrored. Enemies of more than one cell are always centred. */
  place: 'centre' | 'pair';
}

export interface ChamberParams {
  goal: Goal;
  /** 10 to 30. */
  rows: number;
  humours: Humour[];
  /** Drawn from at random, not twice running if there is a choice. */
  shapes: ShapeKind[];
  /** Share of the silhouette left standing after holes are knocked in it. */
  density: number;
  /** Typical orbs in a patch of one humour, before mirroring. */
  clump: number;
  /** Share of the clot that is stone. */
  stone: number;
  missLimit: number;
  enemies: Array<Placement & { def: string }>;
  /** `value` is motes for `motes`. A chest rolls its own and a lever needs none. */
  relics: Array<Placement & { relic: Exclude<RelicKind, 'remnant'>; value?: number }>;
}

interface NodeBase {
  id: string;
  name: string;
  /** Map position, 0 to 1 each way on a portrait map. y runs down. */
  x: number;
  y: number;
}
/** A node with a battle in it. */
export type ChamberNode = NodeBase & { chamber: ChamberParams } & (
    | { kind: 'chamber' | 'elite' | 'treasure'; /** A chest cut loose here stays shut until a key is used on it. */ locked?: boolean }
    | { kind: 'boss'; boss: string }
  );
/** `who` is the wanderer found there, by name. Nothing bars the way through any of these. */
export type AreaNode = ChamberNode | (NodeBase & { kind: 'lantern' }) | (NodeBase & { kind: 'merchant'; who: string; stock: Ware[] }) | (NodeBase & { kind: 'smith'; who: string });

/** Two node ids. Walked either way. */
export type Edge = [string, string];

export interface Shortcut {
  id: string;
  name: string;
  /** The chamber whose lever opens it. */
  lever: string;
  edges: Edge[];
}

export interface AreaDef {
  id: string;
  name: string;
  /** The Lantern a new arrival wakes at. */
  start: string;
  nodes: AreaNode[];
  edges: Edge[];
  shortcuts: Shortcut[];
  loot: AreaLoot;
}

export interface Carried {
  health: number;
  phials: number;
  /** 0 to 100. 100 is hollowed. */
  curse: number;
}

export interface Remnant {
  area: string;
  node: string;
  motes: number;
}

/** A chest cut loose in a chamber that needs a key. It lies there through rest and death. */
export interface LockedChest {
  area: string;
  node: string;
  /** From `LootRoll.roll`. */
  roll: number;
}

export interface GameState {
  version: number;
  /** Fixed for the save. With `attempts` it seeds each battle. */
  seed: number;
  attempts: number;
  character: Character;
  cycle: number;
  area: string;
  at: string;
  /** The node before `at`: the only way out of a chamber that is not cleared. */
  from: string | null;
  lastLantern: string;
  /** Lanterns rested at least once. */
  kindled: string[];
  cleared: string[];
  shortcuts: string[];
  /** Enemy def ids. */
  bossesSlain: string[];
  carried: Carried;
  remnant: Remnant | null;
  /** Chests and keys already had, as `<chamber id>:<chest or key>`. The relic hangs again after a rest, but is empty. */
  opened: string[];
  lockedChests: LockedChest[];
  /** How many of a ware have been bought, by `<area id>/<node id>/<ware id>`. */
  sold: Record<string, number>;
  /** Since the Vigil began. Turns count once their battle is over. */
  tally: { deaths: number; turns: number };
  /** First-time hints: whether to show them, and the ids of those already shown. */
  hints: { on: boolean; seen: string[] };
  /** The battle in progress. The app sets it after every turn; the world only clears it. */
  battle: BattleState | null;
}

/** Everything `BattleApi.start` needs, plus the state to save. */
export interface Entered {
  state: GameState;
  chamber: ChamberDef;
  loadout: Loadout;
  carried: CarriedIn;
  seed: number;
}
export interface Travelled {
  state: GameState;
  from: string;
  to: AreaNode;
}
export interface Finished {
  state: GameState;
  /** Motes added to the character, `reclaimed` included. */
  motes: number;
  /** Motes that came back from a remnant. */
  reclaimed: number;
  /** A shortcut opened for the first time. */
  opened: Shortcut | null;
  /** Def id of a boss slain. */
  slain: string | null;
  /** In the order found. */
  found: Found[];
  /** A chest was cut loose, and it is locked. See `unlock` in `src/world/gear.ts`. */
  locked: boolean;
}
/** Something gained from a chest, a key relic or the slain. */
export interface Found {
  source: 'chest' | 'key' | 'slain';
  /** For `slain`, the enemy's def id. */
  enemy?: string;
  item: Item;
  /** Set when `item` is gear already owned. These shards were given for it instead. */
  instead?: Item;
}
/** The way out by homeward wick. The chamber is as it was, and what was found in it stays there. */
export interface Retreated {
  state: GameState;
  /** Motes added to the character, `reclaimed` included. */
  motes: number;
  reclaimed: number;
  wokeAt: string;
}
export interface Rested {
  state: GameState;
  lantern: string;
  /** First rest at this Lantern. */
  kindled: boolean;
  healed: number;
  phials: number;
  curseLifted: number;
  /** Nodes whose Gloam have come back. */
  reset: string[];
}
export interface Died {
  state: GameState;
  /** What was left behind. `null` if there was nothing to leave. */
  remnant: Remnant | null;
  /** Motes in an older remnant, now gone for good. */
  lost: number;
  wokeAt: string;
}
export interface Raised {
  state: GameState;
  stat: Stat;
  cost: number;
}
/** Gear changed at a Lantern. */
export interface Equipped {
  state: GameState;
}
export interface Reinforced {
  state: GameState;
  sling: OwnedSling;
  /** In shards. */
  cost: number;
}
export interface Bought {
  state: GameState;
  item: Item;
  cost: number;
}
export interface Sold {
  state: GameState;
  item: Item;
  /** In motes. */
  gained: number;
}
export interface Unlocked {
  state: GameState;
  found: Found[];
}
/** A ware as it stands, for showing. */
export interface Offer {
  ware: Ware;
  price: number;
  /** `null` when there is no end of them. */
  left: number | null;
  /** Gear the character already has. */
  owned: boolean;
  /** Whether `buy` would allow it. */
  buyable: boolean;
}
