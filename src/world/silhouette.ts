// The outline of a clot, before it has humours: a full ceiling row, and what hangs from it. Most have necks: cut one and
// everything under it falls. Outlines depend only on the distance from the centre line, so they are symmetric by
// construction. `OUTLINES` in ./types says what each is.

import type { rngOf } from '../core/rng';
import { allCells, floating, fromCentre, makeGrid, mirror, type Grid } from './grid';
import type { ChamberParams, OutlineKind, ShapeKind } from './types';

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

export function drawSilhouette({ outline = 'masses', rows, shapes, density }: Pick<ChamberParams, 'outline' | 'rows' | 'shapes' | 'density'>, rng: Rng): Silhouette {
  const filled = makeGrid(rows, false);
  const necks = makeGrid(rows, false);
  const sheet: Sheet = {
    filled,
    rows,
    fill(row, test, isNeck = false) {
      filled[row]?.forEach((_, col) => {
        if (!test(fromCentre({ row, col }))) return;
        filled[row][col] = true;
        if (isNeck) necks[row][col] = true;
      });
    },
  };
  sheet.fill(0, () => true);
  DRAW[outline](sheet, rng, shapes);
  knockHoles(filled, necks, density, rng);
  return { filled, necks };
}

/** What an outline is drawn on. The ceiling row is there already. */
interface Sheet {
  filled: Grid<boolean>;
  rows: number;
  /** Fills the cells of a row at the distances from the centre line that pass. Does nothing past the last row. */
  fill(row: number, test: (d: number) => boolean, isNeck?: boolean): void;
}

const DRAW: Record<OutlineKind, (sheet: Sheet, rng: Rng, shapes: ShapeKind[]) => void> = { masses, islands, pillar, lowCeiling, shaft };

function masses({ filled, rows, fill }: Sheet, rng: Rng, pool: ShapeKind[]): void {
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
    for (let i = 1; i <= neck; i++) fill(bottom + i, (d) => Math.abs(d - shape.join) <= 0.5, true);
    for (let i = 0; i < mass; i++) fill(bottom + neck + 1 + i, (d) => shape.fills(d, i / (mass - 1)));
    bottom += neck + mass;
  }
}

/** One down the middle, then one at each side, and so on. Between them is a single row with a single orb for each to hang by. */
function islands({ filled, rows, fill }: Sheet, rng: Rng): void {
  let bottom = 0;
  let inPair = rng.chance(0.5);
  while (bottom < rows - 1) {
    const left = rows - 1 - bottom;
    let mass = 3 + rng.int(3);
    // Only odd rows have a cell in the middle to hang one by: this one ends on an even row if the next needs that.
    if (inPair && (bottom + 1 + mass) % 2 === 1) mass++;
    if (left - 1 - mass < 4) mass = left - 1;
    const joint = bottom + 1;
    const middle = inPair ? 2.25 : 0;
    // The ceiling is even. A middle one hung from a row that turned out odd has two orbs side by side instead of one.
    widenToJoin(filled, bottom, middle);
    fill(joint, (d) => Math.abs(d - middle) <= (inPair ? 0.25 : joint % 2 === 0 ? 0.5 : 0), true);
    for (let i = 0; i < mass; i++) {
      const round = Math.sin((Math.PI * (i + 0.6)) / (mass + 0.2));
      fill(joint + 1 + i, (d) => Math.abs(d - middle) <= (inPair ? 0.55 : 1) + 0.75 * round);
    }
    bottom = joint + mass;
    inPair = !inPair;
  }
}

/** The column between two ledges is one neck, so everything below it falls together. */
function pillar({ rows, fill }: Sheet, rng: Rng): void {
  let row = 1;
  while (row < rows) {
    const bare = Math.min(rows - row, 2 + rng.int(2));
    // Never bare at the foot: a neck with nothing under it is not worth the cutting.
    const isLast = rows - row - bare < 4;
    for (let i = 0; i < bare; i++) fill(row + i, (d) => d <= 0.5, !(isLast && rows - row <= bare));
    row += bare;
    const thick = isLast ? rows - row : 1 + rng.int(2);
    const reach = 2 + 1.5 * rng.float();
    for (let i = 0; i < thick; i++) fill(row + i, (d) => d <= Math.max(0.5, reach - 0.8 * Math.max(0, i - 1)));
    row += thick;
  }
}

function lowCeiling({ rows, fill }: Sheet, rng: Rng): void {
  // How many rows down it hangs at each half step from the middle out. It never gets thinner on the way.
  let least = Math.max(2, Math.ceil(rows * 0.5));
  const hangs = Array.from({ length: 8 }, (_, i) => (i >= 6 ? rows : (least = Math.min(rows, least + (rng.chance(0.45) ? 1 : 0)))));
  for (let row = 1; row < rows; row++) fill(row, (d) => row < hangs[Math.round(d * 2)]);
}

function shaft({ rows, fill }: Sheet, rng: Rng): void {
  let row = 1;
  while (row < rows) {
    const left = rows - row;
    const waist = 2;
    let mass = 4 + rng.int(3);
    if (left - waist - mass < waist + 4) mass = left - waist;
    const reach = 1 + 0.5 * (1 + rng.int(2));
    for (let i = 0; i < waist; i++) fill(row + i, (d) => d <= 0.5, true);
    for (let i = 0; i < mass; i++) fill(row + waist + i, (d) => d <= (i === 0 ? 1 : reach));
    row += waist + mass;
  }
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
