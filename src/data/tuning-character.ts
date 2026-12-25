// Every number that turns a character into a loadout (GDD §5.1).

export const LIFETIME_CAP = 999_999_999;
export const STAT_CAP = 99;

/** Motes for the next level: base + linear * n + square * n², n being levels already bought. */
export const LEVEL_COST = { base: 500, linear: 110, square: 6 };

/** What a point is worth in each band. */
export const SOFT_CAPS = [
  { upTo: 20, worth: 1 },
  { upTo: 40, worth: 0.5 },
  { upTo: Infinity, worth: 0.2 },
];

/**
 * What every level past `after` adds to health and to harm, whatever stat it was spent on, as a share of what they come
 * to without it. The soft caps are there to spread points about; without this they would also make a level worth less and
 * less to somebody who had spread them, just as the Gloam begin to take more.
 */
export const LEVEL_GROWTH = { after: 12, each: 0.04 };

/** Value at a stat of 10, and the change per full-worth point either side. */
export const SCALING = {
  maxHealth: { at10: 100, perPoint: 6 },
  power: { at10: 10, perPoint: 1 },
  strike: { at10: 6, perPoint: 0.6 },
  critChance: { at10: 0.05, perPoint: 0.01 },
  guideLength: { at10: 9, perPoint: 0.8 },
  moteGain: { at10: 1, perPoint: 0.02 },
  wildChance: { at10: 0, perPoint: 0.004 },
};

/** Insight needed for each step up. Everyone sees one bounce: a blind bank shot is no fun on a phone. */
export const GUIDE_BOUNCES_AT = [0, 20];
export const QUEUE_DEPTH_AT = [18, 35];

/** Share of max health one phial restores. */
export const PHIAL_SHARE = 0.4;
