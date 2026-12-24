import type { Cell, CellRef } from '../types';
import { work } from './kit';
import type { Trait } from './trait';

/** Its `taint` of 0 comes down as a sheet: of the rows in view, from its own down, it curses every sound orb of the fullest, or the lowest of those. */
export const dust: Trait = {
  act(turn, enemy, { kind, amount }) {
    if (kind !== 'taint' || amount > 0) return;
    const { rows, scroll } = turn.state;
    let sheet: Array<{ at: CellRef; cell: Cell }> = [];
    for (let row = Math.max(scroll, enemy.cells[0].row); row < rows.length; row++) {
      const sound = rows[row].flatMap((cell, col) => (cell?.kind === 'orb' && !cell.mod ? [{ at: { row, col }, cell: { ...cell, mod: 'cursed' as const } }] : []));
      if (sound.length >= sheet.length) sheet = sound;
    }
    if (sheet.length > 0) work(turn, enemy, 'dust', sheet);
  },
};
