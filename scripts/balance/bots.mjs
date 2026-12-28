// Two players for the balance run. Both sweep the angles, try every landing with either orb, and take the best turn
// they can see. Both know only what a player would (./honest.mjs): what fog hides is hidden, curse is something to be
// afraid of, and a shot goes astray by as much of its way as the aim guide does not show. The greedy one looks no further. The parry-aware one reads intents: when a Gloam will act the turn after
// next, it also looks for the turn that leaves it a parry with the orb it already knows is coming.
// What they do with rites and items is in ./gear-play.mjs.
import { foreseen, prepare, ritesInPlaceOfAShot } from './gear-play.mjs';
import { cursePrice, seen, strayOf } from './honest.mjs';

const ANGLES = 81;
const DRINK_BELOW = 0.4;
/** The most wall bounces a player would plan. */
const MAX_BOUNCES = 1;
/** For the parry-aware bot: how many of its best turns it looks past, and the angles it tries there. */
const LOOK_PAST = 8;
const LOOK_ANGLES = 41;

const SCORE = {
  pop: 1,
  drop: 2,
  /** Per orb's worth of freeing damage. */
  hurt: 1.5,
  slain: 15,
  relic: 4,
  goalRelic: 60,
  /** Had for good, so worth a turn or two. */
  phial: 30,
  won: 1000,
  lost: -1000,
  /** Resting against an orb of the same humour, when nothing goes free. */
  pair: 0.6,
  /** Per row down the view: a low orb brings the vigil line nearer. */
  low: 0.08,
  /** For the parry-aware bot: a parry, and the more so for each point of a strike it stops. */
  parry: 10,
  spared: 0.6,
  /** What a parry it can see for next turn is worth now. Something may get in the way. */
  setUp: 0.7,
};

/** The sim replaces cells, intents, cell lists, boons, items and loot rather than changing them, so a copy this shallow is safe to play on. */
const copy = (s, loadout) => ({
  ...s,
  rows: s.rows.map((row) => row.slice()),
  enemies: s.enemies.map((e) => ({ ...e })),
  queue: s.queue.slice(),
  player: { ...s.player },
  loadout,
});

function value(before, events, sim, readsIntents) {
  let score = 0;
  for (const e of events) {
    if (e.kind === 'pop') score += e.cells.length * SCORE.pop;
    else if (e.kind === 'fall') score += e.cells.length * SCORE.drop;
    // One called this very turn was not there before it, and a charm may have hurt it already.
    else if (e.kind === 'hurt') score += (Math.min(e.amount, before.enemies[e.enemy]?.health ?? e.amount) / before.loadout.power) * (e.source === 'drop' ? 0 : SCORE.hurt);
    else if (e.kind === 'slain') score += SCORE.slain;
    else if (e.kind === 'collect') score += before.goal.relic === e.relic ? SCORE.goalRelic : (SCORE[e.relic] ?? SCORE.relic);
    else if (e.kind === 'end') score += e.phase === 'won' ? SCORE.won : e.cause === 'vigil' ? SCORE.lost : 0;
  }
  score -= cursePrice(before, events);
  if (readsIntents) score += timing(before, events);
  // None for a rite, and two for a twin, which may have found each other.
  const attached = events.filter((e) => e.kind === 'attach');
  const isLeft = !events.some((e) => e.kind === 'pop');
  for (const { at, cell } of attached) {
    score -= (SCORE.low * (at.row - before.scroll)) / attached.length;
    if (!isLeft || cell.kind !== 'orb') continue;
    const like = sim.neighbours(at).some((n) => {
      const c = attached.find((a) => a.at.row === n.row && a.at.col === n.col)?.cell ?? before.rows[n.row]?.[n.col];
      return c?.kind === 'orb' && !c.mod && c.humour === cell.humour;
    });
    if (like) score += SCORE.pair;
  }
  return score;
}

/** What the parries among these events are worth. A Gloam that died of the blow is not one. */
function timing(before, events) {
  let score = 0;
  for (const { kind, enemy } of events) {
    if (kind !== 'stagger' || events.some((e) => e.kind === 'slain' && e.enemy === enemy)) continue;
    const { intent } = before.enemies[enemy];
    score += SCORE.parry + (intent.kind === 'strike' ? intent.amount * SCORE.spared : 0);
  }
  return score;
}

