// What the Drowned Archive gives up, and what is for sale there: fog, and seeing through it.
import type { AreaLoot, Item, Ware } from '../../../world/types';

/** What the Indexer and the Reader leave, a sure thing each. */
export const ARCHIVE_PRIZES: { elite: Item; boss: Item } = {
  elite: { kind: 'charm', id: 'readers-lens' },
  boss: { kind: 'charm', id: 'hollow-candle' },
};

export const ARCHIVE_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'long-ladle' } },
    { weight: 3, item: { kind: 'charm', id: 'glaziers-rule' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    indexer: [{ weight: 1, item: ARCHIVE_PRIZES.elite }],
    reader: [{ weight: 1, item: ARCHIVE_PRIZES.boss }],
  },
};

export const ARCHIVE_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'lamplight', item: { kind: 'rite', id: 'lamplight' } },
  { id: 'accord', item: { kind: 'rite', id: 'accord' } },
];
