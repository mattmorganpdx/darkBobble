// Turns a node's parameters and a seed into a chamber: outline, then what lives in it, then humours in patches.

import { rngOf } from '../core/rng';
import { ENEMIES } from '../data/enemies';
import type { Cell, CellRef, ChamberDef, Humour } from '../sim/types';
import { cellKey } from '../sim/grid';
import { cellCentre, rowLength } from '../sim/types';
import { FEATURE_RULES } from './features';
import { allCells, floating, fromCentre, makeGrid, mirror, neighbours, shapeCells, type Grid } from './grid';
import { drawSilhouette, type Silhouette } from './silhouette';
import type { ChamberParams, Placement } from './types';

type Rng = ReturnType<typeof rngOf>;
type Board = Grid<Cell | null>;

/** Fewest orbs of a humour a chamber may start with: one match. */
const MIN_PER_HUMOUR = 3;

/** What hangs in a chamber for one player and not for another. */
export interface Hung {
  /** Motes in a remnant lying there. */
  remnant?: number;
  /** How far down a phial hangs, as `Placement.depth`. */
  phial?: number;
}

export function generateChamber(id: string, name: string, params: ChamberParams, seed: number, { remnant = 0, phial }: Hung = {}): ChamberDef {
  const rng = rngOf({ rng: seed });
  const outline = drawSilhouette(params, rng);
  const board: Board = makeGrid<Cell | null>(params.rows, null);
  const enemies = placeEnemies(board, outline, params, rng);
  placeRelics(board, outline, params, rng);
  placeStone(board, outline, enemies, params.stone, rng);
  // Each has a generator of its own, so that adding one to a chamber leaves the rest of it as it was.
  const features = (params.features ?? []).map(({ kind, share }, i) => ({ ...FEATURE_RULES[kind], share, rng: rngOf({ rng: seed ^ Math.imul(i + 1, 0x9e3779b1) }) }));
  // Half the clot at least is orbs, and enough of them for three matches of each humour.
  const orbs = allCells(board.length).filter((c) => outline.filled[c.row][c.col] && !board[c.row][c.col]).length;
  const most = Math.max(0, Math.floor(orbs - Math.max(orbs / 2, params.humours.length * MIN_PER_HUMOUR * 3)));
  for (const { stone, share, rng: own } of features) stone?.({ board, share, rng: own, suits: (c) => suitsStone(board, outline, enemies, c), most });
  paint(board, outline, params, rng);
  for (const { mark, share, rng: own } of features) mark?.({ board, share, rng: own });
  // Each with its own generator, so the rest of the chamber is the same with or without it.
  const last = board.length - 1;
  if (phial !== undefined) hang(board, outline, enemies, { kind: 'relic', relic: 'phial', value: 0 }, { row: phial * last, within: 1 }, rngOf({ rng: seed ^ 0x0117 }));
  if (remnant > 0) hang(board, outline, enemies, { kind: 'relic', relic: 'remnant', value: remnant }, { row: last / 2, within: board.length / 6 }, rngOf({ rng: seed ^ 0x5eed }));
  return { id, name, goal: params.goal, rows: board, enemies, humours: [...params.humours], missLimit: params.missLimit, ...(params.sunk && { sunk: params.sunk }) };
}

function placeEnemies(board: Board, outline: Silhouette, params: ChamberParams, rng: Rng): ChamberDef['enemies'] {
  const enemies: ChamberDef['enemies'] = [];
  const add = (def: string, cells: CellRef[]): void => {
    for (const c of cells) board[c.row][c.col] = { kind: 'enemy', id: enemies.length };
    enemies.push({ def, at: cells[0] });
  };
  for (const spec of params.enemies) {
    const { shape } = ENEMIES[spec.def];
    if (shape.length > 0) add(spec.def, stamp(board, outline, shape, spec));
    else for (const at of findSites(board, outline, spec, rng)) add(spec.def, [at]);
  }
  return enemies;
}

