import { CHARMS } from '../data/charms';
import { INFUSIONS } from '../data/far';
import { OATHS } from '../data/oaths';
import { ORIGINS } from '../data/origins';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import {
  GUIDE_BOUNCES_AT,
  LEVEL_COST,
  LEVEL_GROWTH,
  LIFETIME_CAP,
  PHIAL_SHARE,
  QUEUE_DEPTH_AT,
  SCALING,
  SOFT_CAPS,
  STAT_CAP,
} from '../data/tuning-character';
import { CHARGE_RATE, CHARM_SLOTS, GRADE_WORTH, LUCK, PLUS_WORTH, RITE_SLOTS_AT } from '../data/tuning-gear';
import type { Loadout } from '../sim/types';
import { STATS, type Character, type GearPerk, type LoadoutStat, type OriginId, type Stat } from './types';

export function newCharacter(origin: OriginId): Character {
  const { stats, phials, kit } = ORIGINS[origin];
  const { sling, rites = [], charms = [], goods } = kit;
  return {
    origin,
    stats: { ...stats },
    level: 1,
    motes: 0,
    lifetimeMotes: 0,
    phialsMax: phials,
    sling: { id: sling, plus: 0 },
    slings: [],
    rites: [...rites],
    equippedRites: [...rites],
    charms: [...charms],
    equippedCharms: [...charms],
    charmSlots: CHARM_SLOTS,
    once: [],
    inventory: { shards: 0, keys: 0, lees: 0, pitch: 0, cure: 0, wick: 0, ...goods },
    oath: null,
    oaths: {},
  };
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

/** What the levels themselves have made of health and harm (`LEVEL_GROWTH`). */
export const growth = ({ level }: Pick<Character, 'level'>): number => 1 + LEVEL_GROWTH.each * Math.max(0, level - LEVEL_GROWTH.after);

/** How many rites can be equipped. */
export const riteSlots = ({ stats }: Character): number => RITE_SLOTS_AT.filter((needed) => stats.attunement >= needed).length;

/** What the oath sworn does at the rank it has come to. Nothing before the first. */
function oathWorn({ oath, oaths }: Character): Array<{ id: string; perks: GearPerk[] }> {
  const rank = oath === null ? 0 : oaths[oath].rank;
  return oath === null || rank === 0 ? [] : [{ id: oath, perks: OATHS[oath].bonus[rank - 1] }];
}

const inSling = ({ id, infused }: Character['sling']): { id: string; perks: GearPerk[] } => ({ id, perks: [...SLINGS[id].perks, ...(infused ? INFUSIONS[infused].perks : [])] });

const worn = (character: Character): Array<{ id: string; perks: GearPerk[] }> => [inSling(character.sling), ...character.equippedCharms.map((charm) => CHARMS[charm]), ...oathWorn(character)];

/** How much rarer Fortune and what is worn make finding nothing. */
export function luckOf(character: Character): number {
  const perks = worn(character).flatMap((gear) => gear.perks);
  return perks.reduce((luck, p) => (p.kind === 'luck' ? luck * p.times : luck), Math.max(LUCK.least, LUCK.at10 + LUCK.perPoint * (effective(character.stats.fortune) - 10)));
}

/** One kind of a sling's harm: its own, what the stats and the levels add, and what the smith has. */
function harmOf({ stats, level, sling }: Character, kind: 'power' | 'strike'): number {
  const def = SLINGS[sling.id];
  const { at10, perPoint } = SCALING[kind];
  let harm = at10 * def[kind];
  for (const stat of STATS) {
    const grade = def.scaling[kind][stat];
    if (grade) harm += perPoint * GRADE_WORTH[grade] * (effective(stats[stat]) - 10);
  }
  return Math.max(0, harm) * growth({ level }) * (1 + PLUS_WORTH * sling.plus);
}

/** Everything the character is and carries, as a battle sees it. */
export function loadoutOf(character: Character): Loadout {
  const { vigor, finesse, insight, attunement, fortune } = character.stats;
  const { id, shot, pressWeight } = SLINGS[character.sling.id];
  const gear = worn(character);

  /** A number once the gear has had its say. */
  const tuned = (stat: LoadoutStat, value: number): number => {
    const changes = gear.flatMap((g) => g.perks).filter((p) => p.kind === 'stat' && p.stat === stat) as Array<Extract<GearPerk, { kind: 'stat' }>>;
    const times = changes.reduce((all, { times = 1 }) => all * times, value);
    return Math.max(0, changes.reduce((sum, { add = 0 }) => sum + add, times));
  };
  const scaled = (field: keyof typeof SCALING, stat: number, times = 1): number => tuned(field, times * Math.max(0, SCALING[field].at10 + SCALING[field].perPoint * (effective(stat) - 10)));
  const stepsPassed = (thresholds: number[]): number => thresholds.filter((t) => insight >= t).length;
  const maxHealth = Math.max(1, Math.round(scaled('maxHealth', vigor, growth(character))));
  return {
    maxHealth,
    power: Math.round(tuned('power', harmOf(character, 'power'))),
    strike: Math.round(tuned('strike', harmOf(character, 'strike'))),
    critChance: Math.min(1, scaled('critChance', finesse)),
    guideLength: scaled('guideLength', insight),
    guideBounces: tuned('guideBounces', stepsPassed(GUIDE_BOUNCES_AT)),
    queueDepth: Math.max(1, tuned('queueDepth', 1 + stepsPassed(QUEUE_DEPTH_AT))),
    moteGain: scaled('moteGain', fortune),
    wildChance: Math.min(1, scaled('wildChance', fortune)),
    phialHeal: Math.round(tuned('phialHeal', maxHealth * PHIAL_SHARE)),
    sling: { id, shot, pressWeight },
    rites: character.equippedRites.map((rite) => ({ id: rite, cost: RITES[rite].cost, effect: RITES[rite].effect })),
    chargeRate: tuned('chargeRate', Math.max(0, CHARGE_RATE.at10 + CHARGE_RATE.perPoint * (effective(attunement) - 10))),
    perks: gear.flatMap(({ id: from, perks }) => perks.flatMap((p) => (p.kind === 'stat' || p.kind === 'luck' ? [] : [{ ...p, from }]))),
  };
}
