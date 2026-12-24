// One chamber, turn by turn. See `BattleApi` in ./types for the surface and GDD §3.4 for the order of a turn.
import { cellAt, floating, isSoul, lowestRow, matchesAt, place } from './grid';
import { advance } from './queue';
import { clampAngle, trace } from './trace';
import { MOTES_PER_DROP, MOTES_PER_POP, PUSHBACK_FREED } from './tuning';
import {
  REST_ROW,
  VIGIL_ROW,
  type BattleApi,
  type BattleEvent,
  type BattleState,
  type Cell,
  type CellRef,
  type RelicKind,
  type Shot,
} from './types';

const FULL_CURSE = 100;

function cellOf(shot: Shot): Cell {
  switch (shot.kind) {
    case 'orb':
      return { kind: 'orb', humour: shot.humour };
    case 'ember':
      return { kind: 'orb', humour: 'ember', mod: 'ember' };
    default:
      return { kind: shot.kind };
  }
}

/** The highest `scroll` allowed: any more and the lowest orb would hang above its resting row. */
const restingScroll = (state: BattleState): number => Math.max(0, lowestRow(state.rows) - REST_ROW) - state.pressed;

const start: BattleApi['start'] = (chamber, loadout, carried, seed) => {
  const hollowed = carried.curse >= FULL_CURSE;
  const maxHealth = hollowed ? Math.ceil(loadout.maxHealth / 2) : loadout.maxHealth;
  const state: BattleState = {
    chamber: chamber.id,
    goal: { ...chamber.goal },
    phase: 'playing',
    turn: 0,
    rows: chamber.rows.map((row) => row.map((cell) => cell && { ...cell })),
    // Issue #1 leaves the Gloam inert: their cells are solid, but nothing is tracked for them yet.
    enemies: [],
    scroll: 0,
    misses: 0,
    missLimit: chamber.missLimit,
    pressed: 0,
    humours: [...chamber.humours],
    loaded: { kind: 'stone' },
    queue: [],
    player: { health: Math.min(carried.health, maxHealth), maxHealth, phials: carried.phials, curse: carried.curse, hollowed, motes: 0 },
    loadout: { ...loadout },
    rng: seed,
  };
  state.scroll = restingScroll(state);
  advance(state);
  return state;
};

function gainMotes(state: BattleState, amount: number, events: BattleEvent[]): void {
  if (amount <= 0) return;
  state.player.motes += amount;
  events.push({ kind: 'motes', amount, total: state.player.motes });
}

function moveView(state: BattleState, by: number, reason: 'settle' | 'press' | 'pushback', events: BattleEvent[]): void {
  state.scroll -= by;
  events.push({ kind: 'scroll', by, scroll: state.scroll, reason });
}

function settle(state: BattleState, events: BattleEvent[]): void {
  const slack = state.scroll - restingScroll(state);
  if (slack > 0) moveView(state, slack, 'settle', events);
}

function reached(state: BattleState, collected: RelicKind[]): boolean {
  switch (state.goal.kind) {
    case 'clear':
      return !state.rows.some((row) => row.some((c) => isSoul(c) || c?.kind === 'stone'));
    case 'reach':
      return collected.includes(state.goal.relic);
    default:
      return false;
  }
}

function fire(state: BattleState, angle: number): BattleEvent[] {
  const flight = trace(state, clampAngle(angle));
  if (!flight.lands) return [];
  const at = flight.lands;
  const cell = cellOf(state.loaded);
  const events: BattleEvent[] = [
    { kind: 'shot', shot: state.loaded, trace: flight },
    { kind: 'attach', at, cell: { ...cell } },
  ];
  state.turn++;
  place(state.rows, at, cell);

  const take = (ref: CellRef): Cell => {
    const taken = cellAt(state.rows, ref)!;
    state.rows[ref.row][ref.col] = null;
    return taken;
  };

  let popped = 0;
  for (const { humour, cells } of matchesAt(state.rows, at)) {
    cells.forEach(take);
    popped += cells.length;
    events.push({ kind: 'pop', cells, humour });
  }

  const fallen = floating(state.rows).map((ref) => ({ at: ref, cell: take(ref) }));
  const dropped = fallen.filter((f) => isSoul(f.cell)).length;
  if (fallen.length > 0) events.push({ kind: 'fall', cells: fallen });
  gainMotes(state, Math.round((popped * MOTES_PER_POP + dropped * MOTES_PER_DROP) * state.loadout.moteGain), events);

  const collected: RelicKind[] = [];
  for (const { at: from, cell: relic } of fallen) {
    if (relic.kind !== 'relic') continue;
    collected.push(relic.relic);
    events.push({ kind: 'collect', relic: relic.relic, value: relic.value, from });
    if (relic.relic === 'motes' || relic.relic === 'remnant') gainMotes(state, relic.value, events);
  }

  if (popped === 0 && fallen.length === 0) {
    state.misses++;
    events.push({ kind: 'miss', misses: state.misses, limit: state.missLimit });
    if (state.misses >= state.missLimit) {
      state.misses = 0;
      state.pressed++;
      moveView(state, 1, 'press', events);
    }
  }
  if (lowestRow(state.rows) >= 0) {
    settle(state, events);
    if (popped + dropped >= PUSHBACK_FREED && state.pressed > 0) {
      state.pressed--;
      moveView(state, -1, 'pushback', events);
    }
  }

  if (reached(state, collected)) {
    state.phase = 'won';
    events.push({ kind: 'end', phase: 'won', cause: 'goal' });
  } else if (lowestRow(state.rows) - state.scroll >= VIGIL_ROW) {
    state.phase = 'lost';
    events.push({ kind: 'end', phase: 'lost', cause: 'vigil' });
  } else {
    advance(state);
    events.push(queued(state));
  }
  return events;
}

const queued = (state: BattleState): BattleEvent => ({ kind: 'queue', loaded: { ...state.loaded }, queue: state.queue.map((s) => ({ ...s })) });

const act: BattleApi['act'] = (state, command) => {
  if (state.phase !== 'playing') return [];
  switch (command.kind) {
    case 'fire':
      return Number.isFinite(command.angle) ? fire(state, command.angle) : [];
    case 'swap': {
      if (state.queue.length === 0) return [];
      [state.loaded, state.queue[0]] = [state.queue[0], state.loaded];
      return [queued(state)];
    }
    case 'phial': {
      const { player } = state;
      const amount = Math.min(state.loadout.phialHeal, player.maxHealth - player.health);
      if (player.phials <= 0 || amount <= 0) return [];
      player.phials--;
      player.health += amount;
      return [{ kind: 'heal', amount, health: player.health, phials: player.phials }];
    }
  }
};

export const battle: BattleApi = { start, trace, act };
