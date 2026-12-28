// The battle contract (GDD §3, §4). Everything here is plain JSON so a battle can be saved after every turn.
// Units: one orb diameter = 1, x right, y down, row 0 is the ceiling.

import type { TraitId } from './traits';

export const COLS = 8;
/** Vertical distance between rows. */
export const ROW_PITCH = Math.sqrt(3) / 2;
/** View rows from the top of the view to the vigil line. An orb whose view row is >= this kills. */
export const VIGIL_ROW = 12;
/** View row the lowest orb sits on when the clot is not pressed. */
export const REST_ROW = 7;
/** The sling's centre in view space. */
export const SLING = { x: COLS / 2, y: (VIGIL_ROW + 1.6) * ROW_PITCH };
/** Radians either side of straight up. */
export const MAX_ANGLE = (80 * Math.PI) / 180;

export const HUMOURS = ['ember', 'tide', 'moss', 'gilt', 'dusk', 'bone'] as const;
export type Humour = (typeof HUMOURS)[number];

/** Cells in a row: 8 on even rows, 7 on odd. */
export const rowLength = (row: number): number => (row % 2 === 0 ? COLS : COLS - 1);
/** Centre of a cell in board space. */
export const cellCentre = (row: number, col: number): Point => ({ x: col + (row % 2 === 0 ? 0.5 : 1), y: row * ROW_PITCH + 0.5 });

export interface Point {
  x: number;
  y: number;
}
export interface CellRef {
  row: number;
  col: number;
}

export type OrbMod = 'fog' | 'cursed' | 'chained' | 'ember';
export type RelicKind = 'motes' | 'chest' | 'key' | 'lever' | 'phial' | 'remnant';

export type Cell =
  | { kind: 'orb'; humour: Humour; mod?: OrbMod }
  | { kind: 'wild' }
  | { kind: 'stone' }
  /** `value` is motes for 'motes' and 'remnant', and `LootRoll.roll` for 'chest'. */
  | { kind: 'relic'; relic: RelicKind; value: number }
  /** Points at `BattleState.enemies`. A multi-cell enemy has one of these in each of its cells. */
  | { kind: 'enemy'; id: number };

/** What the sling is holding. */
export type Shot = { kind: 'orb'; humour: Humour } | { kind: 'wild' } | { kind: 'ember' } | { kind: 'stone' };

export type ActionKind = 'strike' | 'press' | 'petrify' | 'shroud' | 'taint' | 'grow' | 'mend' | 'summon' | 'snatch' | 'recolour';
export interface EnemyAction {
  kind: ActionKind;
  /** Damage, cells affected, health mended: whatever the kind counts. */
  amount: number;
  /** Turns from when it is chosen to when it happens. */
  windup: number;
  /** For `summon`: the enemy kind id. */
  summons?: string;
}

/**
 * What a chamber's place in the world does to every enemy in it (`src/data/tuning-world.ts`). An `EnemyDef` is written in
 * the first area's numbers, and these multiply them. All 1 there.
 */
export interface Scale {
  /** Health, what a `mend` gives back, and the harm of one that `explodes`. */
  health: number;
  /** What a `strike` does. */
  harm: number;
  /** Poise and armour. */
  guard: number;
  /** Motes for orbs and for the slain. Motes in relics are multiplied as the chamber is made. */
  motes: number;
}

/** What a later cycle changes in every fight (`src/data/cycles.ts`). What is left out is as it always was. */
export interface FightRules {
  /** What a weakness multiplies freeing harm by, in place of `WEAK_FACTOR`. */
  weak?: number;
  /** Turns taken off the wait before an enemy's first act. It never goes under 1. */
  eager?: number;
  /** Bosses begin in their second phase, with this share of their health. */
  roused?: number;
  /** No countdown is shown until it is at 1. Only the screen knows. */
  hushed?: true;
}

