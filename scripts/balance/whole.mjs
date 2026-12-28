// The whole game as a player goes through it, from a new game to the last boss's death and, if asked, on into the next
// cycle. Health, phials and motes are carried from chamber to chamber, every death is paid for, and at each Lantern the
// bot buys, mends and wears what it can (./outfit.mjs) and spends what is left on levels. ./ways.mjs has the way it takes.
import { play } from './bots.mjs';
import { characterOf, levelOf } from './builds.mjs';
import { carriedOver } from './carried.mjs';
import { dress, isMendable, shop } from './outfit.mjs';
import { WAYS } from './ways.mjs';

/** Chambers played in one area after which a run is given up. */
const MOST_CHAMBERS = 150;
/** Whether to go back and rest before going on: no phials, and under this share of health. */
const SPENT = 0.5;
/** Deaths in a chamber that could be left alone, after which it is. */
const PATIENCE = 2;
/** Deaths at a boss with nothing learnt from any of them, after which it goes to win motes for a level somewhere easier. */
const STUBBORN = 3;

/**
 * Plays `areas` of them, from the top, one cycle after another. Gives back a leg for each area come to: `kill` is the
 * level its boss died at, or `null` if the run ended there. `aim` and `readsIntents` are as for `play`. If it `isBare`, all it
 * ever does with its motes is level, and it wears nothing it finds. From a later `cycle` than the first, it begins as
 * somebody who has just finished the one before.
 */
export function playRun(sim, build, seed, aim, readsIntents, areas, isBare, cycle = 1) {
  let game = { ...sim.newGame(build.origin, seed), character: cycle > 1 ? carriedOver(sim, build, cycle) : characterOf(sim, build), cycle };
  const legs = [];
  while (legs.length < areas) {
    const { state, leg } = playArea(sim, build, game, aim, readsIntents, isBare);
    legs.push(leg);
    if (leg.kill === null || legs.length === areas) break;
    game = (sim.descend(state) ?? sim.turnVigil(state)).state;
  }
  return legs;
}

