// How the Deepwell gets harder, and pays better (GDD §6.4). All of it is worked out from `DEPTHS` in ./tuning-world, so
// that when the areas change the well changes with them. `src/world/floors.ts` puts it together.

/** Floors from one Lantern to the next. The last of them has a warden. */
export const STRETCH = 5;

/**
 * Floors that are as much further down as one area is from the next. A floor lies at `hypot(own, floors / this)`, in areas:
 * `own` is where a character of that level belongs. So the first floor is theirs, and the further down, the less it matters
 * who they are.
 */
export const FLOORS_PER_AREA = 18;
/**
 * How much of how far down a character belongs counts for where their first floor lies. At 1 it is their own area, and by the
 * bots everybody dies at about the eighth floor, whatever they are. At less, whoever is stronger has a longer way to go
 * before the well catches up with them. What the floors pay goes by all of it: nobody is to be worse off for being strong.
 */
export const LEVEL_COUNTS = 0.25;

/**
 * What the Gloam of a floor have of what they would in an area as deep. A chamber there is come to with a Lantern a step or
 * two behind, and can be come to again. Here, five are gone through on the phials of one rest, and there is one go at each.
 */
export const FLOOR_EASE = { health: 0.9, harm: 0.8 };

/** Motes grow by this share for each floor, over and above what its depth gives: it should pay to go on. */
export const MOTES_PER_FLOOR = 0.01;

/** Rows a floor may have. An area's longer chambers are cut to it, so that a floor is over in a minute or two. */
export const MOST_ROWS = 12;
/**
 * Misses before the Press moves are never fewer than this, whatever the turns of the well say. By the bots, an early floor
 * is won 81% of the time on 4 and 97% on 5 or 6. At 5 the Short Breath would come to nothing on most floors.
 */
export const LEAST_MISSES = 4;
/** Of a clot, for each kind of feature. */
export const MOST_SHARE = 0.4;

/** What a floor asks for, by weight. */
export const FLOOR_GOALS = { slay: 6, clear: 2, motes: 1, chest: 1 };
/** In the first area's numbers, as every cache is written. */
export const CACHE = { least: 60, most: 140 };

/**
 * How many groups of Gloam a floor has, from each floor on: one alone, or two of a kind. Fewer than an area's chambers at
 * first, since five floors are gone through on the phials of one rest. This tells more than any scale does: by the bots, a
 * third group costs about what a hundred floors do. A warden has as many with it as go past two.
 */
export const GROUPS_AT = [
  { from: 1, count: 1 },
  { from: 16, count: 2 },
  { from: 201, count: 3 },
];

/** Up to this floor each draws on one area alone. After it, each group of Gloam is as likely as this to be from another. */
export const MIX = { after: 20, chance: 0.5 };
/** How far down an area may be, by its `depth`, to be drawn on in the first stretch. One more in each after it. */
export const FIRST_DEPTHS = 2;

/** From this floor on, a warden is as likely as this to be a boss. */
export const BOSSES = { from: 25, chance: 0.5 };
/** Of what they have in their own areas: there, one comes to them rested, and can come again. */
export const WARDENS = { elite: { health: 0.36, guard: 0.7 }, boss: { health: 0.5, guard: 0.75 } };

/** Turns of the well in force at once, from each floor on. */
export const TURNS_AT = [
  { from: 6, count: 1 },
  { from: 61, count: 2 },
  { from: 151, count: 3 },
];
