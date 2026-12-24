// The Gloam phase: every enemy counts down, and does what it said it would (GDD §4.3, §4.4).
import { rngOf } from '../core/rng';
import { auraOn, choose, defOf, intentOf, living, newEnemy } from './enemies';
import { cellAt, distance, flood, inField, isSoul, lowestRow, neighbours, place, shapeCells } from './grid';
import { settlePerks, wound } from './perks';
import { pressDown } from './press';
import { traitsOf } from './traits';
import { GROW_MARGIN, GROW_REACH, SUMMON_LIMIT } from './tuning';
import { setBoon, type Turn } from './turn';
import { HUMOURS, VIGIL_ROW, type BattleEvent, type BattleState, type Cell, type CellRef, type Enemy, type EnemyAction } from './types';

type Acted = Extract<BattleEvent, { kind: 'act' }>;
type Changes = Acted['cells'];

const reachOf = (enemy: Enemy, at: CellRef): number => Math.min(...enemy.cells.map((c) => distance(c, at)));

/** Nearest to the enemy first. Equal distances fall in an order drawn from the rng. */
function byNearness(state: BattleState, enemy: Enemy, cells: CellRef[]): CellRef[] {
  const rng = rngOf(state);
  return cells
    .map((at) => ({ at, far: reachOf(enemy, at) + rng.float() * 0.001 }))
    .sort((a, b) => a.far - b.far)
    .map(({ at }) => at);
}

/** Changes the nearest `count` orbs with nothing wrong with them yet. */
function alter(state: BattleState, enemy: Enemy, count: number, change: (cell: Extract<Cell, { kind: 'orb' }>, at: CellRef) => Cell, suits = (_: CellRef): boolean => true): Changes {
  const plain = state.rows.flatMap((cells, row) => cells.flatMap((c, col) => (c?.kind === 'orb' && !c.mod && suits({ row, col }) ? [{ row, col }] : [])));
  return byNearness(state, enemy, plain)
    .slice(0, count)
    .map((at) => {
      const cell = change(state.rows[at.row][at.col] as Extract<Cell, { kind: 'orb' }>, at);
      state.rows[at.row][at.col] = cell;
      return { at, cell: { ...cell } };
    });
}

/** Empty cells an enemy can fill, nearest first: beside it, or beside the orbs around it, and well clear of the vigil line. */
function openings(state: BattleState, enemy: Enemy): CellRef[] {
  const lowest = Math.max(VIGIL_ROW - GROW_MARGIN - 1 + state.scroll, lowestRow(state.rows));
  const near = flood(state.rows, enemy.cells, isSoul).filter((at) => reachOf(enemy, at) <= GROW_REACH);
  const found = new Map<string, CellRef>();
  for (const at of near) {
    for (const n of neighbours(at)) if (n.row <= lowest && !cellAt(state.rows, n)) found.set(`${n.row},${n.col}`, n);
  }
  return byNearness(state, enemy, [...found.values()]);
}

function grow(state: BattleState, enemy: Enemy, count: number): Changes {
  const humours = state.humours.length > 0 ? state.humours : HUMOURS;
  const grown: Changes = [];
  while (grown.length < count) {
    const [at] = openings(state, enemy);
    if (!at) break;
    const cell: Cell = { kind: 'orb', humour: rngOf(state).pick(humours) };
    place(state.rows, at, cell);
    grown.push({ at, cell: { ...cell } });
  }
  return grown;
}

function summon(state: BattleState, enemy: Enemy, def: string, count: number): Enemy[] {
  const { shape } = defOf({ def });
  const called: Enemy[] = [];
  while (called.length < count && living(state).filter((e) => e.def === def).length < SUMMON_LIMIT) {
    const open = openings(state, enemy);
    const isOpen = (c: CellRef): boolean => open.some((o) => o.row === c.row && o.col === c.col);
    const at = open.find((o) => shapeCells(o, shape).every((c) => inField(c.row, c.col) && isOpen(c)));
    if (!at) break;
    const lesser = newEnemy(state.enemies.length, def, at, state.scale);
    state.enemies.push(lesser);
    for (const c of lesser.cells) place(state.rows, c, { kind: 'enemy', id: lesser.id });
    called.push(lesser);
  }
  return called;
}

