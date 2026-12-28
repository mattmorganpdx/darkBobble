// The world contract (GDD §5, §6): the character, the map and the run. All plain JSON, so a `GameState` is a save.

import type { BattleState, CarriedIn, ChamberDef, EnemyDef, FightRules, Goal, Humour, Loadout, Perk, RelicKind, RiteEffect, Scale, ShotKind } from '../sim/types';

export const STATS = ['vigor', 'might', 'finesse', 'insight', 'attunement', 'fortune'] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

/** In the order to offer them. What each is lives in `src/data/origins.ts`. */
export const ORIGIN_IDS = ['lampwright', 'bellfounder', 'glasscutter', 'votary', 'gleaner', 'wretch'] as const;
export type OriginId = (typeof ORIGIN_IDS)[number];

/** What is given once to a character and is theirs for good, in every cycle: one phial more, or room to wear one charm more. */
export type Gain = 'phial' | 'slot';

/** Things that are only counted. The last three are used in battle. Lees come from the Deepwell alone. */
export const GOODS = ['shards', 'keys', 'lees', 'pitch', 'cure', 'wick'] as const;
export type Goods = (typeof GOODS)[number];
export type Inventory = Record<Goods, number>;

/** Anything that can be found, bought or sold. */
export type Item =
  /** `plus` is for one that is owned: times reinforced. */
  | { kind: 'sling'; id: string; plus?: number }
  | { kind: 'rite' | 'charm'; id: string }
  | { kind: Goods; count: number };

export interface OwnedSling {
  id: string;
  /** Times reinforced, 0 to `MAX_PLUS`. */
  plus: number;
  /** What has been worked into it, by id, if anything has (`INFUSIONS` in `src/data/far.ts`). */
  infused?: string;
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
  /** 2 to begin with, and up to `MAX_CHARM_SLOTS`. */
  charmSlots: number;
  /** The places that have given what they only give once: `<area id>/<node id>`, or `WELL` for the Deepwell. */
  once: string[];
  inventory: Inventory;
  /** The oath sworn, by id. It is a key of `oaths`. */
  oath: string | null;
  /** How far each oath ever sworn has been kept, by id. One set aside stays as it was. */
  oaths: Record<string, OathKept>;
}

/**
 * What a chamber is watched for while it is fought (`witness` in `src/world/oaths.ts`): plain counts of the battle's events,
 * all 0 as it begins.
 */
export interface Deeds {
  /** Orbs that fell, the most in one turn, and the turns in which `GREAT_DROP` or more did. */
  dropped: number;
  mostDropped: number;
  greatDrops: number;
  /** Gloam that died, and those of them that died of falling. */
  slain: number;
  felled: number;
  parries: number;
  rites: number;
  /** Gilt orbs matched or dropped, and the most in one turn. */
  gilt: number;
  mostGilt: number;
  /** Caches of motes cut loose. */
  caches: number;
  phials: number;
  /** Times struck. */
  wounds: number;
}

/** What an oath's tasks can ask for, and how each is added up. All but a `record` are counted under the oath, in chambers won. */
export const MEASURES = {
  dropped: 'sum',
  mostDropped: 'best',
  greatDrops: 'sum',
  felled: 'sum',
  slain: 'sum',
  parries: 'sum',
  /** In one chamber. */
  mostParries: 'best',
  rites: 'sum',
  mostRites: 'best',
  gilt: 'sum',
  mostGilt: 'best',
  caches: 'sum',
  /** Chambers with Gloam in them, won without being struck. */
  unhurt: 'sum',
  /** Chambers won without a phial, and bosses slain so. */
  dry: 'sum',
  dryBosses: 'sum',
  /** Chambers won with no more than `FAINT` of health left. */
  faint: 'sum',
  /** Chambers won when one more miss would have brought the Press down. */
  pressed: 'sum',
  /** Bosses slain with `BOSS_PARRIES` parries or more, and with `BOSS_RITES` rites or more. */
  parriedBosses: 'sum',
  riteBosses: 'sum',
  /** Chambers won in an area since the last rest in it. */
  mostUnrested: 'best',
  /** Times the Vigil has been turned. */
  cycles: 'sum',
  /** The deepest floor in `GameState.records`: whenever it was come to, and under whatever oath. */
  deepest: 'record',
} as const;
export type Measure = keyof typeof MEASURES;

export interface OathTask {
  measure: Measure;
  goal: number;
}

