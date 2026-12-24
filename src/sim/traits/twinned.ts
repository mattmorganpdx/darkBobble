import { harm } from '../combat';
import { choose, defOf, intentOf, living } from '../enemies';
import { cellAt, inField } from '../grid';
import type { Turn } from '../turn';
import type { Cell, CellRef, Enemy } from '../types';
import { recall, remember, work } from './kit';
import type { Trait } from './trait';

/** The phase in which what they grow is already chained, and the one in which they come together. */
const BINDS = 1;
const MEETS = 2;

const twinOf = ({ state }: Turn, enemy: Enemy): Enemy | undefined => living(state).find((e) => e !== enemy && defOf(e).traits?.includes('twinned'));

/** One column nearer to the other, whatever was there going round behind. Every cell of it is told, moved or not. */
function step(turn: Turn, enemy: Enemy, twin: Enemy): void {
  const { rows } = turn.state;
  const by = Math.sign(twin.cells[0].col - enemy.cells[0].col);
  const to = enemy.cells.map(({ row, col }) => ({ row, col: col + by }));
  const isIn = (cells: CellRef[], at: CellRef): boolean => cells.some((c) => c.row === at.row && c.col === at.col);
  const ahead = to.filter((at) => !isIn(enemy.cells, at));
  if (ahead.some((at) => !inField(at.row, at.col) || cellAt(rows, at)?.kind === 'enemy')) return;
  const behind = enemy.cells.filter((at) => !isIn(to, at));
  const left: Array<{ at: CellRef; cell: Cell | null }> = behind.map((at) => ({ at, cell: cellAt(rows, ahead.find((a) => a.row === at.row)!) }));
  enemy.cells = to;
  work(turn, enemy, 'twinned', [...to.map((at) => ({ at, cell: { kind: 'enemy' as const, id: enemy.id } })), ...left]);
}

/**
 * Two with one life between them. What either loses or mends, both do. Hurt in the same turn, they lose the thread, and
 * whichever was about to mend goes on to what comes next. They never act on the same turn. Toward the end they come together.
 */
export const twinned: Trait = {
  harmed(turn, enemy) {
    const { state, events } = turn;
    const twin = twinOf(turn, enemy);
    // Level already: this was only its share of the other's.
    if (!twin || twin.health <= enemy.health) return;
    remember(enemy, 'hurt', state.turn);
    harm(turn, twin, [{ source: 'perk', amount: twin.health - enemy.health, crit: false, weak: false }], false);
    if (enemy.health === 0 || recall(twin, 'hurt') !== state.turn) return;
    const mending = [enemy, twin].filter((e) => e.intent.kind === 'mend');
    if (mending.length > 0) work(turn, enemy, 'twinned');
    for (const e of mending) {
      choose(state, e, e.step + 1);
      events.push(intentOf(e));
    }
  },
  act(turn, enemy, action) {
    const { events } = turn;
    const twin = twinOf(turn, enemy);
    if (!twin) return;
    if (action.kind === 'mend') {
      const amount = enemy.health - twin.health;
      twin.health = enemy.health;
      if (amount > 0) events.push({ kind: 'act', enemy: enemy.id, action: { ...action }, cells: [], mended: { enemy: twin.id, amount, health: twin.health } });
    }
    const last = events.at(-1);
    if (action.kind === 'grow' && enemy.phase >= BINDS && last?.kind === 'act') {
      const grown = last.cells.flatMap(({ at, cell }) => (cell?.kind === 'orb' ? [{ at, cell: { ...cell, mod: 'chained' as const } }] : []));
      if (grown.length > 0) work(turn, enemy, 'twinned', grown);
    }
    if (enemy.phase >= MEETS) step(turn, enemy, twin);
  },
  turnStart(turn, enemy) {
    const twin = twinOf(turn, enemy);
    if (!twin || enemy.id < twin.id || enemy.countdown !== twin.countdown) return;
    enemy.countdown += Math.max(1, enemy.intent.windup >> 1);
    turn.events.push(intentOf(enemy));
  },
};
