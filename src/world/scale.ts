// How far down an area is, in numbers.
import { CYCLE_STEP, DEPTHS, PASS_OVER, type Depth } from '../data/tuning-world';
import type { Scale } from '../sim/types';
import { levelCost } from './character';
import type { AreaDef } from './types';

const depthOf = ({ depth }: Pick<AreaDef, 'depth'>): Depth => DEPTHS[Math.max(1, Math.min(DEPTHS.length, depth)) - 1];

export function scaleFor(area: Pick<AreaDef, 'depth'>, cycle: number): Scale {
  const own = depthOf(area);
  const at = (part: keyof Scale): number => own[part] + CYCLE_STEP[part] * (cycle - 1);
  return { health: at('health'), harm: at('harm'), guard: at('guard'), motes: at('motes') };
}

export const shardsAt = (area: Pick<AreaDef, 'depth'>): number => depthOf(area).shards;

/** The level a character comes in at and is meant to leave at. */
export const levelsAt = (area: Pick<AreaDef, 'depth'>): { enter: number; leave: number } => {
  const { enter, leave } = depthOf(area);
  return { enter, leave };
};

/** Where a first pass leaves a character who comes in at `enter` and spends every mote on levels. `once` is what the chambers give, each won once. */
export function levelAfter(enter: number, once: number): number {
  let left = once * PASS_OVER;
  let level = enter;
  while (left >= levelCost(level)) left -= levelCost(level++);
  return level + left / levelCost(level);
}
