import type { Levels } from './types';

const clamp01 = (v: number, fallback: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback);

/** Keeps each between 0 and 1. Whatever is not a number (an old save, say) keeps its current value. */
export function clampLevels(levels: Levels, current: Levels): Levels {
  return {
    master: clamp01(levels.master, current.master),
    sfx: clamp01(levels.sfx, current.sfx),
    music: clamp01(levels.music, current.music),
  };
}

/** Slider position to gain. Squared, so that half way sounds about half as loud. */
export const gainOf = (level: number): number => level * level;
