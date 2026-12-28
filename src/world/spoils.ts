// What a warden of the Deepwell leaves besides shards: gear that is nowhere else, lees, and once a phial. In the style of ./loot.
import { rngOf, seedFrom } from '../core/rng';
import { BANDS, GEAR_CHANCE, LEES, PHIAL_FROM } from '../data/tuning-spoils';
import { give } from './gains';
import { gain, ownsGear } from './loot';
import { WELL } from './place';
import type { Character, Found, Gain, GameState, Item } from './types';

/** What a warden on this floor could still leave: of their own band and those above it, what is not owned. The deeper band counts for more. */
export function gearAt(character: Character, floor: number): Array<{ item: Extract<Item, { id: string }>; weight: number }> {
  return BANDS.flatMap(({ from, gear }, i) => (floor < from ? [] : gear.filter((item) => !ownsGear(character, item)).map((item) => ({ item, weight: i + 1 }))));
}

export const leesAt = (floor: number): number => (floor < LEES.from ? 0 : 1 + Math.floor((floor - LEES.from) / LEES.oneMoreEach));

/** `roll` is the warden's own, from `BattleState.loot`: the same one in the same save always comes to the same thing. */
export function takeSpoils({ character, seed }: Pick<GameState, 'character' | 'seed'>, floor: number, warden: string, roll: number): { character: Character; found: Found[]; gains: Gain[] } {
  const rng = rngOf({ rng: seedFrom(`${seed}/${WELL}/${floor}/spoils/${roll}`) });
  const items: Item[] = [];
  const left = gearAt(character, floor);
  if (rng.chance(GEAR_CHANCE) && left.length > 0) {
    let at = rng.float() * left.reduce((sum, { weight }) => sum + weight, 0);
    items.push((left.find(({ weight }) => (at -= weight) < 0) ?? left[0]).item);
  }
  const lees = leesAt(floor);
  if (lees > 0) items.push({ kind: 'lees', count: lees });
  const gains: Gain[] = floor >= PHIAL_FROM && !character.once.includes(WELL) ? ['phial'] : [];
  const paid = gains.reduce((c, one) => give(c, one, WELL), character);
  return { character: items.reduce((c, item) => gain(c, item).character, paid), gains, found: items.map((item) => ({ source: 'slain', enemy: warden, item })) };
}