/** Sets a many-celled enemy on the centre line, or against a wall, where the outline already fits it best, and joins it to what is above. */
function stamp(board: Board, { filled, necks }: Silhouette, shape: Array<{ dq: number; dr: number }>, { depth, place }: Placement): CellRef[] {
  const target = depth * (board.length - 1);
  let best: CellRef[] = [];
  let bestScore = Infinity;
  const fits = (col: number): boolean => shapeCells({ row: 1, col }, shape).every((c) => c.col >= 0 && c.col < rowLength(c.row));
  const cols = [0, 1, 2, 3, 4, 5, 6].filter(fits);
  const col = place === 'left' ? cols[0] : place === 'right' ? cols[cols.length - 1] : 3;
  // Only odd rows have a cell on the centre line.
  for (let row = 1; row < board.length; row += 2) {
    const cells = shapeCells({ row, col }, shape);
    if (cells.some((c) => c.row < 1 || c.row >= board.length || board[c.row][c.col])) continue;
    const misfits = cells.filter((c) => necks[c.row][c.col] || !filled[c.row][c.col]).length;
    const score = Math.abs(row - target) + misfits;
    if (score < bestScore) [best, bestScore] = [cells, score];
  }
  for (const c of best) {
    filled[c.row][c.col] = true;
    necks[c.row][c.col] = false;
  }
  for (let row = Math.min(...best.map((c) => c.row)) - 1; row > 0; row--) {
    const middle = filled[row].flatMap((_, at) => (Math.abs(cellCentre(row, at).x - cellCentre(1, col).x) <= 0.5 ? [at] : []));
    if (middle.some((col) => filled[row][col])) break;
    for (const col of middle) filled[row][col] = true;
  }
  return best;
}

function placeRelics(board: Board, outline: Silhouette, params: ChamberParams, rng: Rng): void {
  for (const { relic, value, ...spec } of params.relics) {
    for (const at of findSites(board, outline, spec, rng)) {
      board[at.row][at.col] = { kind: 'relic', relic, value: relic === 'chest' ? rng.int(100) : (value ?? 0) };
    }
  }
}

/** The free cell (or mirrored two) nearest a placement: in a mass, off the ceiling, and not touching anything else placed. */
function findSites(board: Board, { filled, necks }: Silhouette, { depth, place }: Placement, rng: Rng): CellRef[] {
  const target = depth * (board.length - 1);
  let best: CellRef | null = null;
  let bestScore = Infinity;
  for (const c of allCells(board.length)) {
    const d = fromCentre(c);
    if (c.row === 0 || c.col > mirror(c).col || !filled[c.row][c.col] || necks[c.row][c.col] || board[c.row][c.col]) continue;
    if (place === 'pair' && d < 1) continue;
    const crowded = neighbours(c, board.length).some((n) => board[n.row][n.col]);
    const score = Math.abs(c.row - target) + (place === 'centre' ? 2 * d : 0) + (crowded ? 100 : 0) + rng.float();
    if (score < bestScore) [best, bestScore] = [c, score];
  }
  if (!best) return [];
  return place === 'pair' ? [best, mirror(best)] : [best];
}

/** Stone never touches the ceiling or a rooted enemy: nothing could cut it loose. */
const suitsStone = (board: Board, { filled, necks }: Silhouette, enemies: ChamberDef['enemies'], c: CellRef): boolean =>
  c.row > 0 && filled[c.row][c.col] && !necks[c.row][c.col] && !board[c.row][c.col] && !touchesRooted(board, c, enemies);

function placeStone(board: Board, outline: Silhouette, enemies: ChamberDef['enemies'], share: number, rng: Rng): void {
  const suits = (c: CellRef): boolean => suitsStone(board, outline, enemies, c);
  for (const c of allCells(board.length)) {
    const m = mirror(c);
    if (c.row === 0 || c.col > m.col || !suits(c) || !suits(m)) continue;
    if (rng.chance(share)) for (const s of [c, m]) board[s.row][s.col] = { kind: 'stone' };
  }
}