function playArea(sim, build, from, aim, readsIntents, isBare) {
  let game = from;
  const area = sim.AREAS[game.area];
  const way = WAYS[area.id];
  if (!way) throw new Error(`Nobody has said how to go down ${area.id}: see scripts/balance/ways.mjs`);
  const door = way.at(-1);
  const leg = { area: area.id, cycle: game.cycle, enter: 0, kill: null, plus: 0, sling: '', deaths: [], tries: [], phials: 0, slots: 0, chambers: 0, turns: 0, banked: 0, lost: 0 };
  /** Deaths at the boss since the last level. */
  let beaten = 0;

  const node = (id) => sim.nodeOf(area, id);
  const cost = () => sim.levelCost(game.character.level);
  const canAfford = () => game.character.motes >= cost();
  const diedAt = (id) => leg.deaths.filter((d) => d.node === id).length;
  const walk = (to) => {
    const steps = sim.routeTo(game, to);
    if (!steps) throw new Error(`no way from ${game.at} to ${to} in ${area.id}`);
    if (steps.length > 0) game = steps.at(-1).state;
  };
  /** There and back from the Lantern it is at, if there is a way. */
  const call = (id, then) => {
    const home = game.at;
    if (!sim.routeTo(game, id)) return;
    walk(id);
    game = then(game);
    walk(home);
  };
  const mend = () => {
    if (!isMendable(sim, game)) return;
    const { area: at, lastLantern: home } = game;
    for (const { area: there, lanterns } of sim.litLanterns(game)) {
      const { nodes, edges } = sim.AREAS[there.id];
      const smith = nodes.find((n) => n.kind === 'smith');
      const near = lanterns.find(({ id }) => smith && edges.some((e) => e.includes(id) && e.includes(smith.id)));
      if (!near) continue;
      game = sim.crossTo(game, there.id, near.id)?.state ?? game;
      game = sim.travel(game, smith.id).state;
      while (isMendable(sim, game)) game = sim.reinforce(game).state;
      game = sim.travel(game, near.id).state;
      game = sim.crossTo(game, at, home)?.state ?? game;
      return;
    }
  };
  const sit = () => {
    game = sim.rest(game).state;
    if (!isBare) {
      for (const { id, kind } of area.nodes) if (kind === 'merchant') call(id, (g) => shop(sim, g));
      mend();
    }
    while (canAfford()) {
      const raised = sim.raise(game, levelOf(build, game.character.level - 1, game.character));
      game = raised.state;
      leg.banked += raised.cost;
      beaten = 0;
    }
    if (!isBare) game = dress(sim, game);
    game = sim.rest(game).state;
  };

  const holds = (id, relic) => node(id).chamber.relics.some((r) => r.relic === relic);
  const isOpened = (id, relic) => sim.progressIn(game).opened.includes(`${id}:${relic}`);
  /** Whether a side trip is for anything it could still have. */
  const isWorthIt = (trip) => {
    const end = trip.at(-1);
    const { keys } = game.character.inventory;
    if (trip.some((id) => diedAt(id) >= PATIENCE)) return false;
    if (holds(end, 'chest')) return !isOpened(end, 'chest') && (!node(end).locked || keys > 0);
    return !isOpened(end, 'key') && keys === 0 && !area.nodes.some((n) => n.locked && isOpened(n.id, 'chest'));
  };
  /** The next chamber or Lantern on the way. Everything still to do lies below the Lantern last rested at, or below the lever once that is thrown. */
  const ahead = () => {
    const { cleared, shortcuts } = sim.progressIn(game);
    const levers = area.shortcuts.filter((s) => shortcuts.includes(s.id)).map((s) => way.indexOf(s.lever));
    for (const step of way.slice(Math.max(way.indexOf(game.lastLantern), ...levers) + 1)) {
      if (Array.isArray(step)) {
        const next = isWorthIt(step) && step.find((id) => !cleared.includes(id));
        if (next) return next;
      } else if (step.either) {
        if (!step.either.some((id) => cleared.includes(id))) return step.either.find((id) => diedAt(id) < PATIENCE) ?? step.either.at(-1);
      } else if (!cleared.includes(step)) return step;
    }
    throw new Error(`nothing left to do in ${area.id}`);
  };
  const isLantern = (id) => node(id).kind === 'lantern';
  const onward = () => {
    const { maxHealth } = sim.loadoutOf(game.character);
    const { health, phials, curse } = game.carried;
    const to = ahead();
    if (to === door && beaten >= STUBBORN && !canAfford()) {
      // Round again from the top for the motes, and never mind the side trips.
      const { cleared } = sim.progressIn(game);
      if (game.at === game.lastLantern && game.at !== area.start) game = sim.crossTo(game, area.id, area.start)?.state ?? game;
      const again = way.find((step) => typeof step === 'string' && step !== door && !isLantern(step) && !cleared.includes(step));
      if (again && !(phials === 0 && health < maxHealth * SPENT) && sim.routeTo(game, again)) return again;
      return game.lastLantern;
    }
    if (to === door) return health === maxHealth && phials === game.character.phialsMax && curse === 0 && !canAfford() ? door : game.lastLantern;
    return phials === 0 && health < maxHealth * SPENT ? game.lastLantern : to;
  };

  sit();
  Object.assign(leg, { enter: game.character.level, plus: game.character.sling.plus, sling: game.character.sling.id });
  while (leg.kill === null && leg.chambers < MOST_CHAMBERS) {
    const to = onward();
    walk(to);
    if (isLantern(to)) {
      sit();
      continue;
    }
    const { state, chamber, loadout, carried, seed } = sim.enterChamber(game);
    const fight = play(sim, chamber, loadout, carried, seed, aim, readsIntents);
    leg.chambers++;
    leg.tries.push({ node: to, won: fight.won });
    leg.turns += fight.turns;
    if (fight.won) {
      const won = sim.finishChamber(state, fight.state);
      game = won.state;
      if (won.locked) game = sim.unlock(game)?.state ?? game;
      if (won.slain) Object.assign(leg, { kill: game.character.level, phials: game.character.phialsMax, slots: game.character.equippedCharms.length });
    } else {
      // A battle that never ends is a loss too: the player would walk away.
      const died = sim.die(state, fight.state);
      game = died.state;
      leg.deaths.push({ node: to, cause: fight.cause });
      leg.lost += died.lost;
      if (to === door) beaten++;
    }
  }
  return { state: game, leg };
}