/** An enemy as data (`src/data/areas/<id>/enemies.ts`). */
export interface EnemyDef {
  id: string;
  name: string;
  health: number;
  /** Damage in one turn, at countdown 1, that staggers it. */
  poise: number;
  weakness?: Humour;
  /** Holds itself up: counts as attached to the ceiling and cannot be dropped. */
  rooted: boolean;
  /** Extra cells it fills, as offsets from its anchor cell in axial hex steps. Empty for one cell. */
  shape: Array<{ dq: number; dr: number }>;
  /** Cycled through in order. Bosses switch pattern by phase. */
  pattern: EnemyAction[];
  /** Entered for good once health falls below this fraction of the maximum. In order, highest first. */
  phases?: Array<{ belowHealth: number; pattern: EnemyAction[] }>;
  motes: number;
  /** Its death wins a `boss` chamber. */
  boss?: boolean;
  /** Rules that are its own, each a file in `src/sim/traits`. For bosses, mostly. */
  traits?: TraitId[];
  /**
   * Taken off the harm of all the orbs freed beside it in a turn, down to 1. Orbs of its weakness get by, and so does
   * everything that is not an orb freed: a strike, a flask, a bolt, the drop.
   */
  armour?: number;
  /** It begins behind a shield. Nothing but the drop harms it until an orb of this humour is freed beside it. That turn only breaks the shield. */
  shield?: Humour;
  /** It cannot be harmed while its countdown is above this, but for the drop. At least 1, so that it can always be parried. */
  hides?: number;
  /** Every so many turns it changes places with an orb it touches. For one cell, not rooted. */
  moves?: number;
  /** Slain where it hangs, it frees every orb touching it, and does this much harm to every other Gloam that does. Dropped, it does not. */
  explodes?: number;
  /** What it gives every other Gloam within `reach` orb diameters: `harm` multiplies their strikes, and `armour` adds to theirs. */
  aura?: { reach: number; harm?: number; armour?: number };
  /** On screen it passes for this relic, and shows no intent, until its first phase. For one that ends at the first blow, `belowHealth: 0.99`. */
  poses?: RelicKind;
  /** While it lives the aim guide is no longer than this, in orb diameters, and shows no bounce. Only the screen knows. */
  shears?: number;
}

export interface Enemy {
  /** Its index in `BattleState.enemies`. The slain stay in the list with no health and no cells, so ids never move. */
  id: number;
  def: string;
  cells: CellRef[];
  health: number;
  maxHealth: number;
  /** Index into the current pattern of the action it will do next. */
  step: number;
  /** 0 to begin with, then 1 more than the index into `EnemyDef.phases`. */
  phase: number;
  /** Turns until `intent` happens. At 1 it can be parried. */
  countdown: number;
  intent: EnemyAction;
  /** Set by a parry and cleared in the Gloam phase of the same turn, so it is false in any state at rest. */
  staggered: boolean;
  /** Left out once `EnemyDef.shield` is broken, or if it never had one. */
  shielded?: true;
  /** Whatever its traits keep count of. Replaced, never changed in place. */
  memory?: Record<string, number>;
}

/**
 * How a sling throws.
 * - `plain`: flies until it touches something, and rests beside it.
 * - `shatter`: destroys the first orb or wild it touches, no match needed, and rests in its place. It only breaks the
 *   chain of a chained orb, and rests in front. Anything else stops it as if it were plain.
 * - `needle`: goes through the first thing it touches and rests behind, if that is a fogged orb or an enemy it is about
 *   to crit, and if there is an empty cell behind. With no room behind an enemy it rests in front, and the crit is driven
 *   in for more (`DRIVE_FACTOR`). Otherwise plain.
 * - `twin`: throws the loaded orb and the next at once, a little to the left and right of the aim. One turn for both.
 * - `lob`: goes over the row of the first thing it touches and rests in the row behind, if there is an empty cell
 *   there within an orb of where it comes down. Otherwise plain.
 */
export const SHOT_KINDS = ['plain', 'shatter', 'needle', 'twin', 'lob'] as const;
export type ShotKind = (typeof SHOT_KINDS)[number];

/** The sling in hand, as much of it as a battle needs. The rest is `SlingDef` in `src/world/types.ts`. */
export interface BattleSling {
  id: string;
  shot: ShotKind;
  /** What a turn that frees nothing adds to the miss count. 1 for most. */
  pressWeight: number;
}

/**
 * What a rite does. `RITE_RULES` in `src/sim/rites.ts` says for each what it is aimed at and whether it takes the turn.
 * Rites that take the turn are answered by the Gloam as a shot is, but never count as a miss and leave the queue alone.
 */