/** Fills what is left of the outline with mirrored patches of one humour. Each neck is a single patch, so one good shot cuts it. */
function paint(board: Board, { filled, necks }: Silhouette, params: ChamberParams, rng: Rng): void {
  const { humours, clump } = params;
  const counts = new Map<Humour, number>(humours.map((h) => [h, 0]));
  const isFree = (c: CellRef): boolean => filled[c.row][c.col] && !board[c.row][c.col];
  const isLeft = (c: CellRef): boolean => c.col <= mirror(c).col;
  const set = (c: CellRef, humour: Humour): void => {
    const old = board[c.row][c.col];
    if (old?.kind === 'orb') counts.set(old.humour, counts.get(old.humour)! - 1);
    board[c.row][c.col] = { kind: 'orb', humour };
    counts.set(humour, counts.get(humour)! + 1);
  };

  const cells = allCells(board.length);
  const order = [...cells.filter((c) => necks[c.row][c.col]), ...cells.filter((c) => !necks[c.row][c.col])];
  for (const start of order) {
    if (!isFree(start)) continue;
    const inNeck = necks[start.row][start.col];
    const size = inNeck ? Infinity : Math.max(2, clump - 1 + rng.int(3));
    const patch = grow(start, size, board.length, rng, (c) => isFree(c) && necks[c.row][c.col] === inNeck && isLeft(c) === isLeft(start));

    const touching = patch.flatMap((c) =>
      neighbours(c, board.length).flatMap((n) => {
        const cell = board[n.row][n.col];
        return cell?.kind === 'orb' ? [{ humour: cell.humour, neck: necks[n.row][n.col] }] : [];
      }),
    );
    const neckHumours = touching.flatMap((t) => (t.neck ? [t.humour] : []));
    const joinable = inNeck ? [] : touching.filter((t) => !neckHumours.includes(t.humour));
    let humour: Humour;
    if (patch.length === 1 && joinable.length) {
      // A leftover single joins a patch beside it rather than standing alone as noise.
      humour = rng.pick(joinable).humour;
    } else {
      const scored = humours.map((h) => ({
        h,
        // Matching a neck is worst of all: it would run into the mass and stop being a clean cut.
        score:
          touching.reduce((sum, t) => sum + (t.humour !== h ? 0 : t.neck || inNeck ? 100 : 4), 0) +
          counts.get(h)! / clump +
          1.5 * rng.float(),
      }));
      humour = scored.reduce((a, b) => (b.score < a.score ? b : a)).h;
    }
    for (const c of patch) {
      set(c, humour);
      const m = mirror(c);
      if (isFree(m)) set(m, humour);
    }
  }

  for (const short of humours) {
    while (counts.get(short)! < MIN_PER_HUMOUR) {
      const common = humours.reduce((a, b) => (counts.get(b)! > counts.get(a)! ? b : a));
      const spare = cells.filter((c) => {
        const cell = board[c.row][c.col];
        return cell?.kind === 'orb' && cell.humour === common && !necks[c.row][c.col];
      });
      const c = rng.pick(spare);
      set(c, short);
      const m = mirror(c);
      const facing = board[m.row][m.col];
      // Not one that can no longer be spared.
      if (facing?.kind === 'orb' && counts.get(facing.humour)! > MIN_PER_HUMOUR) set(m, short);
    }
  }
}

function grow(start: CellRef, size: number, rows: number, rng: Rng, allowed: (c: CellRef) => boolean): CellRef[] {
  const patch = [start];
  while (patch.length < size) {
    const edge = patch
      .flatMap((c) => neighbours(c, rows))
      .filter((c) => allowed(c) && !patch.some((p) => p.row === c.row && p.col === c.col));
    if (!edge.length) break;
    patch.push(rng.pick(edge));
  }
  return patch;
}

/** Swaps an orb about this row for a relic, never one a rooted enemy holds up, so it can always be cut loose. */
function hang(board: Board, { necks }: Silhouette, enemies: ChamberDef['enemies'], relic: Extract<Cell, { kind: 'relic' }>, about: { row: number; within: number }, rng: Rng): void {
  const counts = countHumours(board);
  const sitesWhere = (suits: (c: CellRef, humour: Humour) => boolean) =>
    allCells(board.length).flatMap((c) => {
      const cell = board[c.row][c.col];
      if (c.row === 0 || cell?.kind !== 'orb' || !suits(c, cell.humour) || touchesRooted(board, c, enemies)) return [];
      return [{ c, off: Math.max(0, Math.abs(c.row - about.row) - about.within) }];
    });
  const good = sitesWhere((c, humour) => !necks[c.row][c.col] && counts[humour]! > MIN_PER_HUMOUR);
  // In a very small clot, anywhere it can fall from.
  const sites = good.length > 0 ? good : sitesWhere(() => true);
  const nearest = Math.min(...sites.map((s) => s.off));
  const { c } = rng.pick(sites.filter((s) => s.off === nearest));
  board[c.row][c.col] = relic;
}