/** `src/data/oaths.ts` */
export interface OathDef {
  id: string;
  name: string;
  /** What is asked for each rank, from the first: a goal for each task. `OATH_RANKS` of them. */
  ranks: Array<Partial<Record<Measure, number>>>;
  /** What it does while it is sworn, at each rank from the first. Each takes the place of the last. */
  bonus: GearPerk[][];
  /** Given on coming to a rank, and to be had in no other way. */
  rewards: Array<{ rank: number; item: Extract<Item, { id: string }> }>;
}

export interface OathKept {
  /** 0 until the first is earned. It never goes down. */
  rank: number;
  /** Since it was first sworn, for as long as it has been. */
  counts: Partial<Record<Measure, number>>;
}

/** What has just come of keeping an oath. */
export interface OathNews {
  oath: string;
  /** The tasks finished, of those for the rank being worked at. */
  tasks: OathTask[];
  /** The rank come to, if it is a new one. */
  rank: number | null;
  /** Given for it. */
  found: Found[];
}

/** The fields of a loadout that are one number. */
export type LoadoutStat = { [K in keyof Loadout]: Loadout[K] extends number ? K : never }[keyof Loadout];

/**
 * What a charm or a sling does. A `stat` changes a number of the loadout as it is put together, so the whole game sees
 * it (max health at a Lantern, say): first every `times`, then every `add`. `luck` is for the world alone: it multiplies
 * `luckOf`, so finding nothing is that much rarer. The rest are for the sim to work out in battle.
 */
export type GearPerk = Perk | { kind: 'stat'; stat: LoadoutStat; times?: number; add?: number } | { kind: 'luck'; times: number };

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

/** One small thing worked into a sling that can be reinforced no further (`src/data/far-gear.ts`). */
export interface InfusionDef {
  id: string;
  name: string;
  description: string;
  perks: GearPerk[];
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
  /** In motes, in the first area's numbers (`priceScale` in `src/world/scale.ts`). `priceOf(item)` if left out. */
  price?: number;
  /** The first cycle it is for sale in. From the start, if left out. */
  cycle?: number;
  /** How many there will ever be. No limit if left out. Gear can only be bought once whatever this says. */
  limit?: number;
}

/** How one stretch of a clot hangs. See `src/world/silhouette.ts`. */
export type ShapeKind = 'bulb' | 'pendant' | 'censer' | 'twins' | 'curtain';

/** Where the generator should put something. It takes the nearest cell that suits. */
export interface Placement {
  /** 0 is the ceiling, 1 the bottom of the clot. */
  depth: number;
  /** `pair` places two, mirrored. Enemies of more than one cell are centred, unless they are to stand against one wall. */
  place: 'centre' | 'pair' | 'left' | 'right';
}

/**
 * How a clot hangs as a whole (`src/world/silhouette.ts`).
 * - `masses`: one mass of `shapes` below another, from narrow necks. The Chapel's.
 * - `islands`: small masses, down the middle and in pairs by turns, each hung from the last by single orbs.
 * - `pillar`: a column down the middle from top to bottom, with ledges out to the walls.
 * - `lowCeiling`: the whole width, thick at the walls, ragged below. Made for few rows, 6 to 12.
 * - `shaft`: narrow and long, with a waist every few rows. Made for many rows, up to 40.
 */
export const OUTLINES = ['masses', 'islands', 'pillar', 'lowCeiling', 'shaft'] as const;
export type OutlineKind = (typeof OUTLINES)[number];

/**
 * What runs through a clot once it is made (`src/world/features.ts`). All are mirrored, and none touches the ceiling row.
 * - `veins`: slanting lines of stone.
 * - `chains`: whole rows of chained orbs, like a curtain drawn across.
 * - `fog`: banks of fogged orbs, two or three rows deep.
 * - `curse`: pockets of cursed orbs.
 * - `embers`: slanting lines of ember orbs, for one to set off the next.
 */
export const FEATURES = ['veins', 'chains', 'fog', 'curse', 'embers'] as const;
export type FeatureKind = (typeof FEATURES)[number];
export interface Feature {
  kind: FeatureKind;
  /** About how much of the clot it takes, 0 to 0.5. */
  share: number;
}

/** The look of a clot. An area gives its own, and each of its chambers may say otherwise. */
export interface ChamberStyle {
  /** `masses` if left out. */
  outline?: OutlineKind;
  features?: Feature[];
}

