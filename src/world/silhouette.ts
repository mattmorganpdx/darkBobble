// The outline of a clot, before it has humours: a full ceiling row, then masses hung one below another from
// narrow necks. Cut a neck and everything under it falls. Outlines depend only on the distance from the centre
// line, so they are symmetric by construction.

import type { rngOf } from '../core/rng';
import { allCells, floating, fromCentre, makeGrid, mirror, type Grid } from './grid';
import type { ShapeKind } from './types';

type Rng = ReturnType<typeof rngOf>;

export interface Silhouette {
  filled: Grid<boolean>;
  necks: Grid<boolean>;
}

interface Shape {
  /** Distance from the centre line of the neck it hangs by. */
  join: number;
  /** Whether a cell `d` from the centre line is part of it, `t` of the way down (0 to 1). */
  fills: (d: number, t: number) => boolean;
}

/** All but `curtain` leave the outside column or the middle open, so a bank shot can reach the neck above. */
const SHAPES: Record<ShapeKind, Shape> = {
  bulb: { join: 0, fills: (d, t) => d <= 1.5 + 1.4 * Math.sin(Math.PI * t) },
  pendant: { join: 0, fills: (d, t) => d <= 2.6 - 2.1 * t },
  censer: { join: 0, fills: (d, t) => d <= 2.6 && !(d <= 1 && t > 0.3 && t < 0.8) },
  twins: { join: 2.25, fills: (d, t) => d >= 2.5 - 1.2 * Math.sin(Math.PI * t) },
  curtain: { join: 0, fills: () => true },
};

const MIN_MASS = 3;
const MAX_MASS = 5;

export function drawSilhouette(rows: number, pool: ShapeKind[], density: number, rng: Rng): Silhouette {
  const filled = makeGrid(rows, false);
  const necks = makeGrid(rows, false);
  const fillRow = (row: number, test: (d: number) => boolean, into = filled): void => {
    filled[row].forEach((_, col) => {
      if (test(fromCentre({ row, col }))) into[row][col] = true;
    });
  };

  fillRow(0, () => true);
  let bottom = 0;
  let last: ShapeKind | null = null;
  while (bottom < rows - 1) {
    const choices = pool.filter((k) => k !== last);
    const kind: ShapeKind = rng.pick(choices.length ? choices : pool);
    const shape = SHAPES[kind];
    last = kind;

    const left = rows - 1 - bottom;
    const neck = left >= 7 && rng.chance(0.3) ? 3 : 2;
    let mass = MIN_MASS + rng.int(MAX_MASS - MIN_MASS + 1);
    // Too little left for another neck and mass: this one runs to the bottom.
    if (left - neck - mass < 2 + MIN_MASS) mass = left - neck;

    widenToJoin(filled, bottom, shape.join);
    for (let i = 1; i <= neck; i++) {
      fillRow(bottom + i, (d) => Math.abs(d - shape.join) <= 0.5);
      fillRow(bottom + i, (d) => Math.abs(d - shape.join) <= 0.5, necks);
    }
    for (let i = 0; i < mass; i++) fillRow(bottom + neck + 1 + i, (d) => shape.fills(d, i / (mass - 1)));
    bottom += neck + mass;
  }

  knockHoles(filled, necks, density, rng);
  return { filled, necks };
}

/** Extends the bottom row of a mass in or out until the next neck has something to hang from. */
function widenToJoin(filled: Grid<boolean>, row: number, join: number): void {
  const spans = filled[row].flatMap((on, col) => (on ? [fromCentre({ row, col })] : []));
  const low = Math.min(join, ...spans) - 0.3;
  const high = Math.max(join, ...spans) + 0.3;
  filled[row].forEach((_, col) => {
    const d = fromCentre({ row, col });
    if (d >= low && d <= high) filled[row][col] = true;
  });
}

function knockHoles(filled: Grid<boolean>, necks: Grid<boolean>, density: number, rng: Rng): void {
  for (const c of allCells(filled.length)) {
    const m = mirror(c);
    if (c.row === 0 || c.col > m.col || !filled[c.row][c.col] || necks[c.row][c.col]) continue;
    if (!rng.chance(1 - density)) continue;
    filled[c.row][c.col] = filled[m.row][m.col] = false;
    if (!filled[c.row].some(Boolean) || floating(filled).length > 0) filled[c.row][c.col] = filled[m.row][m.col] = true;
  }
}
