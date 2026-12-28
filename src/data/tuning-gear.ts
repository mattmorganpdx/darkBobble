// Every number that turns gear into a loadout, and motes and shards into gear (GDD §5.3 to §5.6).
import type { Goods, Grade } from '../world/types';

/** Growth per point of a stat, as a multiple of `SCALING`. C is what the Censer-sling has. */
export const GRADE_WORTH: Record<Grade, number> = { E: 0.3, D: 0.6, C: 1, B: 1.3, A: 1.6, S: 2 };

export const MAX_PLUS = 10;
/** Share of a sling's harm that each reinforcement adds. */
export const PLUS_WORTH = 0.06;
/** Shards for +1 to +10, for a sling with nothing odd about it. */
export const REINFORCE = [1, 1, 2, 3, 5, 7, 9, 12, 15, 20];

/** Attunement for each rite slot. */
export const RITE_SLOTS_AT = [10, 16, 24, 34];
/** Value at a stat of 10, and the change per full-worth point either side, as in `SCALING`. Attunement and Fortune. */
export const CHARGE_RATE = { at10: 1, perPoint: 0.04 };
/** How much rarer finding nothing is. */
export const LUCK = { at10: 1, perPoint: 0.04, least: 0.5 };

/** Slots to begin with, and the most there can be. */
export const CHARM_SLOTS = 2;
export const MAX_CHARM_SLOTS = 4;
/** Phials there are to find, on top of what an origin begins with. Two hang in the areas, and a warden of the Deepwell has the last. */
export const PHIALS_TO_FIND = 3;

/** In motes, each. */
export const GOODS_PRICE: Record<Goods, number> = { shards: 260, keys: 500, lees: 1200, pitch: 90, cure: 120, wick: 150 };
/** Share of its price that a merchant pays for a thing. */
export const SELL_SHARE = 0.25;
/** What finding gear already owned gives instead. */
export const DUPLICATE_SHARDS = 3;
