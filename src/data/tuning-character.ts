// Every number that turns a character into a loadout (GDD §5.1).

import type { OriginId, Stats } from '../world/types';

export const LIFETIME_CAP = 999_999_999;
export const STAT_CAP = 99;

/** Motes for the next level: base + linear * n + square * n², n being levels already bought. */
export const LEVEL_COST = { base: 400, linear: 70, square: 5 };

export const ORIGINS: Record<OriginId, { name: string; stats: Stats; phials: number }> = {
  lampwright: {
    name: 'Lampwright',
    stats: { vigor: 10, might: 10, finesse: 10, insight: 10, attunement: 10, fortune: 10 },
    // Three for everyone, and the Lampwright's one extra.
    phials: 4,
  },
};

/** What a point is worth in each band. */
export const SOFT_CAPS = [
  { upTo: 20, worth: 1 },
  { upTo: 40, worth: 0.5 },
  { upTo: Infinity, worth: 0.2 },
];

/** Value at a stat of 10, and the change per full-worth point either side. */
export const SCALING = {
  maxHealth: { at10: 100, perPoint: 6 },
  power: { at10: 10, perPoint: 1 },
  strike: { at10: 6, perPoint: 0.6 },
  critChance: { at10: 0.05, perPoint: 0.01 },
  guideLength: { at10: 7.5, perPoint: 0.5 },
  moteGain: { at10: 1, perPoint: 0.02 },
  wildChance: { at10: 0, perPoint: 0.004 },
};

/** Insight needed for each step up. */
export const GUIDE_BOUNCES_AT = [15, 30];
export const QUEUE_DEPTH_AT = [18, 35];

/** Share of max health one phial restores. */
export const PHIAL_SHARE = 0.4;
