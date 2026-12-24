import {
  GUIDE_BOUNCES_AT,
  LEVEL_COST,
  LIFETIME_CAP,
  ORIGINS,
  PHIAL_SHARE,
  QUEUE_DEPTH_AT,
  SCALING,
  SOFT_CAPS,
  STAT_CAP,
} from '../data/tuning-character';
import type { Loadout } from '../sim/types';
import type { Character, OriginId, Stat } from './types';

export function newCharacter(origin: OriginId): Character {
  const { stats, phials } = ORIGINS[origin];
  return { origin, stats: { ...stats }, level: 1, motes: 0, lifetimeMotes: 0, phialsMax: phials };
}

/** Motes to go from `level` to the next. */
export function levelCost(level: number): number {
  const bought = level - 1;
  return LEVEL_COST.base + LEVEL_COST.linear * bought + LEVEL_COST.square * bought * bought;
}

export function canLevelUp(character: Character, stat: Stat): boolean {
  return character.motes >= levelCost(character.level) && character.stats[stat] < STAT_CAP;
}

/** `null` if the motes are short or the stat is at its cap. */
export function levelUp(character: Character, stat: Stat): Character | null {
  if (!canLevelUp(character, stat)) return null;
  return {
    ...character,
    motes: character.motes - levelCost(character.level),
    level: character.level + 1,
    stats: { ...character.stats, [stat]: character.stats[stat] + 1 },
  };
}

/** Adds newly freed motes to the score, which stops at nine nines. */
export function addLifetime(character: Character, motes: number): Character {
  return { ...character, lifetimeMotes: Math.min(LIFETIME_CAP, character.lifetimeMotes + motes) };
}

/** A stat after soft caps: how many full-worth points it amounts to. */
export function effective(stat: number): number {
  let total = 0;
  let from = 0;
  for (const { upTo, worth } of SOFT_CAPS) {
    if (stat <= from) break;
    total += (Math.min(stat, upTo) - from) * worth;
    from = upTo;
  }
  return total;
}

export function loadoutOf(character: Character): Loadout {
  const { vigor, might, finesse, insight, fortune } = character.stats;
  const scaled = (field: keyof typeof SCALING, stat: number): number =>
    Math.max(0, SCALING[field].at10 + SCALING[field].perPoint * (effective(stat) - 10));
  const stepsPassed = (thresholds: number[]): number => thresholds.filter((t) => insight >= t).length;
  const maxHealth = Math.round(scaled('maxHealth', vigor));
  return {
    maxHealth,
    power: Math.round(scaled('power', might)),
    strike: Math.round(scaled('strike', finesse)),
    critChance: scaled('critChance', finesse),
    guideLength: scaled('guideLength', insight),
    guideBounces: stepsPassed(GUIDE_BOUNCES_AT),
    queueDepth: 1 + stepsPassed(QUEUE_DEPTH_AT),
    moteGain: scaled('moteGain', fortune),
    wildChance: scaled('wildChance', fortune),
    phialHeal: Math.round(maxHealth * PHIAL_SHARE),
  };
}
