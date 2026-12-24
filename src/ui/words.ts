// What the screens say, worked out from the state. No DOM, so it can be tested in Node.
import { ENEMIES } from '../data/enemies';
import type { BattleState, ChamberDef, Goal, RelicKind } from '../sim/types';
import { levelUp, loadoutOf } from '../world/character';
import type { AreaNode, Character, LoadoutStat, Stat } from '../world/types';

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
};

const RELICS: Record<RelicKind, string> = { motes: 'cache of motes', chest: 'chest', key: 'key', lever: 'lever', remnant: 'remnant' };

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

export const STAT_WORDS: Record<Stat, { name: string; does: string }> = {
  vigor: { name: 'Vigor', does: 'How much you can bear' },
  might: { name: 'Might', does: 'Harm done by orbs you free' },
  finesse: { name: 'Finesse', does: 'Harm done by a direct hit' },
  insight: { name: 'Insight', does: 'How far ahead you see' },
  attunement: { name: 'Attunement', does: 'Rites. None are known yet' },
  fortune: { name: 'Fortune', does: 'What the dead leave you' },
};

/** Stats nothing reads yet. */
export const ASLEEP: readonly Stat[] = ['attunement'];

const percent = (n: number): string => `${Number((n * 100).toFixed(1))}%`;
const FIELDS: Array<[LoadoutStat, string, (n: number) => string]> = [
  ['maxHealth', 'Health', String],
  ['phialHeal', 'Phial', String],
  ['power', 'Freeing harm', String],
  ['strike', 'Strike harm', String],
  ['critChance', 'Crit', percent],
  ['guideLength', 'Guide', (n) => String(Number(n.toFixed(1)))],
  ['guideBounces', 'Bounces shown', String],
  ['queueDepth', 'Orbs foreseen', String],
  ['moteGain', 'Motes', percent],
  ['wildChance', 'Wild orbs', percent],
];

export interface Change {
  label: string;
  from: string;
  to: string;
}

/** What one more point in a stat does, in the numbers a battle uses. Empty when rounding hides it. */
export function nextPoint(character: Character, stat: Stat): Change[] {
  // Asked as if the motes were there, so the screen can show what is being saved for.
  const raised = levelUp({ ...character, motes: Number.MAX_SAFE_INTEGER }, stat);
  if (!raised) return [];
  const before = loadoutOf(character);
  const after = loadoutOf(raised);
  return FIELDS.map(([field, label, show]) => ({ label, from: show(before[field]), to: show(after[field]) })).filter((c) => c.from !== c.to);
}
