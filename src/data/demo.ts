// A stand-in chamber until src/world makes real ones.
import { rngOf } from '../core/rng';
import { floating, type Rows } from '../sim/grid';
import { cellCentre, COLS, rowLength, type ChamberDef, type Humour, type Point } from '../sim/types';

const ROWS = 14;
const DEMO_HUMOURS: Humour[] = ['ember', 'tide', 'moss', 'gilt'];
/** Clumps in the left half. Fewer makes bigger clumps and an easier chamber. */
const CLUMPS = 24;
const RELIC = { row: 3, col: 3, value: 60 };

const nearestTo = (p: Point, clumps: Array<Point & { humour: Humour }>) =>
  clumps.reduce((best, c) => (Math.hypot(c.x - p.x, c.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? c : best));

/** Fourteen rows of mirrored clumps, ragged at the bottom, with a cache of motes near the top. */
export function demoChamber(seed: number): ChamberDef {
  const rng = rngOf({ rng: seed });
  const height = cellCentre(ROWS - 1, 0).y;

  const clumps: Array<Point & { humour: Humour }> = [];
  for (let i = 0; i < CLUMPS; i++) {
    // Spread down the shaft with some jitter, so no stretch is all one humour.
    const at = { x: rng.float() * (COLS / 2), y: ((i + rng.float()) / CLUMPS) * height };
    const last = clumps.at(-1)?.humour;
    clumps.push({ ...at, humour: rng.pick(DEMO_HUMOURS.filter((h) => h !== last)) });
  }

  // How far down each column of the left half reaches.
  const reach = Array.from({ length: COLS / 2 + 1 }, () => ROWS - rng.int(4));
  reach[rng.int(reach.length)] = ROWS;

  const rows: Rows = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: rowLength(row) }, (_, col) => {
      const { x, y } = cellCentre(row, col);
      const folded = Math.min(x, COLS - x);
      if (row >= reach[Math.floor(folded)]) return null;
      return { kind: 'orb', humour: nearestTo({ x: folded, y }, clumps).humour };
    }),
  );
  rows[RELIC.row][RELIC.col] = { kind: 'relic', relic: 'motes', value: RELIC.value };
  for (const { row, col } of floating(rows)) rows[row][col] = null;

  return { id: `demo-${seed}`, name: 'The Cold Nave', goal: { kind: 'clear' }, rows, enemies: [], humours: DEMO_HUMOURS, missLimit: 5 };
}
