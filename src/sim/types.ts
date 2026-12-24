// The battle contract (GDD §3, §4). Everything here is plain JSON so a battle can be saved after every turn.
// Units: one orb diameter = 1, x right, y down, row 0 is the ceiling.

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
export type RelicKind = 'motes' | 'chest' | 'key' | 'lever' | 'remnant';

export type Cell =
  | { kind: 'orb'; humour: Humour; mod?: OrbMod }
  | { kind: 'wild' }
  | { kind: 'stone' }
  /** `value` is motes for 'motes' and 'remnant', a loot table roll for 'chest'. */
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

/** An enemy as data (`src/data/enemies.ts`). */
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
  /** What staggering it does besides. `shed`: every orb touching it goes free. */
  onStagger?: 'shed';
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
}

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

export type BattlePhase = 'playing' | 'won' | 'lost';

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
  /** Seeded generator state (`src/core/rng.ts`). */
  rng: number;
}

/** What the player can do. `fire` ends the turn; the others are free. */
export type Command = { kind: 'fire'; angle: number } | { kind: 'swap' } | { kind: 'phial' };

/** The flight of a shot in view space, for the aim guide and the animation. */
export interface Trace {
  /** Start, each wall bounce, and where it stops. */
  points: Point[];
  /** Where it comes to rest. `null` if it would leave the field without landing (should not happen with a ceiling). */
  lands: CellRef | null;
}

/** What happened, in the order to show it. Cells are board cells; subtract `scroll` rows to draw. */
export type BattleEvent =
  | { kind: 'shot'; shot: Shot; trace: Trace }
  | { kind: 'attach'; at: CellRef; cell: Cell }
  /** An orb loses its mod: the fog on it lifts, or its chain breaks. */
  | { kind: 'reveal'; at: CellRef; cell: Cell }
  /** One matched group, outward from the shot, or what one bursting ember orb or shedding enemy freed (`humour` null). */
  | { kind: 'pop'; cells: CellRef[]; humour: Humour | null }
  /** Includes the cells of any enemy that falls. Its `hurt` and `slain` come after. */
  | { kind: 'fall'; cells: Array<{ at: CellRef; cell: Cell }> }
  | { kind: 'collect'; relic: RelicKind; value: number; from: CellRef }
  | { kind: 'hurt'; enemy: number; amount: number; source: 'free' | 'strike' | 'drop'; crit: boolean; weak: boolean; health: number }
  | { kind: 'stagger'; enemy: number }
  | { kind: 'phase'; enemy: number; phase: number }
  | { kind: 'slain'; enemy: number; cells: CellRef[]; motes: number }
  /** What an enemy will do and when. Sent every time either changes, so once a turn for each living enemy. */
  | { kind: 'intent'; enemy: number; intent: EnemyAction; countdown: number }
  /** An enemy acts. `cells` are the board cells it changed, with what they became. `mended` is who a `mend` healed. */
  | {
      kind: 'act';
      enemy: number;
      action: EnemyAction;
      cells: Array<{ at: CellRef; cell: Cell | null }>;
      mended?: { enemy: number; amount: number; health: number };
    }
  | { kind: 'wound'; amount: number; health: number; from: number | null }
  | { kind: 'curse'; amount: number; curse: number; hollowed: boolean }
  | { kind: 'heal'; amount: number; health: number; phials: number }
  | { kind: 'motes'; amount: number; total: number }
  | { kind: 'miss'; misses: number; limit: number }
  /** The view moved. `by` is positive when the clot comes down toward the player. */
  | { kind: 'scroll'; by: number; scroll: number; reason: 'settle' | 'press' | 'pushback' }
  | { kind: 'queue'; loaded: Shot; queue: Shot[] }
  | { kind: 'end'; phase: 'won' | 'lost'; cause: 'goal' | 'health' | 'vigil' };

/** The sim's whole surface (`src/sim/battle.ts`). */
export interface BattleApi {
  start(chamber: ChamberDef, loadout: Loadout, carried: { health: number; phials: number; curse: number }, seed: number): BattleState;
  /** Where a shot at this angle would go. Pure. */
  trace(state: BattleState, angle: number): Trace;
  /** Mutates `state`, returns what happened. A command that is not allowed returns []. */
  act(state: BattleState, command: Command): BattleEvent[];
}
