// What an oath asks and gives, in plain words worked out from its data. No DOM, so it can be tested in Node.
import { BOSS_PARRIES, BOSS_RITES, FAINT, GREAT_DROP, OATH_RANKS, OATHS } from '../data/oaths';
import type { Measure, OathNews, OathTask } from '../world/types';
import { nameOf, perkWords } from './gear-words';
import { count, plural } from './words';

/** One short paragraph for each order. */
const ABOUT: Record<string, string> = {
  'rope-cutters': 'When a lift stuck in the shaft, somebody went out along the beam with a knife. They were paid by the fall, and it was not for them to ask what was in the basket.',
  'quiet-counters': 'They stood at the back of the choir and counted the rests, so that nobody came in early. You could hear one breathe in just before the note. That was the whole of the work.',
  'wick-trimmers': 'A candle left alone drowns in itself. Twice in the night they went round with the scissors, and said a word over each. Nobody ever settled whether it was the word or the scissors.',
  'well-sounders': 'They let down a line, and wrote how much of it came back wet. The book runs to nine volumes. The last entry is a length of line, and no remark.',
  abstainers: 'The oil is for the lamps. They held to that through two winters, and passed one flask along the bench each evening with the cork in. When it was found, it was full.',
  gilders: 'Leaf goes on with the breath held, and what is under it does not matter. They did the altar, and the ribs of the roof, and in the last year a good many faces.',
};
export const aboutOf = (id: string): string => ABOUT[id];

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${count(n)} times`);
const chambers = (n: number): string => (n === 1 ? 'a chamber' : `${count(n)} chambers`);
const bosses = (n: number): string => (n === 1 ? 'a boss' : `${count(n)} bosses`);

const TASKS: Record<Measure, (goal: number) => string> = {
  dropped: (n) => `Drop ${count(n)} orbs`,
  mostDropped: (n) => `Drop ${n} orbs in one turn`,
  greatDrops: (n) => `Drop ${GREAT_DROP} orbs or more in a turn, ${times(n)}`,
  felled: (n) => `Drop ${count(n)} of the Gloam`,
  slain: (n) => `Slay ${count(n)} of the Gloam`,
  parries: (n) => `Parry ${times(n)}`,
  mostParries: (n) => `Parry ${times(n)} in one chamber`,
  rites: (n) => `Use a rite ${times(n)}`,
  mostRites: (n) => `Use a rite ${times(n)} in one chamber`,
  gilt: (n) => `Match or drop ${count(n)} Gilt orbs`,
  mostGilt: (n) => `Match or drop ${n} Gilt orbs in one turn`,
  caches: (n) => `Cut loose ${plural(n, 'cache')} of motes`,
  unhurt: (n) => `Win ${chambers(n)} against the Gloam unhurt`,
  dry: (n) => `Win ${chambers(n)} without a phial`,
  dryBosses: (n) => `Slay ${bosses(n)} without a phial`,
  faint: (n) => `Win ${chambers(n)} with ${Math.round(FAINT * 100)}% of your health left, or less`,
  pressed: (n) => `Win ${chambers(n)} one miss short of the Press`,
  parriedBosses: (n) => `Slay ${bosses(n)}, with ${BOSS_PARRIES} parries or more in the fight`,
  riteBosses: (n) => `Slay ${bosses(n)}, with ${BOSS_RITES} rites or more in the fight`,
  mostUnrested: (n) => `Win ${chambers(n)} of one area without a rest`,
  cycles: (n) => `Turn the Vigil ${times(n)}`,
  deepest: (n) => `Come to floor ${n} of the Deepwell`,
};

export const taskWords = ({ measure, goal }: OathTask): string => TASKS[measure](goal);

export const rankWords = (rank: number): string => (rank === 0 ? 'No rank yet' : `Rank ${rank} of ${OATH_RANKS}`);

/** What an oath does at a rank, from 1. */
export const bonusWords = (id: string, rank: number): string => OATHS[id].bonus[rank - 1].map(perkWords).join(' ');

/** What came of keeping an oath, in a few words. */
export function newsWords({ oath, tasks, rank }: OathNews): string {
  if (rank !== null) return `${OATHS[oath].name}, rank ${rank}`;
  return tasks.length === 1 ? `Done: ${taskWords(tasks[0]).replace(/^./, (c) => c.toLowerCase())}` : `${plural(tasks.length, 'task')} done`;
}

/** The same as a sentence, with what was given. */
export const newsLine = (news: OathNews): string => [newsWords(news), ...news.found.map(({ item }) => `${nameOf(item)} is yours`)].map((line) => `${line}.`).join(' ');
