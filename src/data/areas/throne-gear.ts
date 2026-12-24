// What the Lightless Throne gives up, and what is for sale there: what was kept back until the end. It waits here for the area (docs/AREAS.md §1).
import type { AreaLoot, Item, Ware } from '../../world/types';

/** One for the elite and one for the boss, to be a sure thing each under `THRONE_LOOT.named` once they have ids. */
export const THRONE_PRIZES: { elite: Item; boss: Item } = {
  elite: { kind: 'charm', id: 'cracked-mask' },
  boss: { kind: 'rite', id: 'sentence' },
};

export const THRONE_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'nobodys-sling' } },
    { weight: 3, item: { kind: 'charm', id: 'unbroken-seal' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
};

export const THRONE_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
];
