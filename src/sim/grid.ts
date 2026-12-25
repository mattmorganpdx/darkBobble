// The 8/7 offset hex grid: neighbours, matching and what hangs from what.
import { MATCH_SIZE } from './tuning';
import { cellCentre, COLS, HUMOURS, rowLength, type Cell, type CellRef, type Humour } from './types';

export type Rows = Array<Array<Cell | null>>;

export const inField = (row: number, col: number): boolean => row >= 0 && col >= 0 && col < rowLength(row);
export const cellAt = (rows: Rows, at: CellRef): Cell | null => rows[at.row]?.[at.col] ?? null;
/** Orbs and wilds: the cells that hold a soul. */
export const isSoul = (cell: Cell | null): boolean => cell?.kind === 'orb' || cell?.kind === 'wild';
/** One number per cell. Rows are at most 8 long. */
export const cellKey = (at: CellRef): number => at.row * 8 + at.col;

/** The up to six cells touching this one that are inside the field. They may be below the last row. */
export function neighbours(at: CellRef): CellRef[] {
  const { row, col } = at;
  const left = row % 2 === 0 ? col - 1 : col;
  return [
    { row, col: col - 1 },
    { row, col: col + 1 },
    { row: row - 1, col: left },
    { row: row - 1, col: left + 1 },
    { row: row + 1, col: left },
    { row: row + 1, col: left + 1 },
  ].filter((n) => inField(n.row, n.col));
}

/** The cells of an enemy: its anchor, then `EnemyDef.shape` in axial steps from it. */
export function shapeCells(at: CellRef, shape: Array<{ dq: number; dr: number }>): CellRef[] {
  const shift = (row: number): number => (row - (row & 1)) / 2;
  const q = at.col - shift(at.row);
  return [at, ...shape.map(({ dq, dr }) => ({ row: at.row + dr, col: q + dq + shift(at.row + dr) }))];
}

/** Orb diameters between two cells. */
export function distance(a: CellRef, b: CellRef): number {
  const p = cellCentre(a.row, a.col);
  const q = cellCentre(b.row, b.col);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/** Row of the lowest occupied cell, or -1 when the clot is gone. */
export function lowestRow(rows: Rows): number {
  for (let row = rows.length - 1; row >= 0; row--) if (rows[row].some((c) => c)) return row;
  return -1;
}

/** Puts a cell on the board, adding rows below when it lands past the last one. */
export function place(rows: Rows, at: CellRef, cell: Cell): void {
  while (rows.length <= at.row) rows.push(new Array<Cell | null>(rowLength(rows.length)).fill(null));
  rows[at.row][at.col] = cell;
}

/** Everything reachable from `from` through cells that pass, nearest first. */
export function flood<T>(rows: ReadonlyArray<readonly T[]>, from: CellRef[], pass: (cell: NonNullable<T>) => boolean): CellRef[] {
  const seen = new Set(from.map(cellKey));
  const found = [...from];
  for (let i = 0; i < found.length; i++) {
    for (const n of neighbours(found[i])) {
      const cell = rows[n.row]?.[n.col];
      if (!cell || seen.has(cellKey(n)) || !pass(cell)) continue;
      seen.add(cellKey(n));
      found.push(n);
    }
  }
  return found;
}

/**
 * Occupied cells with no path to the ceiling or to one of `anchors`, top row first. An empty cell is anything falsy.
 * Asked several times a turn, and thousands of times a shot by the bots, so it makes nothing it does not return.
 */
export function floating(rows: ReadonlyArray<readonly unknown[]>, anchors: CellRef[] = []): CellRef[] {
  const held = new Uint8Array(rows.length * 8);
  const found: number[] = [];
  const hold = (row: number, col: number): void => {
    if (!inField(row, col) || !rows[row]?.[col] || held[row * 8 + col]) return;
    held[row * 8 + col] = 1;
    found.push(row * 8 + col);
  };
  for (let col = 0; col < COLS; col++) hold(0, col);
  for (const { row, col } of anchors) hold(row, col);
  for (let i = 0; i < found.length; i++) {
    const row = found[i] >> 3;
    const col = found[i] & 7;
    const left = row % 2 === 0 ? col - 1 : col;
    hold(row, col - 1);
    hold(row, col + 1);
    hold(row - 1, left);
    hold(row - 1, left + 1);
    hold(row + 1, left);
    hold(row + 1, left + 1);
  }
  const loose: CellRef[] = [];
  for (let row = 0; row < rows.length; row++) for (let col = 0; col < rows[row].length; col++) if (rows[row][col] && !held[row * 8 + col]) loose.push({ row, col });
  return loose;
}

export interface Match {
  humour: Humour | null;
  cells: CellRef[];
}

/**
 * The groups that go free when the orb at `at` lands. A coloured orb makes at most one. A wild can finish several at
 * once, one per humour it touches; a wild shared by two groups is listed only in the first.
 */
export function matchesAt(rows: Rows, at: CellRef): Match[] {
  const cell = cellAt(rows, at);
  if (cell?.kind !== 'orb' && cell?.kind !== 'wild') return [];
  const taken = new Set<number>();
  const matches: Match[] = [];
  for (const humour of cell.kind === 'orb' ? [cell.humour] : HUMOURS) {
    const group = flood(rows, [at], (c) => c.kind === 'wild' || (c.kind === 'orb' && c.humour === humour));
    if (group.length < MATCH_SIZE || !group.some((ref) => cellAt(rows, ref)?.kind === 'orb')) continue;
    const cells = group.filter((ref) => !taken.has(cellKey(ref)));
    cells.forEach((ref) => taken.add(cellKey(ref)));
    matches.push({ humour, cells });
  }
  if (matches.length > 0 || cell.kind === 'orb') return matches;
  const wilds = flood(rows, [at], (c) => c.kind === 'wild');
  return wilds.length >= MATCH_SIZE ? [{ humour: null, cells: wilds }] : [];
}
