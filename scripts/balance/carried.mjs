// Somebody who has finished one cycle and begins the next, for `--whole --cycle N` and for `--deals`.
import { characterOf, comeBy, levelOf } from './builds.mjs';
import { CHARMS, RITES } from './outfit.mjs';

/** The level a Lampwright comes to each area at, from the top, by cycle: medians of whole games from the very beginning (`--areas 42`). */
export const LEVELS = {
  2: [43, 49, 54, 59, 65, 68],
  3: [75, 79, 83, 88, 93, 95],
  4: [99, 104, 109, 113, 117, 121],
  5: [125, 129, 133, 137, 141, 144],
  6: [147, 150, 153, 156, 159, 162],
  7: [165, 168, 171, 174, 176, 178],
};

const levelled = (build, character, level) => {
  for (; character.level < level; character.level++) character.stats[levelOf(build, character.level - 1, character)]++;
  return { ...character, sling: { ...character.sling, plus: 10 } };
};

/** With all that the bot would wear, for it to choose from, a sling mended to the last, and what it carries to throw and drink. */
export function carriedOver(sim, build, cycle) {
  const character = comeBy(sim, levelled(build, characterOf(sim, build), LEVELS[Math.min(7, cycle)][0]), build, { cycle });
  return { ...character, charms: [...new Set([...character.charms, ...CHARMS])], rites: [...new Set([...character.rites, ...RITES])], inventory: { ...character.inventory, pitch: 2, cure: 1 } };
}

/** The same on coming to an area, wearing what it would have chosen by then, in two slots: a clot is dealt to be fair to somebody without all there is to be given. */
export function comeTo(sim, build, cycle, area) {
  const character = levelled(build, characterOf(sim, build), LEVELS[cycle][area.depth - 1]);
  const rite = RITES.find((id) => character.stats.attunement >= sim.RITES[id].attunement);
  return { ...character, charms: CHARMS.slice(0, 2), equippedCharms: CHARMS.slice(0, 2), rites: [rite], equippedRites: [rite] };
}
