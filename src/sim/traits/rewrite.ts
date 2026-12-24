import { defOf } from '../enemies';
import { cellKey, neighbours } from '../grid';
import { pushBack } from '../press';
import type { Turn } from '../turn';
import { VIGIL_ROW, type BattleState, type Cell, type CellRef, type Enemy } from '../types';
import { work } from './kit';
import type { Trait } from './trait';

/** Fewest orbs that make a line worth reading. */
const LINE = 3;

type Orb = Extract<Cell, { kind: 'orb' }>;

/** The orbs on screen, a row at a time, the lowest first. */
function lines({ rows, scroll }: BattleState): Array<Array<{ at: CellRef; cell: Orb }>> {
  const top = Math.max(0, scroll);
  return rows
    .slice(top, scroll + VIGIL_ROW)
    .map((cells, i) => cells.flatMap((cell, col) => (cell?.kind === 'orb' ? [{ at: { row: top + i, col }, cell }] : [])))
    .reverse();
}

const isLosing = (enemy: Enemy): boolean => enemy.phase > 0 && enemy.phase === defOf(enemy).phases?.length;

/** The lowest lines each become the next humour of the chamber's. What matched along a line still does, and what matched across two may not. */
function read(turn: Turn, enemy: Enemy): void {
  const { state } = turn;
  const { humours } = state;
  const next = lines(state).filter((line) => line.length >= LINE).slice(0, 1 + Math.min(1, enemy.phase)).flat();
  if (humours.length < 2 || next.length === 0) return;
  work(turn, enemy, 'rewrite', next.map(({ at, cell }) => ({ at, cell: { ...cell, humour: humours[(humours.indexOf(cell.humour) + 1) % humours.length] } })));
}

/** Fog over every plain orb on screen, but for those touching it. Those it lights. */
function darken(turn: Turn, enemy: Enemy): void {
  const beside = new Set(enemy.cells.flatMap(neighbours).map(cellKey));
  const changed = lines(turn.state).flat().flatMap(({ at, cell }) => {
    if (beside.has(cellKey(at))) return cell.mod === 'fog' ? [{ at, cell: { kind: 'orb' as const, humour: cell.humour } }] : [];
    return cell.mod ? [] : [{ at, cell: { ...cell, mod: 'fog' as const } }];
  });
  if (changed.length > 0) work(turn, enemy, 'rewrite', changed);
}

/**
 * The Reader's. Its `recolour` of 0 rewrites the lowest line, and the lowest two once it is hurt. In its last phase the
 * lamps go out as it comes to it, and again each time it has acted: what is uncovered between is there to be used. Parried,
 * it starts back from the page, and takes the clot up a row with it.
 */
export const rewrite: Trait = {
  phase(turn, enemy) {
    if (isLosing(enemy)) darken(turn, enemy);
  },
  stagger({ state, events }) {
    pushBack(state, 1, events);
  },
  act(turn, enemy, { kind, amount }) {
    if (kind === 'recolour' && amount === 0) read(turn, enemy);
    if (isLosing(enemy)) darken(turn, enemy);
  },
};
