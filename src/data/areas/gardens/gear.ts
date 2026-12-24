// What the Moth Gardens give up, and what is for sale there: curse, and what to do about it.
import type { AreaLoot, Item, Ware } from '../../../world/types';

/** What the Pleacher and the Mother of Moths leave, for certain. */
export const GARDENS_PRIZES: { elite: Item; boss: Item } = {
  elite: { kind: 'charm', id: 'moth-eaten-veil' },
  boss: { kind: 'rite', id: 'vespers' },
};

export const GARDENS_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'twin-thurible' } },
    { weight: 3, item: { kind: 'charm', id: 'seamstress-thimble' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    // There is no end to them.
    miller: [{ weight: 1, item: null }],
    pleacher: [{ weight: 1, item: GARDENS_PRIZES.elite }],
    'mother-of-moths': [{ weight: 1, item: GARDENS_PRIZES.boss }],
  },
};

export const GARDENS_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  // For the Bulb Store, if the way by the well was not taken.
  { id: 'keys', item: { kind: 'keys', count: 1 }, limit: 1 },
  { id: 'rue-sprig', item: { kind: 'charm', id: 'rue-sprig' } },
];
