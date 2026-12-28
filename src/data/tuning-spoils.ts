// What the wardens of the Deepwell leave besides shards, and what comes of going on (GDD §6.4).
import type { Item } from '../world/types';

/** The gear of each depth. A warden may leave anything of their own band or of one above it, and only what is not owned. */
export const BANDS: Array<{ from: number; gear: Array<Extract<Item, { id: string }>> }> = [
  { from: 10, gear: [{ kind: 'charm', id: 'heel-of-bread' }, { kind: 'charm', id: 'rope-burn' }, { kind: 'rite', id: 'long-watch' }] },
  { from: 25, gear: [{ kind: 'sling', id: 'sounding-line' }, { kind: 'charm', id: 'counted-stone' }, { kind: 'charm', id: 'boiled-oil' }] },
  { from: 50, gear: [{ kind: 'rite', id: 'shoulder' }, { kind: 'charm', id: 'ballast' }, { kind: 'charm', id: 'answering-lamp' }] },
  { from: 100, gear: [{ kind: 'sling', id: 'windlass' }, { kind: 'charm', id: 'nine-knots' }] },
  { from: 200, gear: [{ kind: 'rite', id: 'whole-weight' }, { kind: 'charm', id: 'bottom-stone' }] },
];
/** How often a warden leaves any of it, while there is any to leave. */
export const GEAR_CHANCE = 0.4;

/** The first warden beaten this deep or deeper leaves a phial, once for a character. */
export const PHIAL_FROM = 25;

/** Lees, from every warden this deep and deeper: one, and one more for each so many floors after. */
export const LEES = { from: 25, oneMoreEach: 50 };
/** For working something into a sling, or something else in its place. */
export const INFUSE_COST = 3;

/** Motes are worth this much more for each floor won since the run began, up to `most`. */
export const LONG_WAY = { each: 0.02, most: 1 };
