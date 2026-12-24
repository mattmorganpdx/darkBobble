// What the Tallow Catacombs give up, and what is for sale there: stone, chains and the pockets of the dead.
import type { AreaLoot, Item, Ware } from '../../../world/types';

/** One for the elite and one for the boss, a sure thing each. */
export const CATACOMBS_PRIZES: { elite: Item; boss: Item } = {
  elite: { kind: 'charm', id: 'knotted-cord' },
  boss: { kind: 'charm', id: 'ossuary-tooth' },
};

export const CATACOMBS_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'paupers-cradle' } },
    { weight: 3, item: { kind: 'rite', id: 'absolve' } },
    { weight: 3, item: { kind: 'charm', id: 'gleaners-apron' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    'pall-bearer': [{ weight: 1, item: CATACOMBS_PRIZES.elite }],
    // They had it between them, so it is only found on one.
    'ossuary-elder': [{ weight: 1, item: CATACOMBS_PRIZES.boss }],
    'ossuary-younger': [{ weight: 1, item: { kind: 'shards', count: 2 } }],
  },
};

export const CATACOMBS_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'salve', item: { kind: 'rite', id: 'salve' } },
  { id: 'plumb-weight', item: { kind: 'charm', id: 'plumb-weight' } },
];
