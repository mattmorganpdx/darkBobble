// What one turn adds up as it goes, and the ways orbs leave the clot: popping, bursting and falling.
import { cellAt, cellKey, floating, isSoul, neighbours } from './grid';
import { defOf, isRooted, living } from './enemies';
import { modified, moteFactor } from './modifiers';
import { CURSE_PER_ORB, FULL_CURSE, MOTES_PER_DROP, MOTES_PER_POP } from './tuning';
import { next } from '../core/rng';
import type { BattleEvent, BattleState, Boons, Cell, CellRef, Enemy, Humour, LootRoll, PerkTrigger, RelicKind, Shot } from './types';

export interface Freed {
  at: CellRef;
  /** A wild goes free as the humour of the group it finished. */
  humour: Humour | null;
}

export interface Turn {
  state: BattleState;
  events: BattleEvent[];
  popped: number;
  /** Of those popped, the ones a `shatter` broke. They do not save a turn from being a miss. */
  broken: number;
  dropped: number;
  slain: number;
  /** Something fell, soul or not. */
  fell: boolean;
  /** A trait has changed the board, so something may have come loose. */
  stirred: boolean;
  /** Relics that have fallen and not yet been collected. */
  relics: Array<{ relic: RelicKind; value: number; from: CellRef }>;
  /** Relics that have been. */
  collected: RelicKind[];
  /** Motes for orbs freed since the last `payOut`, before the loadout's gain. */
  owed: number;
  /** What has happened that a perk may answer, until `settlePerks` sees to it. `enemy` is the one it happened to. */
  due: Array<{ on: PerkTrigger['on']; enemy?: number }>;
  /** What a perk has put in the sling, once this command is over. */
  gifted: Shot | null;
}

export const newTurn = (state: BattleState, events: BattleEvent[]): Turn => ({
  state,
  events,
  popped: 0,
  broken: 0,
  dropped: 0,
  slain: 0,
  fell: false,
  stirred: false,
  relics: [],
  collected: [],
  owed: 0,
  due: [],
  gifted: null,
});

export function gainMotes({ state, events }: Turn, amount: number): void {
  if (amount <= 0) return;
  state.player.motes += amount;
  events.push({ kind: 'motes', amount, total: state.player.motes });
}

export function payOut(turn: Turn): void {
  gainMotes(turn, Math.round(turn.owed * moteFactor(turn.state) * turn.state.scale.motes));
  turn.owed = 0;
}

export function setBoon({ state, events }: Turn, boon: keyof Boons, left: number): void {
  state.boons = { ...state.boons, [boon]: left };
  events.push({ kind: 'boon', boon, left });
}

/** These four give back whether they changed anything. */
export function heal({ state, events }: Turn, most: number, source: Extract<BattleEvent, { kind: 'heal' }>['source']): boolean {
  const { player } = state;
  const amount = Math.min(most, player.maxHealth - player.health);
  if (amount <= 0) return false;
  player.health += amount;
  events.push({ kind: 'heal', amount, health: player.health, phials: player.phials, source });
  return true;
}

export function addCharge({ state, events }: Turn, by: number): boolean {
  const { charge, chargeMax } = state;
  // To the hundredth, or the fractions a charge rate leaves would keep a full bar a hair short of a rite's cost.
  state.charge = Math.round(100 * Math.max(0, Math.min(chargeMax, charge + by))) / 100;
  const amount = Math.round(100 * (state.charge - charge)) / 100;
  if (amount === 0) return false;
  events.push({ kind: 'charge', amount, charge: state.charge, max: chargeMax });
  return true;
}

export function liftCurse({ state, events }: Turn, most: number): boolean {
  const { player } = state;
  const amount = Math.min(most, player.curse);
  if (amount <= 0 || player.hollowed) return false;
  player.curse -= amount;
  events.push({ kind: 'curse', amount: -amount, curse: player.curse, hollowed: false });
  return true;
}

/** Clears all curse, and gives back the health hollowing took from the maximum. */
export function cure({ state, events }: Turn): boolean {
  const { player } = state;
  if (player.curse === 0 && !player.hollowed) return false;
  const amount = -player.curse;
  player.curse = 0;
  player.hollowed = false;
  player.maxHealth = state.loadout.maxHealth;
  events.push({ kind: 'curse', amount, curse: 0, hollowed: false });
  return true;
}

export function addCurse({ state, events }: Turn, raw: number): void {
  const { player } = state;
  const amount = Math.round(raw * modified(state, 'curseResist'));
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
export function bare({ state, events }: Turn, at: CellRef): void {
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

/** Notes something found. The roll is made from the generator's state without moving it on, so finding things changes nothing else. */
function find({ state, events }: Turn, source: LootRoll['source'], at: CellRef, found: { enemy?: Enemy; roll?: number } = {}): void {
  const { enemy } = found;
  const roll = found.roll ?? Math.floor(next(state.rng ^ Math.imul((enemy?.id ?? 0) + 1, 0x9e3779b1)).value * 2 ** 32);
  const loot: LootRoll = { source, ...(enemy && { enemy: enemy.def }), roll };
  state.loot = [...state.loot, loot];
  events.push({ kind: 'loot', loot: { ...loot }, at });
}

/** Takes in the relics that have fallen. */
export function collect(turn: Turn): void {
  for (const { relic, value, from } of turn.relics.splice(0)) {
    turn.events.push({ kind: 'collect', relic, value, from });
    turn.collected.push(relic);
    if (relic === 'motes' || relic === 'remnant') gainMotes(turn, value);
    else if (relic === 'chest') find(turn, 'chest', from, { roll: value });
    else if (relic === 'key') find(turn, 'key', from);
  }
}

/** Empties the enemy's cells and pays for it. It stays in `state.enemies`, dead, so ids keep pointing at the right place. */
export function slay(turn: Turn, enemy: Enemy): void {
  const { rows } = turn.state;
  const { cells } = enemy;
  for (const { row, col } of cells) rows[row][col] = null;
  enemy.health = 0;
  enemy.cells = [];
  turn.slain++;
  const motes = Math.round(defOf(enemy).motes * moteFactor(turn.state) * turn.state.scale.motes);
  turn.events.push({ kind: 'slain', enemy: enemy.id, cells, motes });
  gainMotes(turn, motes);
  find(turn, 'slain', cells[0], { enemy });
  turn.due.push({ on: 'slay', enemy: enemy.id });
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
  turn.owed += souls * MOTES_PER_DROP * modified(state, 'dropMotes');
  payOut(turn);
  for (const { at, cell } of fallen) if (cell.kind === 'relic') turn.relics.push({ relic: cell.relic, value: cell.value, from: at });
  for (const id of new Set(fallen.flatMap(({ cell }) => (cell.kind === 'enemy' ? [cell.id] : [])))) {
    const enemy = state.enemies[id];
    if (!enemy) continue;
    events.push({ kind: 'hurt', enemy: id, amount: enemy.health, source: 'drop', crit: false, weak: false, health: 0 });
    slay(turn, enemy);
  }
}