/** Heals whichever living enemy has lost the largest share of its health, itself if none is worse off. */
function mend(state: BattleState, enemy: Enemy, amount: number): Acted['mended'] {
  const left = (e: Enemy): number => e.health / e.maxHealth;
  const worst = living(state).reduce((a, b) => (left(b) < left(a) ? b : a), enemy);
  const gained = Math.min(amount, worst.maxHealth - worst.health);
  worst.health += gained;
  return { enemy: worst.id, amount: gained, health: worst.health };
}

function perform(turn: Turn, enemy: Enemy, action: EnemyAction): void {
  const { state, events } = turn;
  const { amount } = action;
  const acted = (cells: Changes = []): void => void events.push({ kind: 'act', enemy: enemy.id, action: { ...action }, cells });
  switch (action.kind) {
    case 'strike':
      acted();
      wound(turn, Math.round(amount * auraOn(state, enemy).harm), enemy.id);
      break;
    case 'press':
      acted();
      pressDown(state, amount, events);
      break;
    case 'petrify':
      // Stone on the ceiling could never be cut loose, so the top row is spared.
      acted(alter(state, enemy, amount, () => ({ kind: 'stone' }), (at) => at.row > 0));
      break;
    case 'shroud':
      acted(alter(state, enemy, amount, (cell) => ({ ...cell, mod: 'fog' })));
      break;
    case 'taint':
      acted(alter(state, enemy, amount, (cell) => ({ ...cell, mod: 'cursed' })));
      break;
    case 'recolour':
      acted(
        alter(state, enemy, amount, (cell) => {
          const others = state.humours.filter((h) => h !== cell.humour);
          return others.length > 0 ? { ...cell, humour: rngOf(state).pick(others) } : cell;
        }),
      );
      break;
    case 'grow':
      acted(grow(state, enemy, amount));
      break;
    case 'mend':
      events.push({ kind: 'act', enemy: enemy.id, action: { ...action }, cells: [], mended: mend(state, enemy, amount) });
      break;
    case 'summon': {
      const called = action.summons ? summon(state, enemy, action.summons, amount) : [];
      acted(called.flatMap((e) => e.cells.map((at) => ({ at, cell: { kind: 'enemy', id: e.id } }))));
      events.push(...called.map(intentOf));
      break;
    }
    case 'snatch':
      // The shot in the sling has flown by now, so it is the one about to be loaded that turns.
      state.queue[0] = { kind: 'stone' };
      acted();
      break;
  }
}

/** Changes places with an orb it touches. The same cells are filled as before, so nothing comes loose. */
function creep({ state, events }: Turn, enemy: Enemy): void {
  const [from] = enemy.cells;
  const ways = neighbours(from).filter((n) => isSoul(cellAt(state.rows, n)));
  if (ways.length === 0) return;
  const to = rngOf(state).pick(ways);
  const cell = cellAt(state.rows, to)!;
  state.rows[from.row][from.col] = cell;
  state.rows[to.row][to.col] = { kind: 'enemy', id: enemy.id };
  enemy.cells = [to];
  events.push({ kind: 'move', enemy: enemy.id, from, to, cell: { ...cell } });
}

/** Every enemy alive when the phase began takes its turn, until one of them kills the player. */
export function gloamPhase(turn: Turn): void {
  const { state, events } = turn;
  if (state.boons.still > 0) {
    for (const enemy of living(state)) enemy.staggered = false;
    return setBoon(turn, 'still', state.boons.still - 1);
  }
  for (const enemy of living(state)) {
    // A perk may have answered an earlier one's strike by killing this one.
    if (enemy.health <= 0) continue;
    const { staggered } = enemy;
    const { moves } = defOf(enemy);
    if (staggered) enemy.staggered = false;
    else if (--enemy.countdown <= 0) {
      const { intent } = enemy;
      perform(turn, enemy, intent);
      for (const trait of traitsOf(enemy)) if (enemy.health > 0) trait.act?.(turn, enemy, intent);
      choose(state, enemy, enemy.step + 1);
    }
    if (enemy.health > 0) events.push(intentOf(enemy));
    if (state.player.health <= 0) {
      // Those still to come never get their turn, and a state at rest has nobody staggered in it.
      for (const other of living(state)) other.staggered = false;
      return;
    }
    if (moves && !staggered && enemy.health > 0 && state.turn % moves === 0) creep(turn, enemy);
    settlePerks(turn);
  }
}
