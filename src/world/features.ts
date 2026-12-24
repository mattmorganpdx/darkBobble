// What runs through a clot besides humours: stone before it is painted, and what is wrong with its orbs after. `FEATURES`
// in ./types says what each is. Everything here is mirrored, and leaves the ceiling row alone.
import type { rngOf } from '../core/rng';
import type { Cell, CellRef, OrbMod } from '../sim/types';
import { mirror, neighbours, sameCell, type Grid } from './grid';
import type { FeatureKind } from './types';

type Rng = ReturnType<typeof rngOf>;

interface Task {
  board: Grid<Cell | null>;
  /** Of the clot, 0 to 1. */
  share: number;
  rng: Rng;
}
interface StoneTask extends Task {
  suits(c: CellRef): boolean;
  /** Cells of stone there is room for. */
  most: number;
}
interface Rule {
  /** Before the orbs are painted in. */
  stone?(task: StoneTask): void;
  /** After. */
  mark?(task: Task): void;
}

/** Goes at which a formation may come to nothing before no more are tried. */
const TRIES = 40;

/** Down and to one side, cell by cell, as far as `goes` allows. */
function slant(from: CellRef, length: number, side: 0 | 1, rows: number, goes: (c: CellRef) => boolean): CellRef[] {
  const line: CellRef[] = [];
  let at: CellRef | undefined = from;
  while (at && line.length < length && goes(at)) {
    line.push(at);
    const next: CellRef = { row: at.row + 1, col: at.col + side - (at.row % 2 === 0 ? 1 : 0) };
    at = neighbours(at, rows).find((n) => sameCell(n, next));
  }
  return line;
}

const veins = ({ board, share, rng, suits, most }: StoneTask): void => {
  const open = board.flatMap((cells, row) => cells.flatMap((_, col) => (suits({ row, col }) ? [{ row, col }] : [])));
  let left = Math.min(Math.round(open.length * share), most);
  for (let tries = 0; left > 0 && tries < TRIES; tries++) {
    const line = slant(rng.pick(open), 3 + rng.int(4), rng.chance(0.5) ? 1 : 0, board.length, (c) => suits(c) && suits(mirror(c)));
    // Two cells of stone are a pebble, not a vein.
    if (line.length < 3) continue;
    for (const c of line) {
      if (left <= 0) break;
      for (const at of [c, mirror(c)]) {
        if (board[at.row][at.col]) continue;
        board[at.row][at.col] = { kind: 'stone' };
        left--;
      }
    }
  }
};

/** Marks orbs that have nothing wrong with them, a formation at a time, until the share is reached. */
const marking =
  (mod: OrbMod, formation: (task: Task, plain: CellRef[], isPlain: (c: CellRef) => boolean) => CellRef[]) =>
  (task: Task): void => {
    const { board, share } = task;
    const isPlain = ({ row, col }: CellRef): boolean => {
      const cell = board[row]?.[col];
      return row > 0 && cell?.kind === 'orb' && !cell.mod;
    };
    const plain = (): CellRef[] => board.flatMap((cells, row) => cells.flatMap((_, col) => (isPlain({ row, col }) ? [{ row, col }] : [])));
    let left = Math.round(plain().length * share);
    for (let tries = 0; left > 0 && tries < TRIES; tries++) {
      const open = plain();
      if (open.length === 0) return;
      for (const c of formation(task, open, isPlain)) {
        for (const at of [c, mirror(c)]) {
          const cell = board[at.row][at.col];
          if (cell?.kind !== 'orb' || !isPlain(at)) continue;
          board[at.row][at.col] = { ...cell, mod };
          left--;
        }
      }
    }
  };

/** Every cell of so many rows, from the row of one of these. */
const band = (deep: (rng: Rng) => number) => ({ board, rng }: Task, open: CellRef[]): CellRef[] => {
  const { row } = rng.pick(open);
  return board.slice(row, row + deep(rng)).flatMap((cells, i) => cells.map((_, col) => ({ row: row + i, col })));
};

function pocket({ board, rng }: Task, open: CellRef[], isPlain: (c: CellRef) => boolean): CellRef[] {
  const cells = [rng.pick(open)];
  const size = 3 + rng.int(3);
  while (cells.length < size) {
    const edge = cells.flatMap((c) => neighbours(c, board.length)).filter((n) => isPlain(n) && !cells.some((c) => sameCell(c, n)));
    if (edge.length === 0) break;
    cells.push(rng.pick(edge));
  }
  return cells;
}

const seam = ({ board, rng }: Task, open: CellRef[], isPlain: (c: CellRef) => boolean): CellRef[] => slant(rng.pick(open), 3 + rng.int(3), rng.chance(0.5) ? 1 : 0, board.length, isPlain);

export const FEATURE_RULES: Record<FeatureKind, Rule> = {
  veins: { stone: veins },
  chains: { mark: marking('chained', band(() => 1)) },
  fog: { mark: marking('fog', band((rng) => 2 + rng.int(2))) },
  curse: { mark: marking('cursed', pocket) },
  embers: { mark: marking('ember', seam) },
};
