// Between areas: from any lit Lantern to any other, and down past a slain boss. In the style of ./run.
// What can be reached is known of areas that are not loaded. To go there with `crossTo` or `descend`, the area must be.
import { areaBelow, areaOf, AREAS, areasInOrder } from '../data/areas';
import { nodeOf } from './area';
import { isKindled, progressIn } from './progress';
import { restAt } from './run';
import type { AreaNode, AreaSketch, Arrived, GameState } from './types';

/** Every Lantern lit so far, by area from the top down, each in the order of its map. */
export const litLanterns = (state: GameState): Array<{ area: AreaSketch; lanterns: AreaSketch['nodes'] }> =>
  areasInOrder()
    .map((area) => ({ area, lanterns: area.nodes.filter((n) => n.kind === 'lantern' && progressIn(state, area.id).kindled.includes(n.id)) }))
    .filter(({ lanterns }) => lanterns.length > 0);

/**
 * From the lit Lantern stood at to another. It is not a rest: nothing heals, and no chamber fills again. But it is where the
 * player wakes from then on, so that `lastLantern` is always in the area they are in.
 */
export function crossTo(state: GameState, area: string, lantern: string): Arrived | null {
  const here = nodeOf(AREAS[state.area], state.at);
  const isLit = litLanterns(state).some((lit) => lit.area.id === area && lit.lanterns.some((n) => n.id === lantern));
  if (state.battle || state.well.run || here.kind !== 'lantern' || !isKindled(state, here) || !isLit || (area === state.area && lantern === state.at)) return null;
  return { state: { ...state, area, at: lantern, from: null, lastLantern: lantern }, area: areaOf(area), lantern, isNew: false };
}

/** Where the stair behind this boss's door goes, if the boss is dead and there is anywhere to go. */
export function wayDown(state: GameState, node: AreaNode): AreaSketch | null {
  return node.kind === 'boss' && progressIn(state).slain.includes(node.boss) ? areaBelow(state.area) : null;
}

/** Down from the boss's door to the first Lantern of the next area, which takes light. Sitting down there is a rest. */
export function descend(state: GameState): Arrived | null {
  const below = state.battle || state.well.run ? null : wayDown(state, nodeOf(AREAS[state.area], state.at));
  if (!below) return null;
  const area = areaOf(below.id);
  const { state: rested, kindled } = restAt({ ...state, area: area.id }, area.start);
  return { state: rested, area, lantern: area.start, isNew: kindled };
}
