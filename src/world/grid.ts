// Pure helpers on the 8/7 offset hex grid. An empty cell is anything falsy.

import { neighbours as touching } from '../sim/grid';
import { COLS, cellCentre, rowLength, type CellRef } from '../sim/types';

export { floating, shapeCells } from '../sim/grid';

export type Grid<T> = T[][];

export function makeGrid<T>(rows: number, value: T): Grid<T> {
  return Array.from({ length: rows }, (_, row) => Array.from({ length: rowLength(row) }, () => value));
}

/** Touching cells that exist in a grid of `rows` rows. */
export function neighbours(at: CellRef, rows: number): CellRef[] {
  return touching(at).filter((c) => c.row < rows);
}

export function mirror({ row, col }: CellRef): CellRef {
  return { row, col: rowLength(row) - 1 - col };
}

export function sameCell(a: CellRef, b: CellRef): boolean {
  return a.row === b.row && a.col === b.col;
}

/** Orb diameters between a cell and the centre line: 0, 1, 2, 3 on odd rows, 0.5 to 3.5 on even. */
export function fromCentre({ row, col }: CellRef): number {
  return Math.abs(cellCentre(row, col).x - COLS / 2);
}

export function allCells(rows: number): CellRef[] {
  return Array.from({ length: rows }, (_, row) => Array.from({ length: rowLength(row) }, (_, col) => ({ row, col }))).flat();
}
