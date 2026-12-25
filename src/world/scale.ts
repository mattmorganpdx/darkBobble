// How far down an area is, in numbers.
import { CYCLE_STEP, CYCLE_TAPER, DEPTHS, PASS_OVER, type Depth } from '../data/tuning-world';
import type { Scale } from '../sim/types';
import { sketchOf } from '../data/areas';
import { levelCost } from './character';
import type { AreaDef, GameState } from './types';

const depthOf = ({ depth }: Pick<AreaDef, 'depth'>): Depth => DEPTHS[Math.max(1, Math.min(DEPTHS.length, depth)) - 1];

export function scaleFor(area: Pick<AreaDef, 'depth'>, cycle: number): Scale {
  const own = depthOf(area);
  /** Steps since the first cycle. */
  const taken = (part: keyof Scale): number => Math.min(cycle, CYCLE_TAPER.after) - 1 + CYCLE_TAPER[part] * Math.max(0, cycle - CYCLE_TAPER.after);
  const at = (part: keyof typeof CYCLE_STEP): number => own[part] + CYCLE_STEP[part] * taken(part);
  return { health: own.health + own.healthAgain * taken('health'), harm: at('harm'), guard: at('guard'), motes: at('motes') };
}

export const shardsAt = (area: Pick<AreaDef, 'depth'>): number => depthOf(area).shards;

/**
 * What a merchant's price is multiplied by: what a mote is worth in the deepest area come to this cycle. It is the same
 * wherever they stand, or a purse filled at the bottom would buy flasks without end at the top.
 */
export function priceScale({ area, progress, cycle }: Pick<GameState, 'area' | 'progress' | 'cycle'>): number {
  const depths = [area, ...Object.keys(progress)].map((id) => sketchOf(id)?.depth ?? 1);
  return scaleFor({ depth: Math.max(...depths) }, cycle).motes;
}

/** The level a character comes in at and is meant to leave at, and the reinforcements of the sling they come with. */
export const levelsAt = (area: Pick<AreaDef, 'depth'>): { enter: number; leave: number; plus: number } => {
  const { enter, leave, plus } = depthOf(area);
  return { enter, leave, plus };
};

/** Where a first pass leaves a character who comes in at `enter` and spends every mote on levels. `once` is what the chambers give, each won once. */
export function levelAfter(enter: number, once: number): number {
  let left = once * PASS_OVER;
  let level = enter;
  while (left >= levelCost(level)) left -= levelCost(level++);
  return level + left / levelCost(level);
}
