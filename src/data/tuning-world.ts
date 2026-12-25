// How the way down gets harder, and pays better. The curve these make is in docs/AREAS.md, and `src/world/scale.test.ts` holds them to it.
import type { Scale } from '../sim/types';

export interface Depth extends Scale {
  /** The level it is made for: on first coming in, and on leaving with its boss dead. */
  enter: number;
  leave: number;
  /** And how often the sling in hand has been reinforced by then. */
  plus: number;
  /** Shards are found in lots of this many times what the loot table says. */
  shards: number;
}

/**
 * By `AreaDef.depth`, from 1. Enemies are written in the first area's numbers. Health, harm and guard follow what the one
 * who enters has grown to: `health` is what they do to a Gloam in a turn, strikes and all, `harm` is their own health and
 * `guard` what an orb of theirs does, each beside a new character's. When health runs ahead of that only the drop keeps up
 * with it, and nothing rooted can be dropped. When guard does, by however little, a parry takes an orb more.
 */
export const DEPTHS: Depth[] = [
  { enter: 1, leave: 8, plus: 0, health: 1, harm: 1, guard: 1, motes: 1, shards: 1 },
  { enter: 8, leave: 15, plus: 3, health: 1.5, harm: 1.25, guard: 1.4, motes: 3, shards: 1 },
  { enter: 15, leave: 22, plus: 6, health: 2.5, harm: 1.65, guard: 2.3, motes: 5.6, shards: 2 },
  { enter: 22, leave: 29, plus: 8, health: 4, harm: 2.35, guard: 3.7, motes: 9, shards: 2 },
  { enter: 29, leave: 36, plus: 9, health: 5.4, harm: 2.95, guard: 5.4, motes: 13, shards: 3 },
  { enter: 36, leave: 43, plus: 9, health: 6.4, harm: 3.6, guard: 6.9, motes: 18, shards: 3 },
];

/** Added to an area's own numbers for each cycle after the first, so that the second begins a little past where the first ended. */
export const CYCLE_STEP: Scale = { health: 7.7, harm: 3.5, guard: 8, motes: 18 };

/** Motes the Chapel's chambers give, each won once, by `pnpm balance`. An area written in the same numbers gives this many times its `motes`. */
export const CHAPEL_PASS = 5200;

/**
 * What a pass of an area leaves for levels, for each mote its chambers give when each is won once. Some are won again after
 * a death or a rest, and some motes go to merchants or are never fetched back: `pnpm balance --whole` has it come to this.
 */
export const PASS_OVER = 1.15;
