// What gear and goods are called and do, in plain words worked out from their data. No DOM, so it can be tested in Node.
import { CHARMS } from '../data/charms';
import { ENEMIES } from '../data/enemies';
import { INFUSIONS } from '../data/far';
import { GOODS_WORDS } from '../data/goods';
import { ORIGINS } from '../data/origins';
import { riteLine, RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { RITE_RULES } from '../sim/rites';
import type { Humour, PerkGift, PerkTrigger, ShotKind } from '../sim/types';
import { canSell } from '../world/gear';
import { loadoutOf } from '../world/character';
import { GOODS, STATS, type Character, type Found, type GearPerk, type Item, type LoadoutStat, type OriginId, type OwnedSling } from '../world/types';
import { count, plural, STAT_WORDS } from './words';

export const HUMOUR_NAMES: Record<Humour, string> = { ember: 'Ember', tide: 'Tide', moss: 'Moss', gilt: 'Gilt', dusk: 'Dusk', bone: 'Bone' };

export const SHOT_WORDS: Record<ShotKind, string> = {
  plain: 'Flies true, and rests beside what it touches.',
  shatter: 'Breaks the first orb it touches, and rests in its place.',
  needle: 'Goes through a fogged orb, or through an enemy when it crits. With no room behind, the crit bites deeper.',
  twin: 'Throws this orb and the next together, a little apart.',
  lob: 'Goes over the first row it meets, and rests behind it.',
};

const percent = (n: number): string => `${Number((n * 100).toFixed(1))}%`;
/** A factor as a difference: 1.25 is `25% more`. */
const byFactor = (factor: number): string => `${percent(Math.abs(factor - 1))} ${factor >= 1 ? 'more' : 'less'}`;
const rows = (n: number): string => (n === 1 ? 'a row' : `${n} rows`);

const TUNED: Record<LoadoutStat, { name: string; /** For just one. */ one?: string; percent?: true }> = {
  maxHealth: { name: 'health' },
  power: { name: 'freeing harm' },
  strike: { name: 'strike harm' },
  critChance: { name: 'chance to crit', percent: true },
  guideLength: { name: 'guide length' },
  guideBounces: { name: 'bounces shown', one: 'bounce shown' },
  queueDepth: { name: 'orbs foreseen', one: 'orb foreseen' },
  moteGain: { name: 'motes', percent: true },
  wildChance: { name: 'chance of a wild orb', percent: true },
  phialHeal: { name: 'health from a phial' },
  chargeRate: { name: 'charge from each orb' },
};

function tuning({ stat, times, add }: Extract<GearPerk, { kind: 'stat' }>): string {
  const { name, one = name, percent: asPercent } = TUNED[stat];
  const sign = (n: number): string => (n < 0 ? '−' : '+');
  const parts = [
    ...(times === undefined ? [] : [`${sign(times - 1)}${percent(Math.abs(times - 1))} ${name}`]),
    ...(add === undefined ? [] : [`${sign(add)}${asPercent ? percent(Math.abs(add)) : Math.abs(add)} ${Math.abs(add) === 1 ? one : name}`]),
  ];
  return `${parts.join(', ')}.`;
}

function whenOf(when: PerkTrigger): string {
  switch (when.on) {
    case 'start':
      return 'As a chamber begins';
    case 'parry':
      return 'On a parry';
    case 'slay':
      return 'When a Gloam dies';
    case 'crit':
      return 'On a crit';
    case 'pop':
      return `When ${when.least} orbs or more pop in a turn`;
    case 'drop':
      return `When ${when.least} orbs or more fall in a turn`;
    case 'wound':
      return 'When you are struck and live';
    case 'phial':
      return 'When you drink a phial';
  }
}

function giftOf(gift: PerkGift, on: PerkTrigger['on']): string {
  switch (gift.give) {
    case 'motes':
      return `gain ${plural(gift.amount, 'mote')}`;
    case 'heal':
      return `recover ${gift.amount} health`;
    case 'mend':
      return `recover ${percent(gift.share)} of your health`;
    case 'charge':
      return `gain ${gift.amount} charge`;
    case 'ward':
      return 'the next strike does half its harm';
    case 'shot':
      return `the next orb is ${gift.shot === 'ember' ? 'a live ember' : 'wild'}`;
    case 'pushback':
      return `the Press gives back ${rows(gift.rows)}`;
    case 'cleanse':
      return `lose ${gift.amount} curse`;
    case 'hurt':
      // The sim hurts the one that set it off, or all of them when none did.
      return `${on === 'parry' || on === 'crit' || on === 'wound' ? 'it takes' : 'the Gloam take'} ${percent(gift.power)} of your freeing harm`;
  }
}

/** One perk of a charm or a sling, as a sentence. */
export function perkWords(perk: GearPerk): string {
  switch (perk.kind) {
    case 'stat':
      return tuning(perk);
    case 'luck':
      return `Finding nothing is ${percent(1 - 1 / perk.times)} rarer.`;
    case 'trigger':
      return `${whenOf(perk.when)}, ${giftOf(perk.gift, perk.when.on)}.`;
    case 'lastLight':
      return 'Once a chamber, a strike that would kill leaves you at 1 health.';
    case 'humourPower':
      return `${HUMOUR_NAMES[perk.humour]} orbs do ${byFactor(perk.factor)} harm.`;
    case 'bankStrike':
      return `A shot off the wall strikes for ${byFactor(perk.factor)}.`;
    case 'desperate':
      return `At ${percent(perk.below)} health or below, you do ${byFactor(perk.factor)} harm.`;
    case 'hollowPower':
      return `While hollowed, you do ${byFactor(perk.factor)} harm.`;
    case 'dropMotes':
      return `Orbs that fall leave ${byFactor(perk.factor)} motes.`;
    case 'wholeMotes':
      return `At full health, orbs and Gloam leave ${byFactor(perk.factor)} motes.`;
    case 'missLimit':
      return `The Press waits for ${plural(Math.abs(perk.by), perk.by < 0 ? 'miss fewer' : 'more miss', perk.by < 0 ? 'misses fewer' : 'more misses')}.`;
    case 'pushbackAt':
      return `Freeing ${perk.freed} orbs in a turn takes back a row of the Press.`;
    case 'curseResist':
      return `You take ${byFactor(perk.factor)} curse.`;
    case 'easyParry':
      return `A parry needs ${byFactor(perk.factor)} harm.`;
    case 'riposte':
      return `A parry does ${byFactor(perk.factor)} harm.`;
  }
}

/** `16 charge · Free` */
export function riteCost(id: string): string {
  const { cost, effect } = RITES[id];
  return `${cost} charge · ${RITE_RULES[effect.kind].takesTurn ? 'Takes the turn' : 'Does not take the turn'}`;
}

/** The Attunement a rite asks for, if the character is short of it. */
export function beyond({ stats }: Character, item: Item): string | null {
  const needed = item.kind === 'rite' ? RITES[item.id].attunement : 0;
  return stats.attunement < needed ? `Needs Attunement ${needed}.` : null;
}

export const isGoods = (item: Item): item is Extract<Item, { count: number }> => 'count' in item;
/** The same for the same thing, however many. */
export const keyOf = (item: Item): string => (isGoods(item) ? item.kind : item.id);

export function nameOf(item: Item): string {
  switch (item.kind) {
    case 'sling':
      return SLINGS[item.id].name;
    case 'rite':
      return RITES[item.id].name;
    case 'charm':
      return CHARMS[item.id].name;
    default:
      return item.count === 1 ? GOODS_WORDS[item.kind].one : `${count(item.count)} ${GOODS_WORDS[item.kind].many.toLowerCase()}`;
  }
}

/** In the game's voice. */
export function describe(item: Item): string {
  switch (item.kind) {
    case 'sling':
      return SLINGS[item.id].description;
    case 'rite':
      return RITES[item.id].description;
    case 'charm':
      return CHARMS[item.id].description;
    default:
      return GOODS_WORDS[item.kind].description;
  }
}

/** What it does, a sentence for each thing. */
export function effectsOf(item: Item): string[] {
  switch (item.kind) {
    case 'sling': {
      const { shot, pressWeight, perks } = SLINGS[item.id];
      return [SHOT_WORDS[shot], ...(pressWeight === 1 ? [] : [`A miss counts as ${pressWeight}.`]), ...perks.map(perkWords)];
    }
    case 'rite':
      return [riteLine(RITES[item.id].effect)];
    case 'charm':
      return CHARMS[item.id].perks.map(perkWords);
    default:
      return [GOODS_WORDS[item.kind].does];
  }
}

export const slingName = ({ id, plus, infused }: OwnedSling): string => `${SLINGS[id].name}${plus > 0 ? ` +${plus}` : ''}${infused ? `, ${INFUSIONS[infused].name.toLowerCase()}` : ''}`;
/** What has been worked into it does, or nothing. */
export const infusionWords = (infused: string | undefined): string => (infused ? INFUSIONS[infused].perks.map(perkWords).join(' ') : '');

/** As `nameOf`, with how far a sling that is owned has been reinforced. */
export function ownName({ sling, slings }: Character, item: Item): string {
  const owned = item.kind === 'sling' && [sling, ...slings].find((s) => s.id === item.id);
  return owned ? slingName(owned) : nameOf(item);
}

/** The character with a sling in hand, for working out its numbers. */
export const wielding = (character: Character, sling: OwnedSling): Character => ({ ...character, sling });

/** What a sling does in these hands, and the stats that add to it with their grades. */
export function slingFigures(character: Character, sling: OwnedSling): Array<{ label: string; value: string; grows: string }> {
  const { power, strike, critChance } = loadoutOf(wielding(character, sling));
  const grows = (kind: 'power' | 'strike'): string => {
    const grades = SLINGS[sling.id].scaling[kind];
    const [first] = Object.values(grades);
    // Six in a row would run off the card.
    if (STATS.every((stat) => grades[stat] === first)) return `Every stat ${first}`;
    return STATS.flatMap((stat) => (grades[stat] ? [`${STAT_WORDS[stat].name} ${grades[stat]}`] : [])).join(', ');
  };
  return [
    { label: 'Freeing harm', value: String(power), grows: grows('power') },
    { label: 'Strike harm', value: String(strike), grows: grows('strike') },
    { label: 'Crit', value: percent(critChance), grows: '' },
  ];
}

/** What a merchant would take, one of each. */
export function sellable(character: Character): Item[] {
  const all: Item[] = [
    ...character.slings.map(({ id, plus }): Item => ({ kind: 'sling', id, plus })),
    ...character.charms.map((id): Item => ({ kind: 'charm', id })),
    ...GOODS.map((kind): Item => ({ kind, count: 1 })),
  ];
  return all.filter((item) => canSell(character, item));
}

/** What an origin starts with, as things to list. The phials are apart. */
export function kitOf(origin: OriginId): Item[] {
  const { sling, rites = [], charms = [], goods = {} } = ORIGINS[origin].kit;
  return [
    { kind: 'sling', id: sling },
    ...rites.map((id): Item => ({ kind: 'rite', id })),
    ...charms.map((id): Item => ({ kind: 'charm', id })),
    ...GOODS.flatMap((kind): Item[] => (goods[kind] ? [{ kind, count: goods[kind] }] : [])),
  ];
}

const sourceOf = ({ source, enemy }: Found): string => {
  if (source === 'chest') return 'In the chest';
  if (source === 'key') return 'Cut loose';
  if (source === 'gift') return 'Given to you';
  if (source === 'oath') return 'Given by the order';
  const name = enemy ? ENEMIES[enemy]?.name : undefined;
  if (!name) return 'Left by the Gloam';
  return `Left by ${name.startsWith('The ') ? `the ${name.slice(4)}` : `a ${name}`}`;
};

export interface FoundLine {
  item: Item;
  name: string;
  from: string;
  /** What was given for gear already owned. */
  instead?: string;
}

/** What was found, for telling. The same goods from the same kind of place are one line. */
export function foundLines(found: Found[]): FoundLine[] {
  const lines: FoundLine[] = [];
  for (const it of found) {
    const from = sourceOf(it);
    const same = lines.find((line) => line.from === from && line.item.kind === it.item.kind && isGoods(line.item));
    if (same && isGoods(same.item) && isGoods(it.item)) {
      same.item = { ...same.item, count: same.item.count + it.item.count };
      same.name = nameOf(same.item);
    } else lines.push({ item: it.item, name: nameOf(it.item), from, ...(it.instead && { instead: nameOf(it.instead) }) });
  }
  return lines;
}
