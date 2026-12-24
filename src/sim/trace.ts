// The flight of a shot: straight lines, wall bounces, what each sling does at the end of them, and the cell it rests in.
import { next } from '../core/rng';
import { isGuarded } from './enemies';
import { cellAt, inField, isSoul, neighbours, place, type Rows } from './grid';
import { LOB_REACH, TOUCH_DISTANCE, TWIN_SPREAD } from './tuning';
import { cellCentre, COLS, MAX_ANGLE, ROW_PITCH, SLING, type BattleState, type CellRef, type Point, type Trace } from './types';

const LEFT = 0.5;
const RIGHT = COLS - 0.5;
/** Centre height, in board space, of an orb resting against the ceiling. */
const CEILING = 0.5;

export const clampAngle = (angle: number): number => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));

/** A shot on its way, in board space. `dx` and `dy` make a unit vector. */
interface Ray {
  at: Point;
  dx: number;
  dy: number;
}
interface Flight extends Ray {
  /** Each wall bounce, and where it stopped. */
  points: Point[];
  /** What stopped it. `null` for the ceiling, or for the height it was asked to stop at. */
  hit: CellRef | null;
}

/** Nearest occupied cell the ray touches, and how far along. */
function firstTouch(rows: Rows, { at: from, dx, dy }: Ray, ignore?: (at: CellRef) => boolean): { distance: number; cell: CellRef | null } {
  let distance = Infinity;
  let cell: CellRef | null = null;
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      if (!rows[row][col] || ignore?.({ row, col })) continue;
      const c = cellCentre(row, col);
      const rx = c.x - from.x;
      const ry = c.y - from.y;
      const along = rx * dx + ry * dy;
      if (along <= 0) continue;
      const depth = TOUCH_DISTANCE ** 2 - (rx * rx + ry * ry - along * along);
      if (depth <= 0) continue;
      const touch = Math.max(0, along - Math.sqrt(depth));
      if (touch < distance) [distance, cell] = [touch, { row, col }];
    }
  }
  return { distance, cell };
}

/** Flies on, off the walls, until it touches something not ignored or gets to a height: the ceiling, or lower if asked. */
function fly(rows: Rows, from: Ray, ignore?: (at: CellRef) => boolean, top = CEILING): Flight {
  let { at, dx } = from;
  const { dy } = from;
  const points: Point[] = [];
  // MAX_ANGLE keeps dy negative, so every bounce is higher than the last and the ceiling ends it.
  for (;;) {
    const ceiling = Math.max(0, (top - at.y) / dy);
    const wall = dx > 0 ? (RIGHT - at.x) / dx : dx < 0 ? (LEFT - at.x) / dx : Infinity;
    const touch = firstTouch(rows, { at, dx, dy }, ignore);
    const distance = Math.min(ceiling, wall, touch.distance);
    const bounces = wall < ceiling && wall < touch.distance;
    at = { x: bounces ? (dx > 0 ? RIGHT : LEFT) : at.x + dx * distance, y: at.y + dy * distance };
    points.push(at);
    if (!bounces) return { at, dx, dy, points, hit: touch.distance <= ceiling ? touch.cell : null };
    dx = -dx;
  }
}

