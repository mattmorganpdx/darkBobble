// The flight of a shot: straight lines, wall bounces, and the cell it comes to rest in.
import { cellAt, inField, neighbours, type Rows } from './grid';
import { TOUCH_DISTANCE } from './tuning';
import { cellCentre, COLS, MAX_ANGLE, ROW_PITCH, SLING, type BattleState, type CellRef, type Point, type Trace } from './types';

const LEFT = 0.5;
const RIGHT = COLS - 0.5;
/** Centre height, in board space, of an orb resting against the ceiling. */
const CEILING = 0.5;

export const clampAngle = (angle: number): number => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));

/** Distance along the ray to the first occupied cell it touches. */
function firstTouch(rows: Rows, from: Point, dx: number, dy: number): number {
  let nearest = Infinity;
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      if (!rows[row][col]) continue;
      const c = cellCentre(row, col);
      const rx = c.x - from.x;
      const ry = c.y - from.y;
      const along = rx * dx + ry * dy;
      if (along <= 0) continue;
      const depth = TOUCH_DISTANCE ** 2 - (rx * rx + ry * ry - along * along);
      if (depth > 0) nearest = Math.min(nearest, Math.max(0, along - Math.sqrt(depth)));
    }
  }
  return nearest;
}

/** The nearest empty cell to a board-space point that has something to hold on to. */
export function snap(rows: Rows, p: Point): CellRef | null {
  const nearRow = Math.round((p.y - 0.5) / ROW_PITCH);
  let best: CellRef | null = null;
  let bestDistance = Infinity;
  for (let row = nearRow - 1; row <= nearRow + 1; row++) {
    for (let col = Math.floor(p.x) - 2; col <= Math.floor(p.x) + 1; col++) {
      const at = { row, col };
      if (!inField(row, col) || cellAt(rows, at)) continue;
      if (row > 0 && !neighbours(at).some((n) => cellAt(rows, n))) continue;
      const c = cellCentre(row, col);
      const distance = Math.hypot(c.x - p.x, c.y - p.y);
      if (distance < bestDistance) {
        best = at;
        bestDistance = distance;
      }
    }
  }
  return best;
}

export function trace(state: BattleState, angle: number): Trace {
  const a = clampAngle(angle);
  const scrolled = state.scroll * ROW_PITCH;
  let dx = Math.sin(a);
  const dy = -Math.cos(a);
  let at: Point = { x: SLING.x, y: SLING.y + scrolled };
  const points: Point[] = [{ ...SLING }];
  // MAX_ANGLE keeps dy negative, so every bounce is higher than the last and the ceiling ends it.
  for (;;) {
    const ceiling = (CEILING - at.y) / dy;
    const wall = dx > 0 ? (RIGHT - at.x) / dx : dx < 0 ? (LEFT - at.x) / dx : Infinity;
    const touch = firstTouch(state.rows, at, dx, dy);
    const distance = Math.min(ceiling, wall, touch);
    const bounces = wall < ceiling && wall < touch;
    at = { x: bounces ? (dx > 0 ? RIGHT : LEFT) : at.x + dx * distance, y: at.y + dy * distance };
    points.push({ x: at.x, y: at.y - scrolled });
    if (!bounces) return { points, lands: snap(state.rows, at) };
    dx = -dx;
  }
}
