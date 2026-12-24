// The world contract (GDD §5, §6): the character, the map and the run. All plain JSON, so a `GameState` is a save.

import type { BattleState, ChamberDef, Goal, Humour, Loadout, RelicKind } from '../sim/types';

export const STATS = ['vigor', 'might', 'finesse', 'insight', 'attunement', 'fortune'] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

export type OriginId = 'lampwright';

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
export type AreaNode =
  | (NodeBase & { kind: 'lantern' })
  | (NodeBase & { kind: 'chamber' | 'elite' | 'treasure'; chamber: ChamberParams })
  | (NodeBase & { kind: 'boss'; boss: string; chamber: ChamberParams });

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
  /** The battle in progress. The app sets it after every turn; the world only clears it. */
  battle: BattleState | null;
}

/** Everything `BattleApi.start` needs, plus the state to save. */
export interface Entered {
  state: GameState;
  chamber: ChamberDef;
  loadout: Loadout;
  carried: Carried;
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