export interface ChamberParams extends ChamberStyle {
  goal: Goal;
  /** 10 to 40, or from 6 for a `lowCeiling`. */
  rows: number;
  humours: Humour[];
  /** For `masses`. Drawn from at random, not twice running if there is a choice. */
  shapes: ShapeKind[];
  /** Share of the silhouette left standing after holes are knocked in it. */
  density: number;
  /** Typical orbs in a patch of one humour, before mirroring. */
  clump: number;
  /** Share of the clot that is stone. */
  stone: number;
  missLimit: number;
  /** Rows it has already been pressed on the way in, 0 to 3. A large clear takes them back as it does any other. */
  sunk?: number;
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
    | {
        kind: 'chamber' | 'elite' | 'treasure';
        /** A chest cut loose here stays shut until a key is used on it. */
        locked?: boolean;
        /**
         * A phial hangs here until it is cut loose, once for a character (`src/world/gains.ts`): this far down, as `Placement.depth`.
         * It is no part of `chamber`, so the clot is the same without it, and the Deepwell does not draw on it.
         */
        phial?: number;
      }
    | {
        kind: 'boss';
        boss: string;
        /** The first time it is slain it leaves room for one charm more. `hint` is said of the slot while it is shut: where to look, and not who for. */
        slot?: { hint: string };
      }
  );
/** `who` is the keeper found there, by name (`AreaWords.keepers`), or the wanderer who may be, by id. Nothing bars the way through any of these. */
export type AreaNode =
  | ChamberNode
  | (NodeBase & { kind: 'lantern' })
  | (NodeBase & { kind: 'merchant'; who: string; stock: Ware[] })
  | (NodeBase & { kind: 'smith'; who: string })
  /** Where oaths are sworn, and changed. */
  | (NodeBase & { kind: 'oaths'; who: string })
  | (NodeBase & { kind: 'wanderer'; who: string })
  /** The head of the Deepwell. There is one, in the first area (`src/world/deepwell.ts`). */
  | (NodeBase & { kind: 'well' });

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
  /** How far down, from 1. It sets the order of the areas, and the numbers of everything in one (`src/data/tuning-world.ts`). */
  depth: number;
  /** Whose walls, map and music it has: an id in `src/render/areas` and `src/audio/areas`. */
  theme: string;
  /** What its chambers look like, unless one says otherwise. */
  style?: ChamberStyle;
  /** The Lantern a new arrival wakes at. */
  start: string;
  /** Nothing is below it: once its boss is dead the Vigil can turn, and the next cycle begin (`src/world/cycle.ts`). It needs `AreaWords.ending`. */
  last?: true;
  nodes: AreaNode[];
  edges: Edge[];
  shortcuts: Shortcut[];
  loot: AreaLoot;
}

/** What is known of an area before it is loaded (`src/data/areas/sketches.json`). Every `AreaDef` is one. */
export interface AreaSketch extends Pick<AreaDef, 'id' | 'name' | 'depth' | 'theme' | 'start' | 'last'> {
  nodes: Array<Pick<AreaNode, 'id' | 'kind' | 'name'> & { phial?: number; slot?: { hint: string } }>;
}

/** Someone who stays where they are: a merchant, a smith, or whoever hears oaths. */
export interface Keeper {
  /** What to call them in a sentence. */
  short: string;
  /** Under the name of the place, on the map. */
  seen: string;
  about: string;
  /** What is said on the first visit. */
  first: string[];
  /** Then these, in turn. */
  again: string[][];
  /** And these in turn, once the area's boss is dead. */
  after: string[][];
  /** When something is bought, mended or sworn. */
  served: string;
  /** When something is sold. */
  paid?: string;
}

/** A line scratched into the wall of a chamber by somebody who was there before. */
export interface Message {
  /** Unique in its area. Kept in the save once read, so it must not change. */
  id: string;
  text: string;
  /** It is not true. Nobody is told. */
  lie?: true;
  /** The chambers it may be found in. Any, if left out. */
  at?: string[];
}

/** Everything an area says that is not about gear or the Gloam (`src/data/areas/<id>/words.ts`). */
export interface AreaWords {
  /** By `who`, as the area's nodes have it. */
  keepers: Record<string, Keeper>;
  messages: Message[];
  /** What the map says of the boss's door. */
  door: {
    sealed: string;
    /** The boss is dead, and there is an area below. */
    open: string;
    /** The boss is dead, and there is not. */
    shut: string;
  };
  /** What became of the boss. */
  epitaph: { title: string; lines: string[] };
  /** The card that follows it. `down` when there is somewhere to go, `shut` when there is not. `after` is about the area left behind. */
  descent: { down: string; shut: string; after: string };
  /** Said at the first Lantern, to someone who has just come down to it. */
  arrival?: string[];
  /** For the `last` area, in place of the way down: the end of the tale, what the turn will do, and what is said at the first Lantern of the next cycle. */
  ending?: { lines: string[]; turn: string; again: string[] };
}

