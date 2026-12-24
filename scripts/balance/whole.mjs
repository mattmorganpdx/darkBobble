// The Chapel as a player goes through it: from a new game to the Chandler's death, with health, phials and motes carried
// from chamber to chamber, a level bought whenever a Lantern is near and the motes are there, and every death paid for.
import { play } from './bots.mjs';
import { characterOf } from './builds.mjs';

/** The way down. The cupboard is a fork, taken until its chest has been had. */
const WAY = ['door-lantern', 'narthex', 'nave', 'almonry', 'choir-stair', 'choir-lantern', 'font', 'sextons-walk', 'bell-rope', 'chandlers-door'];
const DOOR = 'chandlers-door';
/** Bought in turn. */
const LEVELS = ['vigor', 'might'];
/** Chambers after which a run is given up. */
const MOST_CHAMBERS = 200;

/** Whether to go back and rest before going on: no phials, and under this share of health. */
const SPENT = 0.5;

export function playRun(sim, build, seed, aim, readsIntents) {
  const area = sim.AREAS.chapel;
  let game = { ...sim.newGame(build.origin, seed), character: characterOf(sim, build) };
  let hasChest = false;
  const run = { won: false, deaths: [], chambers: 0, turns: 0, banked: 0, dropped: 0, reclaimed: 0, lost: 0, level: 1 };

  const isLantern = (id) => sim.nodeOf(area, id).kind === 'lantern';
  const canAfford = () => game.character.motes >= sim.levelCost(game.character.level);
  const walk = (to) => {
    const steps = sim.routeTo(game, to);
    if (!steps) throw new Error(`no way from ${game.at} to ${to}`);
    if (steps.length > 0) game = steps.at(-1).state;
  };
  const sit = () => {
    while (canAfford()) {
      const { state, cost } = sim.raise(game, LEVELS[(game.character.level - 1) % LEVELS.length]);
      game = state;
      run.banked += cost;
    }
    game = sim.rest(game).state;
  };
  /** Where to go next. Everything still to do lies below the Lantern last rested at. */
  const onward = () => {
    const { maxHealth } = sim.loadoutOf(game.character);
    const { health, phials } = game.carried;
    const isWhole = health === maxHealth && phials === game.character.phialsMax;
    const { cleared, shortcuts } = sim.progressIn(game);
    if (shortcuts.length > 0) return isWhole && !canAfford() ? DOOR : game.lastLantern;
    if (phials === 0 && health < maxHealth * SPENT) return game.lastLantern;
    return WAY.slice(WAY.indexOf(game.lastLantern) + 1).find((id) => !cleared.includes(id) && !(id === 'almonry' && hasChest));
  };

  sit();
  while (!run.won && run.chambers < MOST_CHAMBERS) {
    const to = onward();
    walk(to);
    if (isLantern(to)) {
      sit();
      continue;
    }
    const { state, chamber, loadout, carried, seed: battleSeed } = sim.enterChamber(game);
    const fight = play(sim, chamber, loadout, carried, battleSeed, aim, readsIntents);
    run.chambers++;
    run.turns += fight.turns;
    if (fight.won) {
      const won = sim.finishChamber(state, fight.state);
      game = won.state;
      run.reclaimed += won.reclaimed;
      if (to === 'almonry') hasChest = true;
      run.won = won.slain !== null;
    } else {
      // A battle that never ends is a loss too: the player would walk away.
      const died = sim.die(state, fight.state);
      game = died.state;
      run.deaths.push({ node: to, cause: fight.cause });
      run.dropped += died.remnant?.motes ?? 0;
      run.lost += died.lost;
    }
  }
  return { ...run, level: game.character.level };
}
