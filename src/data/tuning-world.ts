// How the way down gets harder, and pays better. The curve these make is in docs/AREAS.md, and `src/world/scale.test.ts` holds them to it.
import type { Scale } from '../sim/types';

export interface Depth extends Scale {
  /** The level it is made for: on first coming in, and on leaving with its boss dead. */
  enter: number;
  leave: number;
  /** Shards are found in lots of this many times what the loot table says. */
  shards: number;
}

/** By `AreaDef.depth`, from 1. Enemies are written in the first area's numbers. */
export const DEPTHS: Depth[] = [
  { enter: 1, leave: 8, health: 1, harm: 1, guard: 1, motes: 1, shards: 1 },
  { enter: 8, leave: 15, health: 1.5, harm: 1.25, guard: 1.2, motes: 2.4, shards: 1 },
  { enter: 15, leave: 22, health: 2.1, harm: 1.4, guard: 1.5, motes: 4.5, shards: 2 },
  { enter: 22, leave: 29, health: 2.7, harm: 1.6, guard: 1.8, motes: 7.2, shards: 2 },
  { enter: 29, leave: 36, health: 3.2, harm: 1.7, guard: 2.1, motes: 10.5, shards: 3 },
  { enter: 36, leave: 43, health: 3.7, harm: 1.85, guard: 2.4, motes: 14.5, shards: 3 },
];

/** Added to an area's own numbers for each cycle after the first, so that the second begins a little past where the first ended. */
export const CYCLE_STEP: Scale = { health: 2.9, harm: 0.95, guard: 1.6, motes: 14.5 };

/** Motes the Chapel's chambers give, each won once, by `pnpm balance`. An area written in the same numbers gives this many times its `motes`. */
export const CHAPEL_PASS = 4500;

/**
 * What a pass of an area is worth in all, for each mote its chambers give when each is won once. Chambers fill again at
 * every rest: the bots play about eighteen in the Chapel to win its eight, though the later ones less often.
 */
export const PASS_OVER = 1.5;