/** One area's data, as its folder in `src/data/areas` exports it. */
export interface AreaPack {
  area: AreaDef;
  enemies: EnemyDef[];
  words: AreaWords;
}

/** What must be so before a wanderer goes on to their next stage. They must always have been met at this one. */
export type WandererCondition =
  /** They have been given what they ask for. */
  | { kind: 'given' }
  | { kind: 'slain'; area: string; boss: string }
  | { kind: 'kindled'; area: string; node: string }
  | { kind: 'level'; least: number }
  | { kind: 'deaths'; least: number };

/** One part of a wanderer's story, and where it is told. */
export interface WandererStage {
  /** A node of kind `wanderer` with their id. A stage in an area that does not exist yet is passed over, and told once it does. */
  at: { area: string; node: string };
  /** Under the name of the place, on the map, while they are there. */
  seen: string;
  /** The same, once they have gone on from here. */
  gone: string;
  /** Said on meeting them here. */
  first: string[];
  /** Then these, in turn. */
  again: string[][];
  /** Put in your hands on meeting them here. */
  gives?: Item[];
  /** What they would have of you, once: goods only. `thanks` is said for it, and `gives` is what they give back. */
  asks?: { item: Extract<Item, { count: number }>; line: string; thanks: string[]; gives?: Item[] };
  sells?: Ware[];
  /** All of these, before they go on. With none, meeting them is enough. */
  until?: WandererCondition[];
}

/** Somebody met on the way down, more than once (`src/data/wanderers/<id>.ts`). */
export interface WandererDef {
  id: string;
  name: string;
  /** What to call them in a sentence. */
  short: string;
  about: string;
  stages: WandererStage[];
  /** When something is bought of them. */
  served?: string;
}

/** One thing a turn of the Vigil changes for good (`src/data/cycles.ts`). */
export interface CycleChange {
  name: string;
  /** Exactly what it does, in one line. */
  does: string;
  rules: CycleRules;
}
export interface CycleRules extends FightRules {
  /** Rows every clot has sunk, on top of its own. */
  sunk?: number;
  /** More Gloam in each ordinary chamber, from those of its area. */
  company?: number;
}

// The Deepwell (GDD §6.4).

/** What a turn of the well changes. What it leaves out stays as it was. */
export interface TurnRules {
  /** Added to the chamber's own. The Press never moves on fewer than `LEAST_MISSES`. */
  misses?: number;
  /** Rows it has already sunk. */
  sunk?: number;
  humours?: number;
  /** More Gloam than there would be. */
  gloam?: number;
  features?: Feature[];
  /** Multiplies the floor's own scale. */
  scale?: Partial<Scale>;
  /** Changes the loadout as a charm would. */
  loadout?: Array<{ stat: LoadoutStat; times?: number; add?: number }>;
}

/** One standing rule, for the five floors between two Lanterns (`src/data/deepwell.ts`). */
export interface WellTurn {
  id: string;
  name: string;
  /** Exactly what it does, in one line. */
  does: string;
  rules: TurnRules;
}

/** One floor, worked out from the well's seed, its number and who is going down (`src/world/floors.ts`). */
export interface Floor {
  number: number;
  /** The area it draws most from: whose walls and music it has. */
  host: string;
  /** Every area it draws from, the host first. */
  areas: string[];
  /** `warden` is the one before a Lantern. */
  kind: 'chamber' | 'treasure' | 'warden';
  /** Enemy def id of the one who keeps it. */
  warden?: string;
  /** Whether it is laid out, and heard, as a boss's chamber. */
  isBoss: boolean;
  turns: WellTurn[];
  params: ChamberParams;
  scale: Scale;
}

/** A descent under way. Between floors, the player stands under the last one cleared. */
export interface WellRun {
  /** Settles every floor. */
  seed: number;
  /** The character's level when it began, which says how hard its first floor is. */
  level: number;
  /** The floor over the Lantern it began at. 0 is the head of the well. */
  began: number;
  /** The last floor cleared. At every fifth there is a Lantern. */
  cleared: number;
  /** Survived so far. */
  turns: number;
  /** As the player was on going in, to be given back on climbing out. */
  outside: Carried;
}

export interface WellState {
  /** Wells there have been. With `GameState.seed` it makes the seed of the next. */
  dug: number;
  /** The floor over the deepest Lantern lit this Vigil. A run may begin at it or any above it. 0 for none. */
  lit: number;
  run: WellRun | null;
}

/** How deep, and from where: the deeper floor is the better, and then the higher start. */
export interface Reached {
  floor: number;
  began: number;
}

