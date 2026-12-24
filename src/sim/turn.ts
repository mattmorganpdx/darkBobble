// What one turn adds up as it goes, and the ways orbs leave the clot: popping, bursting and falling.
import { cellAt, cellKey, floating, isSoul, neighbours } from './grid';
import { defOf, isRooted, living } from './enemies';
import { CURSE_PER_ORB, FULL_CURSE, MOTES_PER_DROP, MOTES_PER_POP } from './tuning';
import type { BattleEvent, BattleState, Cell, CellRef, Enemy, Humour, RelicKind } from './types';

export interface Freed {
  at: CellRef;
  /** A wild goes free as the humour of the group it finished. */
  humour: Humour | null;
}

export interface Turn {
  state: BattleState;
  events: BattleEvent[];
  popped: number;
  dropped: number;
  slain: number;
  /** Something fell, soul or not. */
  fell: boolean;
  /** Relics that have fallen and not yet been collected. */
  relics: Array<{ relic: RelicKind; value: number; from: CellRef }>;
  /** Motes for orbs freed since the last `payOut`, before the loadout's gain. */
  owed: number;
}

export const newTurn = (state: BattleState, events: BattleEvent[]): Turn => ({ state, events, popped: 0, dropped: 0, slain: 0, fell: false, relics: [], owed: 0 });

export function gainMotes({ state, events }: Turn, amount: number): void {
  if (amount <= 0) return;
  state.player.motes += amount;
  events.push({ kind: 'motes', amount, total: state.player.motes });
}

export function payOut(turn: Turn): void {
  gainMotes(turn, Math.round(turn.owed * turn.state.loadout.moteGain));
  turn.owed = 0;
}

export function addCurse({ state, events }: Turn, amount: number): void {
  const { player } = state;
  if (amount <= 0 || player.hollowed) return;
  const before = player.curse;
  player.curse = Math.min(FULL_CURSE, before + amount);
  if (player.curse >= FULL_CURSE) {
    player.hollowed = true;
    player.maxHealth = Math.ceil(player.maxHealth / 2);
    player.health = Math.min(player.health, player.maxHealth);
  }
  events.push({ kind: 'curse', amount: player.curse - before, curse: player.curse, hollowed: player.hollowed });
}

/** Strips an orb's mod and says so. */
function bare({ state, events }: Turn, at: CellRef): void {
  const cell = cellAt(state.rows, at);
  if (cell?.kind !== 'orb') return;
  const plain: Cell = { kind: 'orb', humour: cell.humour };
  state.rows[at.row][at.col] = plain;
  events.push({ kind: 'reveal', at, cell: { ...plain } });
}

const isFogged = (cell: Cell | null): boolean => cell?.kind === 'orb' && cell.mod === 'fog';

/** Clears the fog from every orb touching one of these cells. */
export function liftFog(turn: Turn, around: CellRef[]): void {
  for (const at of around) for (const n of neighbours(at)) if (isFogged(cellAt(turn.state.rows, n))) bare(turn, n);
}

/**
 * Frees each group. A chained orb only loses its chain, an ember orb bursts and frees what touches it, a cursed orb
 * adds curse, and fog beside anything freed lifts. Returns what went free.
 */
export function free(turn: Turn, groups: Array<{ humour: Humour | null; cells: CellRef[] }>): Freed[] {
  const { rows } = turn.state;
  const freed: Freed[] = [];
  /** Chains broken now. One group or burst breaks a chain; the orb needs another turn to go free. */
  const broken = new Set<number>();
  let cursed = 0;
  const waiting = [...groups];
  for (const { humour, cells } of waiting) {
    const going: CellRef[] = [];
    const chained: CellRef[] = [];
    const bursting: CellRef[] = [];
    for (const at of cells) {
      const cell = cellAt(rows, at);
      if (!cell || !isSoul(cell) || broken.has(cellKey(at))) continue;
      const mod = cell.kind === 'orb' ? cell.mod : undefined;
      if (mod === 'chained') {
        broken.add(cellKey(at));
        chained.push(at);
        continue;
      }
      if (mod === 'ember') bursting.push(at);
      if (mod === 'cursed') cursed++;
      rows[at.row][at.col] = null;
      going.push(at);
      freed.push({ at, humour: cell.kind === 'orb' ? cell.humour : humour });
    }
    if (going.length > 0) turn.events.push({ kind: 'pop', cells: going, humour });
    for (const at of chained) bare(turn, at);
    for (const at of bursting) waiting.push({ humour: null, cells: neighbours(at) });
  }
  turn.popped += freed.length;
  turn.owed += freed.length * MOTES_PER_POP;
  liftFog(turn, freed.map((f) => f.at));
  addCurse(turn, cursed * CURSE_PER_ORB);
  return freed;
}

/** Empties the enemy's cells and pays for it. It stays in `state.enemies`, dead, so ids keep pointing at the right place. */
export function slay(turn: Turn, enemy: Enemy): void {
  const { rows, loadout } = turn.state;
  const { cells } = enemy;
  for (const { row, col } of cells) rows[row][col] = null;
  enemy.health = 0;
  enemy.cells = [];
  turn.slain++;
  const motes = Math.round(defOf(enemy).motes * loadout.moteGain);
  turn.events.push({ kind: 'slain', enemy: enemy.id, cells, motes });
  gainMotes(turn, motes);
}

/** Everything held by neither the ceiling nor a rooted Gloam falls. Gloam that fall die of it. */
export function dropLoose(turn: Turn): void {
  const { state, events } = turn;
  const anchors = living(state).filter(isRooted).flatMap((e) => e.cells);
  const fallen = floating(state.rows, anchors).map((at) => ({ at, cell: cellAt(state.rows, at)! }));
  if (fallen.length === 0) return;
  for (const { at } of fallen) state.rows[at.row][at.col] = null;
  events.push({ kind: 'fall', cells: fallen });
  turn.fell = true;
  const souls = fallen.filter((f) => isSoul(f.cell)).length;
  turn.dropped += souls;
  turn.owed += souls * MOTES_PER_DROP;
  payOut(turn);
  for (const { at, cell } of fallen) if (cell.kind === 'relic') turn.relics.push({ relic: cell.relic, value: cell.value, from: at });
  for (const id of new Set(fallen.flatMap(({ cell }) => (cell.kind === 'enemy' ? [cell.id] : [])))) {
    const enemy = state.enemies[id];
    if (!enemy) continue;
    events.push({ kind: 'hurt', enemy: id, amount: enemy.health, source: 'drop', crit: false, weak: false, health: 0 });
    slay(turn, enemy);
  }
}
