import { rngOf } from '../../core/rng';
import { defOf } from '../enemies';
import { cellAt, cellKey, flood, lowestRow, neighbours, shapeCells } from '../grid';
import { wound } from '../perks';
import { choices } from '../queue';
import { GROW_MARGIN, MATCH_SIZE } from '../tuning';
import { dropLoose, type Turn } from '../turn';
import { VIGIL_ROW, type BattleState, type Cell, type CellRef, type Enemy, type EnemyAction, type Humour } from '../types';
import { intend } from './intend';
import { recall, remember, work } from './kit';
import type { Trait } from './trait';

/** The gap in its shape where it holds its next orb: an orb of the clot like any other, so it can be freed out of its hands. */
const CUP = { dq: -1, dr: 2 };
/** Harm for each orb of a match it makes, and the most orbs that count. In the first area's numbers, as is the phial. */
const MATCHED = 5;
const MOST_MATCHED = 6;
const PHIAL: EnemyAction = { kind: 'mend', amount: 190, windup: 2 };

const cupOf = (enemy: Enemy): CellRef => shapeCells(enemy.cells[0], [CUP])[1];
const orb = (humour: Humour): Cell => ({ kind: 'orb', humour });
const isPlain = (cell: Cell | null, humour: Humour): boolean => cell?.kind === 'orb' && !cell.mod && cell.humour === humour;

/** The empty cell in view where this orb would join the most of its humour, and what it would join. It throws from above, so of equals the highest. */
function aimFor(state: BattleState, cup: CellRef, humour: Humour): { at: CellRef; group: CellRef[] } | null {
  const { rows, scroll } = state;
  const rng = rngOf(state);
  const lowest = Math.max(VIGIL_ROW - GROW_MARGIN - 1 + scroll, lowestRow(rows));
  let best: { at: CellRef; group: CellRef[] } | null = null;
  let bestWorth = -Infinity;
  for (let row = Math.max(0, scroll); row <= lowest; row++) {
    for (const [col, cell] of (rows[row] ?? []).entries()) {
      const at = { row, col };
      if (cell || cellKey(at) === cellKey(cup) || !neighbours(at).some((n) => cellAt(rows, n))) continue;
      const group = flood(rows, [at], (c) => isPlain(c, humour));
      const worth = Math.min(group.length, MOST_MATCHED) - 0.05 * (row - scroll) - 0.01 * rng.float();
      if (worth > bestWorth) [best, bestWorth] = [{ at, group }, worth];
    }
  }
  return best;
}

/** Gives back how many orbs of a match it made, none if it made none. */
function throwOrb(turn: Turn, enemy: Enemy, cup: CellRef, humour: Humour): number {
  const { state } = turn;
  // It is out of the cup before it is aimed, so that it cannot be joined to itself.
  state.rows[cup.row][cup.col] = null;
  const aim = aimFor(state, cup, humour);
  if (!aim) {
    state.rows[cup.row][cup.col] = orb(humour);
    return 0;
  }
  work(turn, enemy, 'rival', [{ at: cup, cell: null }, { at: aim.at, cell: orb(humour) }]);
  if (aim.group.length < MATCH_SIZE) return 0;
  work(turn, enemy, 'rival', aim.group.map((at) => ({ at, cell: null })));
  return aim.group.length;
}

/**
 * It plays your game. For a `grow` of nothing it throws the orb in its cup to where the most of that humour hang together:
 * three or more go free, and strike you. Then it loads again, or only loads, if the cup was empty. It drinks once, and at
 * the last it changes the orb in its cup for the next in yours.
 */
export const rival: Trait = {
  act(turn, enemy, { kind, amount }) {
    const { state } = turn;
    if (kind !== 'grow' || amount > 0) return;
    const cup = cupOf(enemy);
    const held = cellAt(state.rows, cup);
    const matched = held?.kind === 'orb' ? throwOrb(turn, enemy, cup, held.humour) : 0;
    const left = cellAt(state.rows, cup);
    if (!left || left.kind === 'stone') work(turn, enemy, 'rival', [{ at: cup, cell: orb(rngOf(state).pick(choices(state))) }]);
    if (matched === 0) return;
    // What it has cut loose falls before the blow, which may be the last.
    dropLoose(turn);
    wound(turn, Math.round(MATCHED * Math.min(matched, MOST_MATCHED) * state.scale.harm), enemy.id);
  },
  phase(turn, enemy) {
    if (recall(enemy, 'drank')) return;
    remember(enemy, 'drank', 1);
    intend(turn, enemy, PHIAL);
  },
  turnStart(turn, enemy) {
    const { state } = turn;
    if (enemy.phase < (defOf(enemy).phases?.length ?? 0)) return;
    const cup = cupOf(enemy);
    const [yours, its] = [state.queue[0], cellAt(state.rows, cup)];
    if (yours?.kind !== 'orb' || its?.kind !== 'orb' || yours.humour === its.humour) return;
    // The queue offers no humour the clot has lost, so the last of one stays where it is.
    if (!state.rows.some((cells, row) => cells.some((c, col) => c?.kind === 'orb' && c.humour === its.humour && cellKey({ row, col }) !== cellKey(cup)))) return;
    state.queue[0] = { kind: 'orb', humour: its.humour };
    work(turn, enemy, 'rival', [{ at: cup, cell: orb(yours.humour) }]);
  },
};
