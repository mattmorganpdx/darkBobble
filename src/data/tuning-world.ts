// How the way down gets harder, and pays better. The curve these make is in docs/AREAS.md, and `src/world/scale.test.ts` holds them to it.
import type { Scale } from '../sim/types';

export interface Depth extends Scale {
  /** The level it is made for: on first coming in, and on leaving with its boss dead. */
  enter: number;
  leave: number;
  /** And how often the sling in hand has been reinforced by then. */
  plus: number;
  /** Added to `health` for each cycle after the first (`CYCLE_STEP`). */
  healthAgain: number;
  /** Shards are found in lots of this many times what the loot table says. */
  shards: number;
}

/**
 * By `AreaDef.depth`, from 1. Enemies are written in the first area's numbers. Health, harm and guard follow what the one
 * who enters has grown to: `health` is what they do to a Gloam in a turn, strikes and all, `harm` is their own health and
 * `guard` what an orb of theirs does, each beside a new character's. When health runs ahead of that only the drop keeps up
 * with it, and nothing rooted can be dropped. When guard does, by however little, a parry takes an orb more.
 *
 * `healthAgain` has one number for each depth, and not one for all, because of what is rooted. It is worn down on most turns
 * by the strike and half an orb's worth beside it, and strikes grow with Finesse and levels alone: worth 0.6 of an orb to a
 * new character, and 0.25 to one at level 36. What is written for the Chapel counts on the first, and what is written for
 * the Throne on the second. So from one cycle to the next each area's health rises by as much as that wear does for whoever
 * comes to it, which is least at the top, and more for what they did not have the first time: rites, two charms more to wear
 * and two or three phials. From the fourth area on, health and harm have a little over for the first of those as well.
 * `src/world/scale.test.ts` holds it to that.
 */
export const DEPTHS: Depth[] = [
  { enter: 1, leave: 8, plus: 0, health: 1, harm: 1, guard: 1, motes: 1, healthAgain: 7.2, shards: 1 },
  { enter: 8, leave: 15, plus: 3, health: 1.5, harm: 1.25, guard: 1.4, motes: 3, healthAgain: 8, shards: 1 },
  { enter: 15, leave: 22, plus: 6, health: 2.5, harm: 1.65, guard: 2.3, motes: 5.6, healthAgain: 8.3, shards: 2 },
  { enter: 22, leave: 29, plus: 8, health: 4.2, harm: 2.4, guard: 3.7, motes: 9, healthAgain: 8.8, shards: 2 },
  { enter: 29, leave: 36, plus: 9, health: 5.8, harm: 3.05, guard: 5.4, motes: 13, healthAgain: 8.5, shards: 3 },
  { enter: 36, leave: 43, plus: 9, health: 6.9, harm: 3.75, guard: 6.9, motes: 18, healthAgain: 8.6, shards: 3 },
];

/**
 * Added to an area's own numbers for each cycle after the first, so that the second begins a little past where the first ended.
 * Health is by depth, in `DEPTHS`. Harm keeps to what a character's health has grown by, or the blow that would have left them
 * standing in the first cycle does not. In the Chapel it is a little over, for whoever comes back to it with six phials or more.
 */
export const CYCLE_STEP: Omit<Scale, 'health'> = { harm: 3.6, guard: 8, motes: 18 };
/**
 * How much of a step each cycle past `after` adds. By then every stat bought is past its second soft cap, and a cycle is worth
 * less to a character than the one before it was. It is worth less still to what a strike does.
 */
export const CYCLE_TAPER = { after: 3, health: 0.65, harm: 0.9, guard: 0.9, motes: 1 };

/** Rows a chamber, or a floor of the Deepwell, may have sunk before the first shot. More would leave no time for one. */
export const MOST_SUNK = 3;

/** Motes the Chapel's chambers give, each won once, by `pnpm balance`. An area written in the same numbers gives this many times its `motes`. */
export const CHAPEL_PASS = 5200;

/**
 * What a pass of an area leaves for levels, for each mote its chambers give when each is won once. Some are won again after
 * a death or a rest, and some motes go to merchants or are never fetched back: `pnpm balance --whole` has it come to this.
 */
export const PASS_OVER = 1.15;
