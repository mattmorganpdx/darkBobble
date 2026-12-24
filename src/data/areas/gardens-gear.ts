// What the Moth Gardens give up, and what is for sale there: curse, and what to do about it. It waits here for the area (docs/AREAS.md §1).
import type { AreaLoot, Item, Ware } from '../../world/types';

/** One for the elite and one for the boss, to be a sure thing each under `GARDENS_LOOT.named` once they have ids. */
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
};

export const GARDENS_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'rue-sprig', item: { kind: 'charm', id: 'rue-sprig' } },
];
