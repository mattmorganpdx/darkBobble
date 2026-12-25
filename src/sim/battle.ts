// One chamber, turn by turn. See `BattleApi` in ./types for the surface and GDD §3.4 for the order of a turn.
import { hurtEnemies } from './combat';
import { defOf, living, newEnemy } from './enemies';
import { gloamPhase } from './gloam';
import { cellAt, isSoul, lowestRow, matchesAt, neighbours, place } from './grid';
import { perksOf } from './modifiers';
import { settlePerks } from './perks';
import { pressDown, pushBack, restingScroll, settle } from './press';
import { advance, refresh } from './queue';
import { canCast, cast, RITE_RULES } from './rites';
import { traitsOf } from './traits';
import { trace } from './trace';
import { CHARGE_MAX, FULL_CURSE, NO_SCALE, PUSHBACK_FREED } from './tuning';
import { addCharge, bare, collect, cure, dropLoose, free, heal, liftFog, newTurn, payOut, setBoon, type Turn } from './turn';
import { VIGIL_ROW, type BattleApi, type BattleEvent, type BattleState, type Cell, type Command, type ItemKind, type Shot } from './types';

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

const start: BattleApi['start'] = (chamber, loadout, carried, seed) => {
  const hollowed = carried.curse >= FULL_CURSE;
  const maxHealth = hollowed ? Math.ceil(loadout.maxHealth / 2) : loadout.maxHealth;
  const state: BattleState = {
    chamber: chamber.id,
    goal: { ...chamber.goal },
    phase: 'playing',
    turn: 0,
    rows: chamber.rows.map((row) => row.map((cell) => cell && { ...cell })),
    enemies: chamber.enemies.map(({ def, at }, id) => newEnemy(id, def, at, chamber.scale, chamber.rules)),
    scroll: 0,
    misses: 0,
    missLimit: chamber.missLimit,
    pressed: chamber.sunk ?? 0,
    humours: [...chamber.humours],
    loaded: { kind: 'stone' },
    queue: [],
    player: { health: Math.min(carried.health, maxHealth), maxHealth, phials: carried.phials, curse: carried.curse, hollowed, motes: 0 },
    loadout: { ...loadout },
    charge: 0,
    chargeMax: loadout.rites.length > 0 ? CHARGE_MAX : 0,
    boons: { still: 0, ward: 0, mend: 0, pitch: 0 },
    mendAmount: 0,
    items: { pitch: 0, cure: 0, wick: 0, ...carried.items },
    loot: [],
    spent: [],
    scale: { ...(chamber.scale ?? NO_SCALE) },
    ...(chamber.rules && { rules: { ...chamber.rules } }),
    rng: seed,
  };
  state.missLimit = Math.max(1, chamber.missLimit + perksOf(state, 'missLimit').reduce((sum, p) => sum + p.by, 0));
  state.scroll = restingScroll(state);
  advance(state);
  // There is nobody to show events to yet. What they left is in the state.
  const turn = newTurn(state, []);
  turn.due.push({ on: 'start' });
  settlePerks(turn);
  loadGift(turn);
  return state;
};

/** Puts what a perk or a rite gave into the sling. */
function loadGift({ state, gifted }: Turn): void {
  if (gifted) state.loaded = gifted;
}

