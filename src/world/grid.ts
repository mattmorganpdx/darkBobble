// Pure helpers on the 8/7 offset hex grid. An empty cell is anything falsy.

import { neighbours as touching } from '../sim/grid';
import { COLS, cellCentre, rowLength, type CellRef } from '../sim/types';

export { shapeCells } from '../sim/grid';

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

/** Marks every occupied cell joined to an occupied cell of the ceiling, or to one of `anchors`. */
export function heldUp(grid: Grid<unknown>, anchors: CellRef[] = []): Grid<boolean> {
  const held = makeGrid(grid.length, false);
  const stack: CellRef[] = [];
  const visit = (c: CellRef): void => {
    if (!grid[c.row][c.col] || held[c.row][c.col]) return;
    held[c.row][c.col] = true;
    stack.push(c);
  };
  for (let col = 0; col < rowLength(0); col++) visit({ row: 0, col });
  anchors.forEach(visit);
  for (let c = stack.pop(); c; c = stack.pop()) neighbours(c, grid.length).forEach(visit);
  return held;
}

export function allHeldUp(grid: Grid<unknown>): boolean {
  const held = heldUp(grid);
  return allCells(grid.length).every(({ row, col }) => !grid[row][col] || held[row][col]);
}
