// Pure helpers on the 8/7 offset hex grid. An empty cell is anything falsy.

import { COLS, cellCentre, rowLength, type CellRef } from '../sim/types';

export type Grid<T> = T[][];

export function makeGrid<T>(rows: number, value: T): Grid<T> {
  return Array.from({ length: rows }, (_, row) => Array.from({ length: rowLength(row) }, () => value));
}

/** Touching cells that exist in a grid of `rows` rows. */
export function neighbours({ row, col }: CellRef, rows: number): CellRef[] {
  // Odd rows sit half an orb to the right.
  const left = row % 2 === 0 ? col - 1 : col;
  return [
    { row, col: col - 1 },
    { row, col: col + 1 },
    { row: row - 1, col: left },
    { row: row - 1, col: left + 1 },
    { row: row + 1, col: left },
    { row: row + 1, col: left + 1 },
  ].filter((c) => c.row >= 0 && c.row < rows && c.col >= 0 && c.col < rowLength(c.row));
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

/** The cells of an enemy: its anchor, then `EnemyDef.shape` in axial steps from it. */
export function shapeCells(at: CellRef, shape: Array<{ dq: number; dr: number }>): CellRef[] {
  const shift = (row: number): number => (row - (row & 1)) / 2;
  const q = at.col - shift(at.row);
  return [at, ...shape.map(({ dq, dr }) => ({ row: at.row + dr, col: q + dq + shift(at.row + dr) }))];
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