export type RiteEffect =
  /** Free. Puts this in the sling in place of what is loaded. An ember shot matches as Ember, and bursts where it lands whether it matches or not. */
  | { kind: 'load'; shot: 'ember' | 'wild' }
  /** Takes the turn. Frees every orb of a humour, wherever it hangs. It hurts the Gloam as any freeing does. */
  | { kind: 'unbind' }
  /** Free. The Gloam skip this many of their phases: no countdown moves and nothing acts. */
  | { kind: 'still'; phases: number }
  /** Free. Lifts all fog, and shows this many shots after the loaded one until the chamber ends. */
  | { kind: 'lamplight'; depth: number }
  /** Free. Takes back up to this many rows of the Press. */
  | { kind: 'reprieve'; rows: number }
  /** Takes the turn. Hurts one enemy for a multiple of `Loadout.power`. It can parry. */
  | { kind: 'bolt'; power: number }
  /** Free. The next strike does half its harm (`WARD_FACTOR`). */
  | { kind: 'ward' }
  /** Free. Gives back `share` of max health over `turns` turns, at the end of each. */
  | { kind: 'mend'; share: number; turns: number }
  /** Free. Turns one stone or cursed orb into an ordinary orb, and every stone or cursed orb touching it. */
  | { kind: 'absolve' };

export interface EquippedRite {
  id: string;
  /** Charge spent on each use. */
  cost: number;
  effect: RiteEffect;
}

/** When a `trigger` perk goes off. `pop` and `drop` count the whole turn, and go off once in it. */
export type PerkTrigger =
  /** The chamber begins. No event is sent, since `start` sends none. */
  | { on: 'start' }
  /** An enemy is staggered. */
  | { on: 'parry' }
  /** An enemy dies, however it dies. */
  | { on: 'slay' }
  /** A strike crits. */
  | { on: 'crit' }
  /** At least this many orbs popped this turn. */
  | { on: 'pop'; least: number }
  /** At least this many orbs fell this turn. */
  | { on: 'drop'; least: number }
  /** An enemy strikes you and you live. */
  | { on: 'wound' }
  /** You drink a phial. */
  | { on: 'phial' };

/** What a `trigger` perk gives. */
export type PerkGift =
  /** Motes, before `Loadout.moteGain`. */
  | { give: 'motes'; amount: number }
  | { give: 'heal'; amount: number }
  /** The same, as a share of maximum health. */
  | { give: 'mend'; share: number }
  /** Nothing without a rite equipped. */
  | { give: 'charge'; amount: number }
  /** The next strike is halved. */
  | { give: 'ward' }
  /** The next shot to be loaded is this one. On `start` and `phial`, the one already loaded. */
  | { give: 'shot'; shot: 'ember' | 'wild' }
  /** Takes back rows of the Press. */
  | { give: 'pushback'; rows: number }
  /** Takes curse away. It does not undo hollowing. */
  | { give: 'cleanse'; amount: number }
  /** Hurts the enemy that set it off (`parry`, `crit`, `wound`), or every living enemy, for a multiple of `Loadout.power`. */
  | { give: 'hurt'; power: number };

/**
 * A rule a charm or a sling adds to a battle. A closed union, evaluated in `src/sim/perks.ts`. A `trigger` and
 * `lastLight` send a `perk` event when they go off. The others only change a number, which shows in the event it is in.
 * Several of one kind add up (`by`) or multiply (`factor`).
 */
export type Perk =
  | { kind: 'trigger'; when: PerkTrigger; gift: PerkGift }
  /** Once a chamber, harm that would kill leaves you at 1 health. It does not hold back the vigil line. */
  | { kind: 'lastLight' }
  /** Freeing harm from orbs of one humour. Multiplies with a weakness. */
  | { kind: 'humourPower'; humour: Humour; factor: number }
  /** Strike harm of a shot that came off a wall. */
  | { kind: 'bankStrike'; factor: number }
  /** All harm you do while health is at or below this share of its maximum. */
  | { kind: 'desperate'; below: number; factor: number }
  /** All harm you do while hollowed. */
  | { kind: 'hollowPower'; factor: number }
  /** Motes for orbs that fall. */
  | { kind: 'dropMotes'; factor: number }
  /** Motes from orbs and the slain while at full health. */
  | { kind: 'wholeMotes'; factor: number }
  /** Misses the chamber allows, more or fewer. Never under 1. */
  | { kind: 'missLimit'; by: number }
  /** Orbs freed in one turn that take back a row of the Press, in place of `PUSHBACK_FREED`. The lowest counts. */
  | { kind: 'pushbackAt'; freed: number }
  /** Curse taken on. */
  | { kind: 'curseResist'; factor: number }
  /** The harm a parry needs. */
  | { kind: 'easyParry'; factor: number }
  /** The harm a parry does, on top of `STAGGER_FACTOR`. */
  | { kind: 'riposte'; factor: number };