/** The nearest empty cell to a board-space point that has something to hold on to, in the rows around it or in one of them. */
export function snap(rows: Rows, p: Point, only?: { row: number; within: number }): CellRef | null {
  const nearRow = Math.round((p.y - 0.5) / ROW_PITCH);
  let best: CellRef | null = null;
  let bestDistance = only?.within ?? Infinity;
  for (let row = only?.row ?? nearRow - 1; row <= (only?.row ?? nearRow + 1); row++) {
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

/** What a sling does beyond a plain flight: the cell it goes through, where it then lands, and the way there from where it would have stopped. */
interface Beyond {
  through: CellRef;
  lands: CellRef;
  points: Point[];
}

/** Destroys the first soul it touches and takes its place. A chain only breaks, so the shot stays in front. */
function shatter(rows: Rows, hit: CellRef, plain: CellRef): Beyond | null {
  const cell = cellAt(rows, hit);
  if (!isSoul(cell)) return null;
  return { through: hit, lands: cell?.kind === 'orb' && cell.mod === 'chained' ? plain : hit, points: [] };
}

/** Goes through fog, or an enemy the coming strike will crit, if there is room behind. With none, the crit is driven in from where it stops. */
function pierce(state: BattleState, rows: Rows, flight: Flight, hit: CellRef, plain: CellRef): Beyond | { drives: CellRef } | null {
  const cell = cellAt(rows, hit);
  const fogged = cell?.kind === 'orb' && cell.mod === 'fog';
  // The first roll of the turn is the first strike's crit (`hurtEnemies`), so it can be read now without being used up.
  const crits = cell?.kind === 'enemy' && !isGuarded(state.enemies[cell.id]) && next(state.rng).value < state.loadout.critChance;
  if (!fogged && !crits) return null;
  const isIt = (at: CellRef): boolean => {
    const c = cellAt(rows, at);
    return cell?.kind === 'enemy' ? c?.kind === 'enemy' && c.id === cell.id : at.row === hit.row && at.col === hit.col;
  };
  const on = fly(rows, flight, isIt);
  const lands = snap(rows, on.at);
  if (lands && (lands.row !== plain.row || lands.col !== plain.col)) {
    const from = cellCentre(hit.row, hit.col);
    const to = cellCentre(lands.row, lands.col);
    const isBehind = (to.x - from.x) * flight.dx + (to.y - from.y) * flight.dy > 0;
    // Only off a wall can it come down behind without the first line of flight saying so.
    if (isBehind || on.points.length > 1) return { through: hit, lands, points: on.points };
  }
  return crits && neighbours(plain).some(isIt) ? { drives: hit } : null;
}

/** Goes over the row it would have stopped at, to the one behind. */
function lob(rows: Rows, flight: Flight, hit: CellRef): Beyond | null {
  const row = hit.row - 1;
  if (row < 0) return null;
  const over = fly(rows, flight, () => true, cellCentre(row, 0).y);
  const lands = snap(rows, over.at, { row, within: LOB_REACH });
  return lands && { through: hit, lands, points: over.points };
}

function traceOne(state: BattleState, rows: Rows, angle: number): Trace {
  const scrolled = state.scroll * ROW_PITCH;
  const flight = fly(rows, { at: { x: SLING.x, y: SLING.y + scrolled }, dx: Math.sin(angle), dy: -Math.cos(angle) });
  const plain = snap(rows, flight.at);
  const { shot } = state.loadout.sling;
  let beyond: Beyond | null = null;
  let drives: CellRef | undefined;
  if (flight.hit && plain) {
    if (shot === 'shatter') beyond = shatter(rows, flight.hit, plain);
    else if (shot === 'needle') {
      const met = pierce(state, rows, flight, flight.hit, plain);
      if (met && 'drives' in met) drives = met.drives;
      else beyond = met;
    } else if (shot === 'lob') beyond = lob(rows, flight, flight.hit);
  }
  // Where it would have stopped is not a corner, so if it went on that point is left out.
  const way = beyond && beyond.points.length > 0 ? [...flight.points.slice(0, -1), ...beyond.points] : flight.points;
  const points = way.map(({ x, y }) => ({ x, y: y - scrolled }));
  return { points: [{ ...SLING }, ...points], lands: beyond?.lands ?? plain, ...(beyond && { through: beyond.through }), ...(drives && { drives }) };
}

export function trace(state: BattleState, angle: number): Trace {
  if (state.loadout.sling.shot !== 'twin') return traceOne(state, state.rows, clampAngle(angle));
  const middle = Math.max(TWIN_SPREAD - MAX_ANGLE, Math.min(MAX_ANGLE - TWIN_SPREAD, angle));
  const first = traceOne(state, state.rows, middle - TWIN_SPREAD);
  if (!first.lands || state.queue.length === 0) return first;
  // The second finds the first already at rest.
  const rows = state.rows.map((row) => [...row]);
  place(rows, first.lands, { kind: 'stone' });
  const second = traceOne(state, rows, middle + TWIN_SPREAD);
  return second.lands ? { ...first, second } : first;
}
