// One chamber, turn by turn. See `BattleApi` in ./types for the surface and GDD §3.4 for the order of a turn.
import { hurtEnemies } from './combat';
import { defOf, living, newEnemy } from './enemies';
import { gloamPhase, pressDown } from './gloam';
import { isSoul, lowestRow, matchesAt, place } from './grid';
import { advance } from './queue';
import { clampAngle, trace } from './trace';
import { FULL_CURSE, PUSHBACK_FREED } from './tuning';
import { dropLoose, free, gainMotes, liftFog, newTurn, payOut, type Turn } from './turn';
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
    enemies: chamber.enemies.map(({ def, at }, id) => newEnemy(id, def, at)),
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

function moveView(state: BattleState, by: number, reason: 'settle' | 'pushback', events: BattleEvent[]): void {
  state.scroll -= by;
  events.push({ kind: 'scroll', by, scroll: state.scroll, reason });
}

function settle(state: BattleState, events: BattleEvent[]): void {
  if (lowestRow(state.rows) < 0) return;
  const slack = state.scroll - restingScroll(state);
  if (slack > 0) moveView(state, slack, 'settle', events);
}

function reached(state: BattleState, collected: RelicKind[]): boolean {
  switch (state.goal.kind) {
    case 'clear':
      // With every soul freed and every Gloam slain, any stone left hangs from the ceiling by stone and can never fall.
      return living(state).length === 0 && !state.rows.some((row) => row.some(isSoul));
    case 'reach':
      return collected.includes(state.goal.relic);
    case 'slay':
      return living(state).length === 0;
    case 'boss':
      return !living(state).some((e) => defOf(e).boss);
  }
}

/** The shot lands: matches go free, the loose fall, the Gloam are hurt, and what the slain held up falls. */
function resolveShot(turn: Turn, at: CellRef): void {
  const { state } = turn;
  liftFog(turn, [at]);
  const freed = free(turn, matchesAt(state.rows, at));
  dropLoose(turn);
  payOut(turn);
  hurtEnemies(turn, at, freed);
  dropLoose(turn);
  payOut(turn);
}

function collect(turn: Turn): RelicKind[] {
  for (const { relic, value, from } of turn.relics) {
    turn.events.push({ kind: 'collect', relic, value, from });
    if (relic === 'motes' || relic === 'remnant') gainMotes(turn, value);
  }
  return turn.relics.map((r) => r.relic);
}

/** The Press: a turn that frees nothing brings it nearer, a big clear pushes it back. */
function press({ state, events, popped, dropped, slain, fell }: Turn): void {
  if (popped === 0 && slain === 0 && !fell) {
    state.misses++;
    events.push({ kind: 'miss', misses: state.misses, limit: state.missLimit });
    if (state.misses >= state.missLimit) {
      state.misses = 0;
      pressDown(state, 1, events);
    }
  }
  if (popped + dropped >= PUSHBACK_FREED && state.pressed > 0) {
    state.pressed--;
    moveView(state, -1, 'pushback', events);
  }
}

function finish(state: BattleState, phase: 'won' | 'lost', cause: 'goal' | 'health' | 'vigil', events: BattleEvent[]): BattleEvent[] {
  state.phase = phase;
  events.push({ kind: 'end', phase, cause });
  return events;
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
  const turn = newTurn(state, events);
  state.turn++;
  place(state.rows, at, cell);

  resolveShot(turn, at);
  const collected = collect(turn);
  settle(state, events);
  // Nothing the Gloam do can win a chamber, so a goal met now is met before they can answer.
  if (reached(state, collected)) return finish(state, 'won', 'goal', events);

  gloamPhase(turn);
  if (state.player.health <= 0) return finish(state, 'lost', 'health', events);

  press(turn);
  if (lowestRow(state.rows) - state.scroll >= VIGIL_ROW) return finish(state, 'lost', 'vigil', events);
  advance(state);
  events.push(queued(state));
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
