// Numbers for the chamber sim. Change feel and balance here, not in the logic.
import type { Loadout } from './types';

/** Centre-to-centre distance at which a flying orb stops. Under 1, so it can squeeze through a one-orb gap. */
export const TOUCH_DISTANCE = 0.86;
/** Touching orbs of one humour needed to go free. */
export const MATCH_SIZE = 3;
/** Orbs freed in one turn that push a pressed clot back a row. */
export const PUSHBACK_FREED = 7;
export const MOTES_PER_POP = 2;
export const MOTES_PER_DROP = 5;

/** A level-one Lampwright with nothing equipped. */
export const DEFAULT_LOADOUT: Loadout = {
  maxHealth: 100,
  power: 10,
  strike: 6,
  critChance: 0.05,
  guideLength: 7.5,
  guideBounces: 1,
  queueDepth: 1,
  moteGain: 1,
  wildChance: 0,
  phialHeal: 40,
};
export const DEFAULT_PHIALS = 3;