/** What is kept when a Vigil is begun over (`src/world/records.ts`). */
export interface Records {
  /** The deepest floor of the Deepwell stood on, as each origin. */
  deepest: Partial<Record<OriginId, Reached>>;
  /** The deepest in one run from the first floor. 0 for none. */
  fromTop: number;
  /** The most turns survived in one run. */
  turns: number;
  /** All that the Vigils before this one came to. */
  before: { vigils: number; motes: number; deaths: number; cycles: number };
}
export type RecordKind = 'deepest' | 'fromTop' | 'turns';

export interface Carried {
  health: number;
  phials: number;
  /** 0 to 100. 100 is hollowed. */
  curse: number;
}

/** In the Deepwell, `area` is `WELL` (`src/world/place.ts`) and `node` the number of the floor. */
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

/** How far the player has come in one area, this cycle. */
export interface AreaProgress {
  /** Lanterns rested at least once. */
  kindled: string[];
  /** Until the next rest there. A boss stays dead. */
  cleared: string[];
  shortcuts: string[];
  /** Enemy def ids of its bosses. */
  slain: string[];
  /** Chests and keys already had, as `<node id>:<chest or key>`. The relic hangs again after a rest, but is empty. */
  opened: string[];
}

/** Where things stand with a keeper or a wanderer. */
export interface Acquaintance {
  /** Times called on. */
  visits: number;
  /** For a wanderer: index of the stage last met at. 0 for a keeper. */
  stage: number;
  /** For a wanderer: visits at that stage, and whether they have been given what they ask for there. */
  here: number;
  given: boolean;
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
  /** In `area`: coming to another area is always coming to a Lantern there. */
  lastLantern: string;
  /** By area id. An area not yet come to is not in it: ask `progressIn`. */
  progress: Record<string, AreaProgress>;
  carried: Carried;
  remnant: Remnant | null;
  lockedChests: LockedChest[];
  /** How many of a ware have been bought, by `<area id>/<node id>/<ware id>`. */
  sold: Record<string, number>;
  /** Everyone met: wanderers by id, keepers by name. */
  met: Record<string, Acquaintance>;
  /** Scratched messages read, as `<area id>/<message id>`. */
  read: string[];
  /** Since the Vigil began. Turns count once their battle is over. */
  tally: { deaths: number; turns: number };
  /** Of the battle in progress, or of the last one. */
  deeds: Deeds;
  /** First-time hints: whether to show them, and the ids of those already shown. */
  hints: { on: boolean; seen: string[] };
  /** While `well.run` is there the player is in the Deepwell, and `area` and `at` are where they will come out. */
  well: WellState;
  records: Records;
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
/** Come to a Lantern in another way than on foot. */
export interface Arrived {
  state: GameState;
  area: AreaDef;
  lantern: string;
  /** The first time in this area. */
  isNew: boolean;
  /** Of turning the Vigil. */
  oath?: OathNews | null;
}
export interface Met {
  state: GameState;
  /** This was the first time at this stage. */
  isFirst: boolean;
  lines: string[];
  found: Found[];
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
  /** What the oath gave is in `found` as well. */
  oath: OathNews | null;
  /** Had for good, from now on. */
  gains: Gain[];
  /** The phial that hangs in this chamber was not cut loose. It will hang there again. */
  phialLeft: boolean;
}
/** Something gained from a chest, a key relic or the slain. */
export interface Found {
  source: 'chest' | 'key' | 'slain' | 'gift' | 'oath';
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
/** A floor of the Deepwell won. */
export interface FloorWon {
  /** As for a chamber. `slain` is a boss who kept the floor. */
  won: Finished;
  floor: number;
  /** It was the last before a Lantern, and the player has sat down there. */
  lantern: { isNew: boolean; records: RecordKind[] } | null;
}
/** Death in the Deepwell, which ends the run. */
export interface WellDeath extends Died {
  floor: number;
  records: RecordKind[];
}
/** Out of the Deepwell alive, or up to its last Lantern by a homeward wick. */
export interface WellRetreat {
  state: GameState;
  /** The floor over the Lantern come to, or `null` if there was none and it is all the way out. */
  lantern: number | null;
  records: RecordKind[];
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
/** Something worked into a sling, in place of whatever was there. */
export interface Infused {
  state: GameState;
  sling: OwnedSling;
  /** In lees. */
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
export interface Sworn {
  state: GameState;
  /** In motes. The first oath is free. */
  cost: number;
  /** An oath may have been kept while it was set aside, by going deeper. */
  news: OathNews | null;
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