/** One angle for each cell that can be reached, or each two for a twin. */
function landingsOf(state, sim, angles) {
  const landings = new Map();
  for (let i = 0; i < angles; i++) {
    const angle = sim.MAX_ANGLE * ((2 * i) / (angles - 1) - 1);
    const { points, lands, second } = sim.battle.trace(state, angle);
    if (lands && points.length - 2 <= MAX_BOUNCES) landings.set(`${lands.row},${lands.col},${second?.lands?.row},${second?.lands?.col}`, angle);
  }
  return [...landings.values()];
}

/** The best parry this state offers with the orb in the sling. */
function bestParry(state, sim) {
  if (state.phase !== 'playing' || !state.enemies.some((e) => e.health > 0 && e.countdown === 1)) return 0;
  let best = 0;
  // Not even a needle's thrower knows what will crit the turn after this one.
  const later = { ...state, loadout: { ...state.loadout, critChance: 0 } };
  for (const angle of landingsOf(later, sim, LOOK_ANGLES)) {
    best = Math.max(best, timing(state, sim.battle.act(copy(later, later.loadout), { kind: 'fire', angle })));
  }
  return best;
}

function bestTurn(state, sim, readsIntents) {
  const loadout = foreseen(state.loadout);
  const turns = [];
  for (const { command, price } of ritesInPlaceOfAShot(state, sim)) {
    const after = copy(state, loadout);
    const events = sim.battle.act(after, command);
    turns.push({ command, after, events, score: value(state, events, sim, readsIntents) - price });
  }
  // No sling flies otherwise for what is loaded in it, so both orbs have the same places to land.
  const angles = landingsOf(state, sim, ANGLES);
  for (const swap of [false, true]) {
    for (const angle of angles) {
      const after = copy(state, loadout);
      // Nor what the Gloam will pick at random. A needle's crit hangs on the same number, and that it can see.
      if (readsIntents && loadout.sling.shot !== 'needle') after.rng ^= 0x2f6e2b1;
      if (swap) sim.battle.act(after, { kind: 'swap' });
      const events = sim.battle.act(after, { kind: 'fire', angle });
      turns.push({ angle, swap, after, events, score: value(state, events, sim, readsIntents) });
    }
  }
  // Earlier turns win ties, as the sort is stable.
  turns.sort((a, b) => b.score - a.score);
  // Nor when a Gloam will act, where the cycle has it that they do not show it (`FightRules.hushed`).
  if (readsIntents && !state.rules?.hushed) {
    for (const turn of turns.slice(0, LOOK_PAST)) turn.score += SCORE.setUp * bestParry(turn.after, sim);
    turns.sort((a, b) => b.score - a.score);
  }
  return turns[0];
}

/** Whether to drink. The parry-aware bot also sees a killing blow coming. */
function isThirsty({ player, enemies }, readsIntents) {
  if (player.health < player.maxHealth * DRINK_BELOW) return true;
  const due = enemies.reduce((sum, e) => sum + (e.health > 0 && e.countdown === 1 && e.intent.kind === 'strike' ? e.intent.amount : 0), 0);
  return readsIntents && due >= player.health;
}

/** Plays one chamber to its end. `aim` is how far shots stray, in radians. `readsIntents` is what makes a bot parry-aware. */
export function play(sim, chamber, loadout, carried, seed, aim, readsIntents) {
  const state = sim.battle.start(chamber, loadout, carried, seed);
  const tally = { hurt: 0, staggers: 0, phials: 0, cause: '' };
  const hand = sim.rngOf({ rng: seed ^ 0x7a11 });
  const slip = (angle) => aim * strayOf(state, sim, angle) * Math.sqrt(-2 * Math.log(1 - hand.float())) * Math.cos(2 * Math.PI * hand.float());
  while (state.phase === 'playing' && state.turn < 500) {
    while (isThirsty(state, readsIntents) && sim.battle.act(state, { kind: 'phial' }).length > 0) tally.phials++;
    const { angle, swap, command } = prepare(state, sim, (s) => bestTurn(s, sim, readsIntents), (s) => copy(s, s.loadout), seen);
    if (swap) sim.battle.act(state, { kind: 'swap' });
    for (const e of sim.battle.act(state, command ?? { kind: 'fire', angle: angle + slip(angle) })) {
      if (e.kind === 'wound') tally.hurt += e.amount;
      else if (e.kind === 'stagger') tally.staggers++;
      else if (e.kind === 'end') tally.cause = e.cause;
    }
  }
  return { ...tally, state, won: state.phase === 'won', turns: state.turn, motes: state.player.motes, bossLeft: state.enemies[0] ? state.enemies[0].health / state.enemies[0].maxHealth : 0 };
}
