// What the Foundry of Bells gives up, and what is for sale there: the Press, and blows worth turning.
import type { AreaLoot, Item, Ware } from '../../../world/types';

/** One for the elite and one for the boss, a sure thing each. */
export const FOUNDRY_PRIZES: { elite: Item; boss: Item } = {
  elite: { kind: 'charm', id: 'nailed-belt' },
  boss: { kind: 'charm', id: 'barbed-clapper' },
};

export const FOUNDRY_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'penitents-strap' } },
    { weight: 3, item: { kind: 'charm', id: 'cinder-locket' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    founder: [{ weight: 1, item: FOUNDRY_PRIZES.elite }],
    'bell-that-eats': [{ weight: 1, item: FOUNDRY_PRIZES.boss }],
  },
};

export const FOUNDRY_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'reprieve', item: { kind: 'rite', id: 'reprieve' } },
  { id: 'listening-horn', item: { kind: 'charm', id: 'listening-horn' } },
];
