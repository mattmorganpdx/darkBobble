// Shared by the sim's tests: boards drawn as text, and shots that land where they are told.
import { expect } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { battle } from './battle';
import { type Rows } from './grid';
import { DEFAULT_LOADOUT, DEFAULT_PHIALS } from './tuning';
import {
  MAX_ANGLE,
  rowLength,
  type BattleEvent,
  type BattleState,
  type Cell,
  type CellRef,
  type ChamberDef,
  type EnemyDef,
  type Goal,
  type Loadout,
  type OrbMod,
  type Shot,
} from './types';

const mod = (mod: OrbMod): Cell => ({ kind: 'orb', humour: 'ember', mod });

/** Capitals are ember orbs with something wrong with them. Digits are enemy ids. */
const LEGEND: Record<string, Cell | null> = {
  '.': null,
  e: { kind: 'orb', humour: 'ember' },
  t: { kind: 'orb', humour: 'tide' },
  m: { kind: 'orb', humour: 'moss' },
  g: { kind: 'orb', humour: 'gilt' },
  '*': { kind: 'wild' },
  '#': { kind: 'stone' },
  $: { kind: 'relic', relic: 'motes', value: 50 },
  K: { kind: 'relic', relic: 'key', value: 0 },
  F: mod('fog'),
  C: mod('cursed'),
  L: mod('chained'),
  B: mod('ember'),
  0: { kind: 'enemy', id: 0 },
  1: { kind: 'enemy', id: 1 },
};

/** Rows as text, row 0 first. Odd rows are 7 long. */
export function rowsOf(...text: string[]): Rows {
  return text.map((line, row) => {
    const cells = [...line.replace(/ /g, '')].map((ch) => (LEGEND[ch] ? { ...LEGEND[ch] } : null));
    expect(cells).toHaveLength(rowLength(row));
    return cells;
  });
}

export function begin(rows: Rows, options: { goal?: Goal; loadout?: Partial<Loadout>; seed?: number; health?: number; curse?: number; missLimit?: number; enemies?: ChamberDef['enemies'] } = {}): BattleState {
  const chamber: ChamberDef = {
    id: 'test',
    name: 'Test',
    goal: options.goal ?? { kind: 'clear' },
    rows,
    enemies: options.enemies ?? [],
    humours: ['ember', 'tide', 'moss'],
    missLimit: options.missLimit ?? 5,
  };
  return battle.start(chamber, { ...DEFAULT_LOADOUT, ...options.loadout }, { health: options.health ?? 100, phials: DEFAULT_PHIALS, curse: options.curse ?? 0 }, options.seed ?? 1);
}

export const orb = (humour: 'ember' | 'tide' | 'moss' | 'gilt'): Shot => ({ kind: 'orb', humour });
export const kinds = (events: BattleEvent[]) => events.map((e) => e.kind);
export const eventOf = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) =>
  events.find((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);

/** An angle whose shot lands in this cell. */
export function angleTo(state: BattleState, at: CellRef): number {
  for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.002) {
    const { lands } = battle.trace(state, a);
    if (lands?.row === at.row && lands.col === at.col) return a;
  }
  throw new Error(`no shot reaches ${at.row},${at.col}`);
}
export function shoot(state: BattleState, shot: Shot, at: CellRef): BattleEvent[] {
  state.loaded = shot;
  return battle.act(state, { kind: 'fire', angle: angleTo(state, at) });
}

let made = 0;
/** Adds an enemy kind to the table and returns its id. By default it is one cell that waits a long time to do nothing much. */
export function foe(def: Partial<EnemyDef> = {}): string {
  const id = `test-foe-${made++}`;
  ENEMIES[id] = {
    id,
    name: id,
    health: 1000,
    poise: 1000,
    rooted: false,
    shape: [],
    pattern: [{ kind: 'strike', amount: 1, windup: 99 }],
    motes: 40,
    ...def,
  };
  return id;
}