/** A perk and the id of the charm or sling it came from. */
export type EquippedPerk = Perk & { from: string };

export const ITEM_KINDS = ['pitch', 'cure', 'wick'] as const;
/**
 * What can be used up in a battle. All are free actions.
 * - `pitch`: the next shot bursts where it lands, freeing itself and its neighbours and hurting enemies beside it.
 * - `cure`: clears curse, and undoes hollowing.
 * - `wick`: ends the battle as a retreat.
 */
export type ItemKind = (typeof ITEM_KINDS)[number];

/** What the character brings into a chamber, already worked out from stats and gear (`src/world`). */
export interface Loadout {
  maxHealth: number;
  /** Damage per orb popped next to an enemy. */
  power: number;
  /** Damage for landing a shot against an enemy. */
  strike: number;
  /** 0 to 1. */
  critChance: number;
  /** Aim guide length in orb diameters, and how many wall bounces it shows. */
  guideLength: number;
  guideBounces: number;
  /** Orbs shown after the loaded one. At least 1. */
  queueDepth: number;
  /** Multiplier on motes gained. */
  moteGain: number;
  /** 0 to 1 chance each queued orb is wild. */
  wildChance: number;
  phialHeal: number;
  sling: BattleSling;
  /** In slot order: `Command.slot` is an index into it. */
  rites: EquippedRite[];
  /** Charge for each orb freed or dropped. */
  chargeRate: number;
  perks: EquippedPerk[];
}

/** What is brought from the chamber before. */
export interface CarriedIn {
  health: number;
  phials: number;
  curse: number;
  /** None if left out. */
  items?: Partial<Record<ItemKind, number>>;
}

export type Goal = { kind: 'clear' } | { kind: 'slay' } | { kind: 'reach'; relic: RelicKind } | { kind: 'boss' };

/** A chamber as authored or generated (`src/world`), before a battle starts. */
export interface ChamberDef {
  id: string;
  name: string;
  goal: Goal;
  /** Row 0 first. `null` is empty. Rows are `rowLength(row)` long. */
  rows: Array<Array<Cell | null>>;
  /** Enemies by anchor cell; `rows` has their `enemy` cells with ids matching the index here. */
  enemies: Array<{ def: string; at: CellRef }>;
  humours: Humour[];
  /** Misses before the clot is pressed a row. */
  missLimit: number;
  /** Rows the clot has been pressed before the first shot. None if left out. */
  sunk?: number;
  /** All 1 if left out. */
  scale?: Scale;
  rules?: FightRules;
}

export interface PlayerState {
  health: number;
  maxHealth: number;
  phials: number;
  /** 0 to 100. At 100 the player is hollowed. */
  curse: number;
  hollowed: boolean;
  /** Motes picked up in this chamber so far. Banked by the world on victory, added to carried motes either way. */
  motes: number;
}

/** `retreated` is neither won nor lost: a homeward wick was burned. */
export type BattlePhase = 'playing' | 'won' | 'lost' | 'retreated';

/** What is still to come from a rite, a perk or an item. */
export interface Boons {
  /** Gloam phases still to be skipped. */
  still: number;
  /** Strikes still to be halved. */
  ward: number;
  /** Turns of mending left. */
  mend: number;
  /** 1 when the next shot bursts. */
  pitch: number;
}

/** Something found. The sim does not know what: `src/world/loot.ts` turns the roll into items when the chamber is won. */
export interface LootRoll {
  /** `key` is the key relic itself. */
  source: 'chest' | 'key' | 'slain';
  /** For `slain`, the enemy's def id. */
  enemy?: string;
  /** Opaque. A whole number, the same for the same seed. */
  roll: number;
}

