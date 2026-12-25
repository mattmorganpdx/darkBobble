// Numbers for the chamber sim. Change feel and balance here, not in the logic.
import type { BattleSling, Loadout, Scale } from './types';

/** Centre-to-centre distance at which a flying orb stops. Under 1, so it can squeeze through a one-orb gap. */
export const TOUCH_DISTANCE = 0.86;
/** Touching orbs of one humour needed to go free. */
export const MATCH_SIZE = 3;
/** Orbs freed in one turn that push a pressed clot back a row. */
export const PUSHBACK_FREED = 7;
export const MOTES_PER_POP = 2;
export const MOTES_PER_DROP = 5;

/** A weakness humour multiplies freeing damage, a crit multiplies a strike, a stagger multiplies the whole turn. */
export const WEAK_FACTOR = 2;
export const CRIT_FACTOR = 2;
export const STAGGER_FACTOR = 1.5;

export const CURSE_PER_ORB = 12;
/** Curse at which the player is hollowed. */
export const FULL_CURSE = 100;

/** The Gloam grow and summon no lower than this many rows above the vigil line, or the clot's lowest row if that is lower. */
export const GROW_MARGIN = 3;
/** Furthest from itself, in orb diameters, that an enemy can grow or summon through the orbs around it. */
export const GROW_REACH = 3;
/** Living enemies of one kind at which nothing summons more of them. */
export const SUMMON_LIMIT = 3;

/** Radians either side of the aim that a `twin` sling throws its two orbs. */
export const TWIN_SPREAD = 0.09;
/** Furthest, in orb diameters, that a `lob` looks along the row behind for an empty cell. */
export const LOB_REACH = 1;

/** The most charge that can be held. No rite may cost more. */
export const CHARGE_MAX = 60;
/** Strike harm of a `needle` that crits an enemy with no room behind it to go through, on top of the crit. */
export const DRIVE_FACTOR = 1.5;
/** What is left of a warded strike. */
export const WARD_FACTOR = 0.5;
/** Harm of a pitch flask to each enemy beside it, as a multiple of `Loadout.power`. */
export const PITCH_POWER = 3;

/** How much of the aim guide is left once it has been put out (`BattleState.snuffed`), in orb diameters: enough to see which way the sling points. */
export const SNUFFED_GUIDE = 1.9;

/** The first area in the first cycle. */
export const NO_SCALE: Scale = { health: 1, harm: 1, guard: 1, motes: 1 };

export const PLAIN_SLING: BattleSling = { id: 'censer-sling', shot: 'plain', pressWeight: 1 };

/** A level-one Lampwright with nothing equipped. */
export const DEFAULT_LOADOUT: Loadout = {
  maxHealth: 100,
  power: 10,
  strike: 6,
  critChance: 0.05,
  guideLength: 9,
  guideBounces: 1,
  queueDepth: 1,
  moteGain: 1,
  wildChance: 0,
  phialHeal: 40,
  sling: PLAIN_SLING,
  rites: [],
  chargeRate: 1,
  perks: [],
};
export const DEFAULT_PHIALS = 3;