function reached({ state, collected }: Turn): boolean {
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

/** The Press: a shot that frees nothing brings it nearer, a big clear pushes it back. */
function press({ state, events, popped, broken, dropped, slain, fell }: Turn, missable: boolean): void {
  if (missable && popped === broken && slain === 0 && !fell) {
    state.misses = Math.min(state.missLimit, state.misses + state.loadout.sling.pressWeight);
    events.push({ kind: 'miss', misses: state.misses, limit: state.missLimit });
    if (state.misses >= state.missLimit) {
      state.misses = 0;
      pressDown(state, 1, events);
    }
  }
  if (popped + dropped >= Math.min(PUSHBACK_FREED, ...perksOf(state, 'pushbackAt').map((p) => p.freed))) pushBack(state, 1, events);
}

function finish(state: BattleState, phase: 'won' | 'lost' | 'retreated', cause: Extract<BattleEvent, { kind: 'end' }>['cause'], events: BattleEvent[]): BattleEvent[] {
  state.phase = phase;
  // The Gloam phase that would have seen to it may never have come, and a state at rest has nobody staggered in it.
  for (const enemy of living(state)) enemy.staggered = false;
  events.push({ kind: 'end', phase, cause });
  return events;
}

const isPastVigil = (state: BattleState): boolean => lowestRow(state.rows) - state.scroll >= VIGIL_ROW;

/** Lets fall what has come loose since the last time, and takes in what fell. */
function tidy(turn: Turn): void {
  dropLoose(turn);
  payOut(turn);
  collect(turn);
  settle(turn.state, turn.events);
}

/** Everything after what the player did: perks, relics, the Gloam's answer, the Press, and the next shot. */
function endTurn(turn: Turn, by: 'shot' | 'rite'): BattleEvent[] {
  const { state, events } = turn;
  delete state.snuffed;
  dropLoose(turn);
  payOut(turn);
  turn.due.push({ on: 'pop' }, { on: 'drop' });
  settlePerks(turn);
  // A rite is not fed by what it frees, or one would pay for the next.
  if (by === 'shot') addCharge(turn, (turn.popped + turn.dropped) * state.loadout.chargeRate);
  collect(turn);
  settle(state, events);
  // A goal met now is met before the Gloam can answer.
  if (reached(turn)) return finish(state, 'won', 'goal', events);

  const { slain, popped } = turn;
  gloamPhase(turn);
  if (state.player.health <= 0) return finish(state, 'lost', 'health', events);
  // Something died of its own strike, or a trait has been at the clot.
  if (turn.slain > slain || turn.popped > popped || turn.stirred) {
    tidy(turn);
    if (reached(turn)) return finish(state, 'won', 'goal', events);
  }
  if (state.boons.mend > 0) {
    heal(turn, state.mendAmount, 'rite');
    setBoon(turn, 'mend', state.boons.mend - 1);
  }

  press(turn, by === 'shot');
  if (isPastVigil(state)) return finish(state, 'lost', 'vigil', events);
  const said = events.length;
  for (const enemy of living(state)) for (const trait of traitsOf(enemy)) if (enemy.health > 0) trait.turnStart?.(turn, enemy);
  if (events.length > said) {
    settlePerks(turn);
    tidy(turn);
    if (state.player.health <= 0) return finish(state, 'lost', 'health', events);
    if (reached(turn)) return finish(state, 'won', 'goal', events);
    if (isPastVigil(state)) return finish(state, 'lost', 'vigil', events);
  }
  if (by === 'shot') advance(state);
  else refresh(state);
  loadGift(turn);
  events.push(queued(state));
  return events;
}

function fire(state: BattleState, angle: number): BattleEvent[] {
  const { second, ...first } = trace(state, angle);
  if (!first.lands) return [];
  const flights = [{ shot: state.loaded, flight: first, at: first.lands }];
  // It has flown by the time the Gloam act, so it leaves the queue now.
  if (second?.lands) flights.push({ shot: state.queue.shift()!, flight: second, at: second.lands });
  const { rows, boons } = state;
  const { shot: throws } = state.loadout.sling;
  const { through, drives } = first;
  const met = through ? cellAt(rows, through) : null;
  const struck = drives ? cellAt(rows, drives) : null;

  const events: BattleEvent[] = flights.map(({ shot, flight }) => ({ kind: 'shot', shot, trace: flight }));
  const turn = newTurn(state, events);
  state.turn++;

  const freed = [];
  if (through && throws === 'shatter') {
    freed.push(...free(turn, [{ humour: met?.kind === 'orb' ? met.humour : null, cells: [through] }]));
    turn.broken = Math.min(1, freed.length);
  }
  for (const { shot, at } of flights) {
    const cell = cellOf(shot);
    events.push({ kind: 'attach', at, cell: { ...cell } });
    place(rows, at, cell);
  }
  if (through && throws === 'needle' && met?.kind === 'orb') bare(turn, through);

  const landed = flights.map(({ at, flight }) => ({ at, banked: flight.points.length > 2 }));
  liftFog(turn, landed.map((l) => l.at));
  const groups: Parameters<typeof free>[1] = landed.flatMap(({ at }) => matchesAt(rows, at));
  // An ember shot goes up where it lands. One that matched has gone already, and burst as it went.
  for (const { shot, at } of flights) if (shot.kind === 'ember') groups.push({ humour: null, cells: [at] });
  const burst = boons.pitch > 0 ? first.lands : undefined;
  if (burst) {
    setBoon(turn, 'pitch', 0);
    groups.push({ humour: null, cells: [burst, ...neighbours(burst)] });
  }
  freed.push(...free(turn, groups));
  dropLoose(turn);
  payOut(turn);
  const pierced = throws === 'needle' && met?.kind === 'enemy' ? met.id : undefined;
  const driven = struck?.kind === 'enemy' ? struck.id : undefined;
  hurtEnemies(turn, { landed, freed, pierced, driven, burst });
  return endTurn(turn, 'shot');
}

const queued = (state: BattleState): BattleEvent => ({ kind: 'queue', loaded: { ...state.loaded }, queue: state.queue.map((s) => ({ ...s })) });

/** Ends a command that is not a turn. A perk may have found something to do in it. */
function endFree(turn: Turn, reloaded = false): BattleEvent[] {
  const { state, events } = turn;
  settlePerks(turn);
  loadGift(turn);
  if (reloaded || turn.gifted) events.push(queued(state));
  return events;
}

function useRite(state: BattleState, { slot, target }: Extract<Command, { kind: 'rite' }>): BattleEvent[] {
  if (!canCast(state, slot, target)) return [];
  const { effect } = state.loadout.rites[slot];
  const { takesTurn, target: aimed } = RITE_RULES[effect.kind];
  if (aimed !== 'none' && target === undefined) return [];
  const turn = newTurn(state, []);
  if (takesTurn) state.turn++;
  cast(turn, slot, target);
  return takesTurn ? endTurn(turn, 'rite') : endFree(turn, effect.kind === 'lamplight');
}

function useItem(state: BattleState, item: ItemKind): BattleEvent[] {
  if (!(state.items[item] > 0) || (item === 'pitch' && state.boons.pitch > 0)) return [];
  const left = state.items[item] - 1;
  const turn = newTurn(state, [{ kind: 'item', item, left }]);
  if (item === 'cure' && !cure(turn)) return [];
  state.items = { ...state.items, [item]: left };
  if (item === 'pitch') setBoon(turn, 'pitch', 1);
  if (item === 'wick') return finish(state, 'retreated', 'retreat', turn.events);
  return turn.events;
}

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
      const { player, loadout } = state;
      if (player.phials <= 0 || player.health >= player.maxHealth) return [];
      player.phials--;
      const turn = newTurn(state, []);
      heal(turn, loadout.phialHeal, 'phial');
      turn.due.push({ on: 'phial' });
      return endFree(turn);
    }
    case 'rite':
      return useRite(state, command);
    case 'item':
      return useItem(state, command.item);
  }
};

export const battle: BattleApi = { start, trace, act };