export interface BattleState {
  chamber: string;
  goal: Goal;
  phase: BattlePhase;
  turn: number;
  /** Grows downward as shots attach below the last row. */
  rows: Array<Array<Cell | null>>;
  enemies: Enemy[];
  /** View offset in rows: an orb on board row r is drawn on view row r - scroll. Can go negative when the ceiling itself is pressed down. */
  scroll: number;
  misses: number;
  missLimit: number;
  /** Rows the clot has been pressed beyond where it would rest. */
  pressed: number;
  humours: Humour[];
  loaded: Shot;
  /** Next shots, soonest first. Always holds `loadout.queueDepth` of them. */
  queue: Shot[];
  player: PlayerState;
  loadout: Loadout;
  /** Charge for rites, 0 to `chargeMax`. It can have a fraction: show it rounded down. */
  charge: number;
  /** 0 with no rite equipped, and then there is no charge to show. */
  chargeMax: number;
  boons: Boons;
  /** Health each turn of `boons.mend` gives back. */
  mendAmount: number;
  /** What is left of what was brought in. The world takes it back when the battle ends. */
  items: Record<ItemKind, number>;
  /** Everything found so far. Only a win keeps it. */
  loot: LootRoll[];
  /** Indices into `loadout.perks` of once-a-chamber perks that have gone off. */
  spent: number[];
  scale: Scale;
  /** Left out when there are none. */
  rules?: FightRules;
  /** The aim guide has been put out, until the next turn is taken. */
  snuffed?: true;
  /** Seeded generator state (`src/core/rng.ts`). */
  rng: number;
}

/** What the player can do. `fire` ends the turn, and so do some rites (`RITE_RULES`). The others are free. */
export type Command =
  | { kind: 'fire'; angle: number }
  | { kind: 'swap' }
  | { kind: 'phial' }
  /**
   * `slot` is an index into `loadout.rites`. `target` is for the rites that are aimed: a humour, or a cell holding an orb
   * of it, for `unbind`; any cell of an enemy for `bolt`; a stone or cursed orb for `absolve`.
   */
  | { kind: 'rite'; slot: number; target?: CellRef | Humour }
  | { kind: 'item'; item: ItemKind };

/** The flight of a shot in view space, for the aim guide and the animation. */
export interface Trace {
  /** Start, each wall bounce, and where it stops. */
  points: Point[];
  /** Where it comes to rest. `null` if it would leave the field without landing (should not happen with a ceiling). */
  lands: CellRef | null;
  /**
   * The cell that made this shot do more than stop: the orb a `shatter` breaks (where it then lands, unless the orb was
   * chained), what a `needle` goes through, or what a `lob` goes over. Left out when it flew as a plain shot would.
   */
  through?: CellRef;
  /** `needle` only: the enemy's cell it touches when it will crit but has no room to go through. The strike does `DRIVE_FACTOR` more. */
  drives?: CellRef;
  /** `twin` only: the flight of the next orb, which lands second. */
  second?: Trace;
}

