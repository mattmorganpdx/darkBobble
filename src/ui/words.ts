// What the screens say, worked out from the state. No DOM, so it can be tested in Node.
import { ENEMIES } from '../data/enemies';
import { RITE_SLOTS_AT } from '../data/tuning-gear';
import type { BattleState, ChamberDef, Goal, Loadout, RelicKind } from '../sim/types';
import { levelUp, loadoutOf, riteSlots } from '../world/character';
import type { AreaNode, Character, Gain, LoadoutStat, Stat } from '../world/types';

export const count = (n: number): string => Math.round(n).toLocaleString('en-US');
export const plural = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`;

/** The lifetime score as its nine-digit counter. */
export const counter = (motes: number): string => {
  const digits = String(motes).padStart(9, '0');
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
};

export const KINDS: Record<AreaNode['kind'], string> = {
  lantern: 'Lantern',
  chamber: 'Chamber',
  elite: 'Elite',
  treasure: 'Treasure',
  boss: 'Sealed door',
  merchant: 'Merchant',
  smith: 'Smith',
  oaths: 'Oaths',
  wanderer: 'Wanderer',
  well: 'Well-head',
};

const RELICS: Record<RelicKind, string> = { motes: 'cache of motes', chest: 'chest', key: 'key', lever: 'lever', phial: 'phial', remnant: 'remnant' };

/** What to say of something had for good. */
export const GAINS: Record<Gain, { name: string; does: string }> = {
  phial: { name: 'One phial more', does: 'Stoppered, and still full. It is yours from now on.' },
  slot: { name: 'Room for one charm more', does: 'It is yours from now on. Wear another at any Lantern.' },
};

/** The same, to be read out after something else. */
export const gainLine = (gains: Gain[]): string => gains.map((gain) => ` ${GAINS[gain].name}.`).join('');

export function goalOf(goal: Goal, boss?: string): string {
  switch (goal.kind) {
    case 'clear':
      return 'Free them all';
    case 'slay':
      return 'Slay the Gloam';
    case 'reach':
      return `Cut loose the ${RELICS[goal.relic]}`;
    case 'boss':
      return `Slay ${(boss && ENEMIES[boss]?.name.replace(/^The /, 'the ')) || 'what waits here'}`;
  }
}

/** Relics taken so far: those the chamber began with, less those still hanging. The remnant is told apart elsewhere. */
export function relicsTaken(chamber: ChamberDef, battle: BattleState): Partial<Record<RelicKind, number>> {
  const taken: Partial<Record<RelicKind, number>> = {};
  const tally = (rows: ChamberDef['rows'], by: number): void => {
    for (const cell of rows.flat()) if (cell?.kind === 'relic' && cell.relic !== 'remnant') taken[cell.relic] = (taken[cell.relic] ?? 0) + by;
  };
  tally(chamber.rows, 1);
  tally(battle.rows, -1);
  return Object.fromEntries(Object.entries(taken).filter(([, n]) => n > 0));
}

/** A place in the middle of a sentence: `the Deepwell`. */
export const midway = (name: string): string => name.replace(/^The /, 'the ');

export const STAT_WORDS: Record<Stat, { name: string; does: string }> = {
  vigor: { name: 'Vigor', does: 'How much you can bear' },
  might: { name: 'Might', does: 'Harm done by orbs you free' },
  finesse: { name: 'Finesse', does: 'Harm done by a direct hit' },
  insight: { name: 'Insight', does: 'How far ahead you see' },
  attunement: { name: 'Attunement', does: 'Rites, and how fast they fill' },
  fortune: { name: 'Fortune', does: 'What the dead leave you' },
};

const percent = (n: number): string => `${Number((n * 100).toFixed(1))}%`;
const upTo = (places: number) => (n: number): string => String(Number(n.toFixed(places)));
/** More is better in every one of these. */
const FIELDS: Array<[LoadoutStat, string, (n: number) => string]> = [
  ['maxHealth', 'Health', String],
  ['phialHeal', 'Phial', String],
  ['power', 'Freeing harm', String],
  ['strike', 'Strike harm', String],
  ['critChance', 'Crit', percent],
  ['guideLength', 'Guide', upTo(1)],
  ['guideBounces', 'Bounces shown', String],
  ['queueDepth', 'Orbs foreseen', String],
  ['chargeRate', 'Charge per orb', upTo(2)],
  ['moteGain', 'Motes', percent],
  ['wildChance', 'Wild orbs', percent],
];

/** Every number of a loadout, for reading. */
export const figuresOf = (loadout: Loadout): Array<{ label: string; value: string }> => FIELDS.map(([field, label, show]) => ({ label, value: show(loadout[field]) }));

export interface Change {
  label: string;
  from: string;
  to: string;
  /** Set when the change is for the worse. */
  worse?: true;
}

/** The numbers that differ between two loadouts, as they are shown: one that rounds to the same is left out. */
export function compare(before: Loadout, after: Loadout): Change[] {
  const changes = FIELDS.map(([field, label, show]): Change => ({ label, from: show(before[field]), to: show(after[field]), ...(after[field] < before[field] && { worse: true as const }) }));
  const [was, is] = [before.sling.pressWeight, after.sling.pressWeight];
  changes.push({ label: 'A miss counts', from: String(was), to: String(is), ...(is > was && { worse: true as const }) });
  return changes.filter((c) => c.from !== c.to);
}

/** What the next level does whatever it is spent on (`LEVEL_GROWTH`). Nothing, for the first of them. */
export const nextLevel = (character: Character): Change[] => compare(loadoutOf(character), loadoutOf({ ...character, level: character.level + 1 }));

/** What one more point in a stat does, in the numbers a battle uses, but for what `nextLevel` does without it. Empty when rounding hides it. */
export function nextPoint(character: Character, stat: Stat): Change[] {
  // Asked as if the motes were there, so the screen can show what is being saved for.
  const raised = levelUp({ ...character, motes: Number.MAX_SAFE_INTEGER }, stat);
  if (!raised) return [];
  const [slots, more] = [riteSlots(character), riteSlots(raised)];
  const anyway = nextLevel(character);
  const own = compare(loadoutOf(character), loadoutOf(raised)).filter(({ label, to }) => !anyway.some((c) => c.label === label && c.to === to));
  return [...(more > slots ? [{ label: 'Rite slots', from: String(slots), to: String(more) }] : []), ...own];
}

/** Attunement needed for the next rite slot, or `null` if there are no more. */
export const nextRiteSlot = (character: Character): number | null => RITE_SLOTS_AT[riteSlots(character)] ?? null;
