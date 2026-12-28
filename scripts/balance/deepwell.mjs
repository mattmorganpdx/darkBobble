// The Deepwell as a player goes down it: from the first floor to a death, with health and phials carried from floor to
// floor, and at every Lantern as many levels bought as the motes will pay for.
import { play } from './bots.mjs';
import { characterOf, comeBy, levelOf } from './builds.mjs';

/** Floors after which a run is called off. No bot has come near it. */
const MOST_FLOORS = 1000;

/**
 * One run by a character of this level, their sling reinforced `plus` times. For each floor come to: what it was, how it
 * went, and the motes it gave.
 */
export function playWell(sim, build, seed, { level, plus, began = 0 }, aim, readsIntents) {
  // Somebody of this level has been to the bottom of every area that is left by it.
  const areas = sim.areasInOrder().filter((area) => sim.levelsAt(area).leave <= level).length;
  const character = comeBy(sim, characterOf(sim, build), build, { areas });
  for (; character.level < level; character.level++) character.stats[levelOf(build, character.level - 1, character)]++;
  character.sling = { ...character.sling, plus };
  const fresh = sim.newGame(build.origin, seed);
  // The boards are up, and the Lantern to begin at is lit.
  let game = sim.enterWell({ ...fresh, character, cycle: 2, well: { ...fresh.well, lit: began } }, began);
  const floors = [];
  while (floors.length < MOST_FLOORS) {
    const { number, kind, isBoss, turns, host, warden } = sim.floorOf(game);
    const { state, chamber, loadout, carried, seed: battleSeed } = sim.enterFloor(game);
    const fight = play(sim, chamber, loadout, carried, battleSeed, aim, readsIntents);
    floors.push({ number, kind: isBoss ? 'boss' : kind, turns: turns.map((t) => t.id), host, warden, won: fight.won, cause: fight.cause, length: fight.turns, motes: fight.motes });
    if (!fight.won) return { floors, level: sim.dieInWell(state, fight.state).state.character.level };
    const won = sim.finishFloor(state, fight.state);
    game = won.won.state;
    if (!won.lantern) continue;
    for (let raised = game; raised; raised = sim.raise(game, levelOf(build, game.character.level - 1, game.character))?.state) game = raised;
  }
  return { floors, level: game.character.level };
}
