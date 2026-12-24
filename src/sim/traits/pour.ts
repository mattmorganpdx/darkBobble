import { cellAt, cellKey, lowestRow, neighbours } from '../grid';
import { GROW_MARGIN } from '../tuning';
import { VIGIL_ROW, type Cell, type CellRef } from '../types';
import { work } from './kit';
import type { Trait } from './trait';

/** Cells one pouring fills. */
const LADLE = 5;

/**
 * The Founder: on the turn it petrifies, stone runs into the holes made that same turn, from the top down, wherever there
 * is something beside them to set against. Never on the ceiling, where stone could not be cut loose, nor against the
 * Founder, who would be walled in, nor nearer the vigil line than the Gloam may grow.
 */
export const pour: Trait = {
  act(turn, enemy, action) {
    if (action.kind !== 'petrify') return;
    const { rows, scroll } = turn.state;
    const lowest = Math.max(VIGIL_ROW - GROW_MARGIN - 1 + scroll, lowestRow(rows));
    const near = new Set(enemy.cells.flatMap(neighbours).map(cellKey));
    const holes = turn.events
      .flatMap((e): CellRef[] => (e.kind === 'pop' ? e.cells : e.kind === 'fall' ? e.cells.map((c) => c.at) : []))
      .filter((at) => at.row > 0 && at.row <= lowest && !near.has(cellKey(at)))
      .sort((a, b) => cellKey(a) - cellKey(b));
    const stone: Cell = { kind: 'stone' };
    const set = new Map<number, { at: CellRef; cell: Cell }>();
    for (const at of holes) {
      const holds = neighbours(at).some((n) => cellAt(rows, n) || set.has(cellKey(n)));
      if (set.size < LADLE && holds && !cellAt(rows, at)) set.set(cellKey(at), { at, cell: stone });
    }
    work(turn, enemy, 'pour', [...set.values()]);
  },
};