function countHumours(board: Board): Partial<Record<Humour, number>> {
  const counts: Partial<Record<Humour, number>> = {};
  for (const cell of board.flat()) if (cell?.kind === 'orb') counts[cell.humour] = (counts[cell.humour] ?? 0) + 1;
  return counts;
}

function isRooted(cell: Cell | null, enemies: ChamberDef['enemies']): boolean {
  return cell?.kind === 'enemy' && ENEMIES[enemies[cell.id].def].rooted;
}

function touchesRooted(board: Board, c: CellRef, enemies: ChamberDef['enemies']): boolean {
  return neighbours(c, board.length).some((n) => isRooted(board[n.row][n.col], enemies));
}

/** Everything wrong with a chamber, in words. Empty means it is sound and can be won. */
export function chamberProblems(def: ChamberDef): string[] {
  const { rows, enemies, humours, goal } = def;
  const problems: string[] = [];
  const cells = allCells(rows.length);
  const at = (c: CellRef): Cell | null => rows[c.row]?.[c.col] ?? null;

  rows.forEach((row, r) => {
    if (row.length !== rowLength(r)) problems.push(`row ${r} has ${row.length} cells`);
    if (!row.some(Boolean)) problems.push(`row ${r} is empty`);
  });

  for (const c of floating(rows)) problems.push(`${c.row},${c.col} floats`);

  const counts = countHumours(rows);
  for (const h of humours) if ((counts[h] ?? 0) < MIN_PER_HUMOUR) problems.push(`only ${counts[h] ?? 0} ${h}`);
  for (const h of Object.keys(counts)) if (!humours.includes(h as Humour)) problems.push(`${h} is not a listed humour`);

  let expected = 0;
  enemies.forEach(({ def: kind, at: anchor }, id) => {
    const enemy = ENEMIES[kind];
    if (!enemy) return problems.push(`no such enemy as ${kind}`);
    const body = shapeCells(anchor, enemy.shape);
    expected += body.length;
    for (const c of body) {
      const cell = at(c);
      if (cell?.kind !== 'enemy' || cell.id !== id) problems.push(`enemy ${id} (${kind}) is missing from ${c.row},${c.col}`);
    }
    if (enemy.weakness && !humours.includes(enemy.weakness)) problems.push(`${kind} is weak to ${enemy.weakness}, which is not here`);
    if (enemy.shield && !humours.includes(enemy.shield)) problems.push(`only ${enemy.shield} breaks the shield of ${kind}, and it is not here`);
  });
  const found = cells.filter((c) => at(c)?.kind === 'enemy').length;
  if (found !== expected) problems.push(`${found} enemy cells, expected ${expected}`);

  // With every orb popped and every unrooted Gloam dead, nothing else may still be held up.
  const rooted = cells.filter((c) => isRooted(at(c), enemies));
  const fixed = rows.map((row) => row.map((cell) => cell && (cell.kind === 'stone' || cell.kind === 'relic' || isRooted(cell, enemies))));
  const loose = new Set(floating(fixed, rooted).map(cellKey));
  for (const c of cells) if (fixed[c.row][c.col] && !loose.has(cellKey(c)) && !isRooted(at(c), enemies)) problems.push(`${at(c)!.kind} at ${c.row},${c.col} can never fall`);

  if ((goal.kind === 'slay' || goal.kind === 'boss') && !enemies.length) problems.push('nothing to slay');
  if (goal.kind === 'reach' && !rows.flat().some((cell) => cell?.kind === 'relic' && cell.relic === goal.relic)) problems.push(`no ${goal.relic} to reach`);
  return problems;
}
