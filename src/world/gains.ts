// What is given once to a character and is theirs for good: a phial more, which hangs in a chamber until it is cut loose or
// is left by a warden of the Deepwell, and room for a charm more, from a boss. Where each is, is in the areas' own data.
import { areasInOrder } from '../data/areas';
import { ORIGINS } from '../data/origins';
import { MAX_CHARM_SLOTS, PHIALS_TO_FIND } from '../data/tuning-gear';
import type { BattleState, RelicKind } from '../sim/types';
import { nodeOf } from './area';
import { progressIn } from './progress';
import type { AreaProgress, AreaSketch, Carried, Character, Gain } from './types';

type Giver = AreaSketch['nodes'][number];

export const placeId = (area: string, node: string): string => `${area}/${node}`;

const gainOf = ({ slot, phial }: Giver): Gain | null => (slot ? 'slot' : phial !== undefined ? 'phial' : null);

/** What this node still has for this character, if there is anything. */
export function dueAt({ once }: Pick<Character, 'once'>, area: AreaSketch, node: string): Gain | null {
  return once.includes(placeId(area.id, node)) ? null : gainOf(nodeOf(area, node));
}

/** How far down a phial hangs here for this character, if one does. */
export const phialAt = (character: Pick<Character, 'once'>, area: AreaSketch, node: string): number | undefined => (dueAt(character, area, node) === 'phial' ? nodeOf(area, node).phial : undefined);

export function give(character: Character, gain: Gain, from: string): Character {
  const once = [...character.once, from];
  return gain === 'slot'
    ? { ...character, once, charmSlots: Math.min(MAX_CHARM_SLOTS, character.charmSlots + 1) }
    : { ...character, once, phialsMax: Math.min(ORIGINS[character.origin].phials + PHIALS_TO_FIND, character.phialsMax + 1) };
}

/** A phial is found full. */
export const topped = (carried: Carried, gains: Gain[]): Carried => ({ ...carried, phials: carried.phials + gains.filter((gain) => gain === 'phial').length });

export const isHanging = ({ rows }: Pick<BattleState, 'rows'>, relic: RelicKind): boolean => rows.flat().some((cell) => cell?.kind === 'relic' && cell.relic === relic);

/** What is said of each charm slot still shut, from the top down. It is known of areas that are not loaded. */
export const shutSlots = ({ once }: Pick<Character, 'once'>): string[] =>
  areasInOrder().flatMap(({ id, nodes }) => nodes.flatMap((node) => (node.slot && !once.includes(placeId(id, node.id)) ? [node.slot.hint] : [])));

/**
 * All that somebody has come by who is in this cycle and has done this much in each area. It is for a save from before any of it
 * was given: what a place has is counted as had if its chamber must have been won.
 */
export function earned(cycle: number, progress: Record<string, AreaProgress>): Array<{ gain: Gain; from: string }> {
  return areasInOrder().flatMap((area) =>
    area.nodes.flatMap((node) => {
      const gain = gainOf(node);
      return gain && (cycle > 1 || isPast(node, progressIn({ area: area.id, progress }))) ? [{ gain, from: placeId(area.id, node.id) }] : [];
    }),
  );
}

/**
 * Chambers fill again at every rest, but a boss stays dead and a shortcut open. Each phial hangs on the only way to both
 * (`src/world/gains.test.ts`).
 */
const isPast = ({ id, kind }: Giver, { cleared, shortcuts, slain }: AreaProgress): boolean => slain.length > 0 || (kind !== 'boss' && (shortcuts.length > 0 || cleared.includes(id)));
