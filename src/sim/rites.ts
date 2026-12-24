// Rites: what each effect may be aimed at, when it would come to anything, and what it does (GDD §5.4).
import { rngOf } from '../core/rng';
import { harm, hurtEnemies } from './combat';
import { isGuarded, living } from './enemies';
import { cellAt, neighbours } from './grid';
import { harmFactor } from './modifiers';
import { pushBack } from './press';
import { choices, refresh } from './queue';
import { traitsOf } from './traits';
import { addCharge, bare, dropLoose, free, payOut, setBoon, type Turn } from './turn';
import type { BattleState, Cell, CellRef, Command, Humour, RiteEffect } from './types';

type Target = Extract<Command, { kind: 'rite' }>['target'];

/**
 * What the player must pick for `Command.target`. `none`: nothing. `humour`: a humour, or an orb of it. `enemy`: a cell
 * of an enemy. `blight`: a stone or a cursed orb.
 */
export type RiteTarget = 'none' | 'humour' | 'enemy' | 'blight';

export const RITE_RULES: Record<RiteEffect['kind'], { target: RiteTarget; takesTurn: boolean }> = {
  load: { target: 'none', takesTurn: false },
  unbind: { target: 'humour', takesTurn: true },
  still: { target: 'none', takesTurn: false },
  lamplight: { target: 'none', takesTurn: false },
  reprieve: { target: 'none', takesTurn: false },
  bolt: { target: 'enemy', takesTurn: true },
  ward: { target: 'none', takesTurn: false },
  mend: { target: 'none', takesTurn: false },
  absolve: { target: 'blight', takesTurn: false },
};

/** What a rite would act on. */
interface Reach {
  cells: CellRef[];
  enemies: number[];
}

const cellsWhere = ({ rows }: BattleState, test: (cell: Cell) => boolean): CellRef[] =>
  rows.flatMap((cells, row) => cells.flatMap((cell, col) => (cell && test(cell) ? [{ row, col }] : [])));
const isBlighted = (cell: Cell | null): boolean => cell?.kind === 'stone' || (cell?.kind === 'orb' && cell.mod === 'cursed');

function humourOf(state: BattleState, target: Target): Humour | null {
  if (typeof target !== 'object') return target ?? null;
  const cell = cellAt(state.rows, target);
  return cell?.kind === 'orb' ? cell.humour : null;
}

/** `null` if the rite cannot be aimed there or would come to nothing. */
function reachOf(state: BattleState, effect: RiteEffect, target: Target): Reach | null {
  const { boons, player } = state;
  const on = (cells: CellRef[], enemies: number[] = []): Reach | null => (cells.length + enemies.length > 0 ? { cells, enemies } : null);
  const plainly = (worth: boolean): Reach | null => (worth ? { cells: [], enemies: [] } : null);
  const cell = typeof target === 'object' ? cellAt(state.rows, target) : null;
  switch (effect.kind) {
    case 'load':
      return plainly(state.loaded.kind !== effect.shot);
    case 'unbind': {
      const humour = humourOf(state, target);
      return on(cellsWhere(state, (c) => c.kind === 'orb' && c.humour === humour));
    }
    case 'still':
      return boons.still > 0 ? null : on([], living(state).map((e) => e.id));
    case 'lamplight':
      return on(cellsWhere(state, (c) => c.kind === 'orb' && c.mod === 'fog')) ?? plainly(state.loadout.queueDepth < effect.depth);
    case 'reprieve':
      return plainly(state.pressed > 0);
    case 'bolt':
      return cell?.kind === 'enemy' && !isGuarded(state.enemies[cell.id]) ? on([], [cell.id]) : null;
    case 'ward':
      return plainly(boons.ward === 0);
    case 'mend':
      return plainly(boons.mend === 0 && player.health < player.maxHealth);
    case 'absolve':
      return typeof target === 'object' && isBlighted(cell) ? on([target, ...neighbours(target)].filter((at) => isBlighted(cellAt(state.rows, at)))) : null;
  }
}

/** Every cell that would do as the target of an aimed rite, for showing where to tap. Empty for the others. */
export function riteTargets(state: BattleState, slot: number): CellRef[] {
  const rite = state.loadout.rites[slot];
  if (!rite || RITE_RULES[rite.effect.kind].target === 'none') return [];
  return cellsWhere(state, () => true).filter((at) => reachOf(state, rite.effect, at));
}

/** Whether `act` would allow a rite. For an aimed one with no target given, whether there is any target it would allow. */
export function canCast(state: BattleState, slot: number, target?: Target): boolean {
  const rite = state.loadout.rites[slot];
  if (!rite || state.phase !== 'playing' || state.charge < rite.cost) return false;
  if (target === undefined && RITE_RULES[rite.effect.kind].target !== 'none') return riteTargets(state, slot).length > 0;
  return reachOf(state, rite.effect, target) !== null;
}

/** Pays for a rite and does what it does, short of ending the turn. Ask `canCast` first. */
export function cast(turn: Turn, slot: number, target: Target): void {
  const { state, events } = turn;
  const { id, cost, effect } = state.loadout.rites[slot];
  const { cells, enemies } = reachOf(state, effect, target)!;
  events.push({ kind: 'rite', slot, id, effect: effect.kind, cells, enemies });
  addCharge(turn, -cost);
  switch (effect.kind) {
    case 'load':
      turn.gifted = { kind: effect.shot };
      break;
    case 'unbind': {
      const freed = free(turn, [{ humour: humourOf(state, target), cells }]);
      dropLoose(turn);
      payOut(turn);
      hurtEnemies(turn, { landed: [], freed });
      break;
    }
    case 'still':
      setBoon(turn, 'still', effect.phases);
      break;
    case 'lamplight':
      for (const at of cells) bare(turn, at);
      state.loadout = { ...state.loadout, queueDepth: Math.max(state.loadout.queueDepth, effect.depth) };
      refresh(state);
      break;
    case 'reprieve':
      pushBack(state, effect.rows, events);
      break;
    case 'bolt':
      harm(turn, state.enemies[enemies[0]], [{ source: 'rite', amount: state.loadout.power * effect.power * harmFactor(state), crit: false, weak: false }], true);
      break;
    case 'ward':
      setBoon(turn, 'ward', 1);
      break;
    case 'mend':
      state.mendAmount = Math.max(1, Math.round((state.player.maxHealth * effect.share) / effect.turns));
      setBoon(turn, 'mend', effect.turns);
      break;
    case 'absolve': {
      const humours = choices(state);
      for (const at of cells) {
        const was = state.rows[at.row][at.col];
        const cell: Cell = { kind: 'orb', humour: was?.kind === 'orb' ? was.humour : rngOf(state).pick(humours) };
        state.rows[at.row][at.col] = cell;
        events.push({ kind: 'reveal', at, cell: { ...cell } });
      }
      break;
    }
  }
  for (const enemy of living(state)) for (const trait of traitsOf(enemy)) if (enemy.health > 0) trait.cast?.(turn, enemy, effect);
}
