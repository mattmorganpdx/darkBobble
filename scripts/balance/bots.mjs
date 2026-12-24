// Two players for the balance run. Both sweep the angles, try every landing with either orb, and take the best turn
// they can see; neither plans ahead. The parry-aware one also reads intents.

const ANGLES = 81;
const DRINK_BELOW = 0.4;
/** The most wall bounces a player would plan. */
const MAX_BOUNCES = 1;

const SCORE = {
  pop: 1,
  drop: 2,
  /** Per orb's worth of freeing damage. */
  hurt: 1.5,
  slain: 15,
  relic: 4,
  goalRelic: 60,
  won: 1000,
  lost: -1000,
  /** Resting against an orb of the same humour, when nothing goes free. */
  pair: 0.6,
  /** Per row down the view: a low orb brings the vigil line nearer. */
  low: 0.08,
  /** For the parry-aware bot: a parry, the more so for each point of a strike it stops, and for spending on turn 2 or 3 a match that would have been one. */
  parry: 10,
  spared: 0.6,
  wasted: -10,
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
    else if (e.kind === 'hurt') score += (Math.min(e.amount, before.enemies[e.enemy].health) / before.loadout.power) * (e.source === 'drop' ? 0 : SCORE.hurt);
    else if (e.kind === 'slain') score += SCORE.slain;
    else if (e.kind === 'collect') score += before.goal.relic === e.relic ? SCORE.goalRelic : SCORE.relic;
    else if (e.kind === 'end') score += e.phase === 'won' ? SCORE.won : e.cause === 'vigil' ? SCORE.lost : 0;
  }
  if (readsIntents) score += timing(before, events, sim);
  // A rite puts nothing in the clot. Of a twin's two, the first will do.
  const attach = events.find((e) => e.kind === 'attach');
  if (!attach) return score;
  const { at, cell } = attach;
  score -= SCORE.low * (at.row - before.scroll);
  if (!events.some((e) => e.kind === 'pop') && cell.kind === 'orb') {
    const like = sim.neighbours(at).some((n) => {
      const c = before.rows[n.row]?.[n.col];
      return c?.kind === 'orb' && !c.mod && c.humour === cell.humour;
    });
    if (like) score += SCORE.pair;
  }
  return score;
}

/** What a turn is worth for when it hurts the Gloam, rather than how much. */
function timing(before, events, sim) {
  let score = 0;
  for (const enemy of before.enemies) {
    const mine = events.filter((e) => e.enemy === enemy.id);
    if (mine.some((e) => e.kind === 'slain')) continue;
    if (mine.some((e) => e.kind === 'stagger')) score += SCORE.parry + (enemy.intent.kind === 'strike' ? enemy.intent.amount * SCORE.spared : 0);
    else if (enemy.countdown <= 3) {
      const dealt = mine.reduce((sum, e) => sum + (e.kind === 'hurt' ? e.amount : 0), 0);
      if (dealt >= sim.ENEMIES[enemy.def].poise) score += SCORE.wasted;
    }
  }
  return score;
}

function bestTurn(state, sim, readsIntents) {
  // The bot may not know which strikes will crit.
  const loadout = { ...state.loadout, critChance: 0 };
  const landings = new Map();
  for (let i = 0; i < ANGLES; i++) {
    const angle = sim.MAX_ANGLE * ((2 * i) / (ANGLES - 1) - 1);
    const { points, lands } = sim.battle.trace(state, angle);
    if (lands && points.length - 2 <= MAX_BOUNCES) landings.set(lands.row * 8 + lands.col, angle);
  }
  let best = { score: -Infinity, angle: 0, swap: false };
  for (const command of ritesInPlaceOfAShot(state, sim)) {
    const trial = copy(state, loadout);
    const score = value(state, sim.battle.act(trial, command), sim, readsIntents);
    if (score > best.score) best = { score, command };
  }
  for (const swap of [false, true]) {
    for (const angle of landings.values()) {
      const trial = copy(state, loadout);
      if (swap) sim.battle.act(trial, { kind: 'swap' });
      const score = value(state, sim.battle.act(trial, { kind: 'fire', angle }), sim, readsIntents);
      if (score > best.score) best = { score, angle, swap };
    }
  }
  return best;
}

const aimedCells = (state, slot, sim) => {
  const cells = sim.riteTargets(state, slot);
  const { kind } = state.loadout.rites[slot].effect;
  // One cell stands for its humour or its enemy.
  const what = ({ row, col }) => (kind === 'unbind' ? state.rows[row][col].humour : kind === 'bolt' ? state.rows[row][col].id : `${row},${col}`);
  return [...new Map(cells.map((at) => [what(at), at])).values()];
};

function ritesInPlaceOfAShot(state, sim) {
  return state.loadout.rites.flatMap(({ effect }, slot) =>
    sim.RITE_RULES[effect.kind].takesTurn && sim.canCast(state, slot) ? aimedCells(state, slot, sim).map((target) => ({ kind: 'rite', slot, target })) : [],
  );
}

/** Rites that cost no turn are used as soon as they can be, except those that answer a blow: they wait for one. */
function useFreeRites(state, sim) {
  const struckNext = state.enemies.some((e) => e.health > 0 && e.countdown === 1 && e.intent.kind === 'strike');
  for (const [slot, { effect }] of state.loadout.rites.entries()) {
    if (sim.RITE_RULES[effect.kind].takesTurn || !sim.canCast(state, slot)) continue;
    if ((effect.kind === 'still' || effect.kind === 'ward') && !struckNext) continue;
    // It only bursts when it is matched, and it matches as Ember.
    if (effect.kind === 'load' && effect.shot === 'ember' && !state.rows.flat().some((c) => c?.kind === 'orb' && c.humour === 'ember')) continue;
    sim.battle.act(state, { kind: 'rite', slot, target: aimedCells(state, slot, sim)[0] });
  }
}

/** Plays one chamber to its end. `aim` is how far shots stray, in radians. `readsIntents` is what makes a bot parry-aware. */
export function play(sim, chamber, loadout, carried, seed, aim, readsIntents) {
  const state = sim.battle.start(chamber, loadout, carried, seed);
  const tally = { hurt: 0, staggers: 0, phials: 0, cause: '' };
  const hand = sim.rngOf({ rng: seed ^ 0x7a11 });
  const slip = () => aim * Math.sqrt(-2 * Math.log(1 - hand.float())) * Math.cos(2 * Math.PI * hand.float());
  while (state.phase === 'playing' && state.turn < 500) {
    if (state.player.health < state.player.maxHealth * DRINK_BELOW && sim.battle.act(state, { kind: 'phial' }).length > 0) tally.phials++;
    useFreeRites(state, sim);
    const { angle, swap, command } = bestTurn(state, sim, readsIntents);
    if (swap) sim.battle.act(state, { kind: 'swap' });
    for (const e of sim.battle.act(state, command ?? { kind: 'fire', angle: angle + slip() })) {
      if (e.kind === 'wound') tally.hurt += e.amount;
      else if (e.kind === 'stagger') tally.staggers++;
      else if (e.kind === 'end') tally.cause = e.cause;
    }
  }
  return { ...tally, won: state.phase === 'won', turns: state.turn, motes: state.player.motes, bossLeft: state.enemies[0] ? state.enemies[0].health / state.enemies[0].maxHealth : 0 };
}