/** What happened, in the order to show it. Cells are board cells; subtract `scroll` rows to draw. */
export type BattleEvent =
  /** Two in a row, before either attaches, are a `twin`: show them together. Each has its own `trace`, with no `second`. */
  | { kind: 'shot'; shot: Shot; trace: Trace }
  | { kind: 'attach'; at: CellRef; cell: Cell }
  /** A cell becomes an ordinary orb: fog lifts, a chain breaks, or a rite absolves a stone or a curse. */
  | { kind: 'reveal'; at: CellRef; cell: Cell }
  /**
   * One matched group, outward from the shot; or what one bursting ember orb or shedding enemy freed (`humour` null); or
   * the orb a `shatter` broke, sent before the shot attaches; or what `unbind` freed, from the top down.
   */
  | { kind: 'pop'; cells: CellRef[]; humour: Humour | null }
  /** Includes the cells of any enemy that falls. Its `hurt` and `slain` come after. */
  | { kind: 'fall'; cells: Array<{ at: CellRef; cell: Cell }> }
  | { kind: 'collect'; relic: RelicKind; value: number; from: CellRef }
  /** `burst` is a pitch flask, `rite` a bolt, `perk` a gift of `hurt`. */
  | { kind: 'hurt'; enemy: number; amount: number; source: 'free' | 'strike' | 'drop' | 'burst' | 'rite' | 'perk'; crit: boolean; weak: boolean; health: number }
  | { kind: 'stagger'; enemy: number }
  | { kind: 'phase'; enemy: number; phase: number }
  | { kind: 'slain'; enemy: number; cells: CellRef[]; motes: number }
  /** What an enemy will do and when. Sent every time either changes, so once a turn for each living enemy. */
  | { kind: 'intent'; enemy: number; intent: EnemyAction; countdown: number }
  /** The orb it needed was freed beside it, and its shield is gone; or a trait has put one up. */
  | { kind: 'shield'; enemy: number; up: boolean }
  /** Harm that came to nothing. */
  | { kind: 'blocked'; enemy: number; by: 'shield' | 'hiding' }
  /** It changes places with an orb: `cell` is what is now at `from`. */
  | { kind: 'move'; enemy: number; from: CellRef; to: CellRef; cell: Cell }
  /** One that `explodes` goes off. `cells` are where it was. The `pop` and `hurt` of what it reaches follow. */
  | { kind: 'blast'; enemy: number; cells: CellRef[] }
  /** A trait at work. `cells` are the board cells it changed, with what they became. Anything else it does follows in the usual events. */
  | { kind: 'trait'; enemy: number; trait: TraitId; cells: Array<{ at: CellRef; cell: Cell | null }> }
  /** An enemy acts. `cells` are the board cells it changed, with what they became. `mended` is who a `mend` healed. */
  | {
      kind: 'act';
      enemy: number;
      action: EnemyAction;
      cells: Array<{ at: CellRef; cell: Cell | null }>;
      mended?: { enemy: number; amount: number; health: number };
    }
  | { kind: 'wound'; amount: number; health: number; from: number | null }
  /** `amount` is negative when curse is lifted. */
  | { kind: 'curse'; amount: number; curse: number; hollowed: boolean }
  /** `rite` is one turn of a mending rite. */
  | { kind: 'heal'; amount: number; health: number; phials: number; source: 'phial' | 'rite' | 'perk' }
  | { kind: 'motes'; amount: number; total: number }
  /** `misses` goes up by the sling's `pressWeight`, and no further than `limit`. */
  | { kind: 'miss'; misses: number; limit: number }
  /** The view moved. `by` is positive when the clot comes down toward the player. */
  | { kind: 'scroll'; by: number; scroll: number; reason: 'settle' | 'press' | 'pushback' }
  | { kind: 'queue'; loaded: Shot; queue: Shot[] }
  /** Charge gained this turn, or spent (negative) on a rite. Never sent with no rite equipped. */
  | { kind: 'charge'; amount: number; charge: number; max: number }
  /** A rite is used. `cells` and `enemies` are what it acts on; what becomes of them follows in the usual events. */
  | { kind: 'rite'; slot: number; id: string; effect: RiteEffect['kind']; cells: CellRef[]; enemies: number[] }
  /** A perk goes off. `index` is into `loadout.perks`. What it gives follows in the usual events. */
  | { kind: 'perk'; index: number; from: string }
  /** A boon is given, or some of it is used up. */
  | { kind: 'boon'; boon: keyof Boons; left: number }
  | { kind: 'item'; item: ItemKind; left: number }
  /** Follows the `collect` of a chest or key, or the `slain`. `at` is where it hung. */
  | { kind: 'loot'; loot: LootRoll; at: CellRef }
  | { kind: 'end'; phase: Exclude<BattlePhase, 'playing'>; cause: 'goal' | 'health' | 'vigil' | 'retreat' };

/** The sim's whole surface (`src/sim/battle.ts`). */
export interface BattleApi {
  start(chamber: ChamberDef, loadout: Loadout, carried: CarriedIn, seed: number): BattleState;
  /** Where a shot at this angle would go, with the sling in hand and what is loaded. Exactly what `fire` will do. Pure. */
  trace(state: BattleState, angle: number): Trace;
  /** Mutates `state`, returns what happened. A command that is not allowed returns []. */
  act(state: BattleState, command: Command): BattleEvent[];
}
