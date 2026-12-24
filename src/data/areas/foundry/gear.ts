// What the Foundry gives up, and what is for sale in it. Prices are in this depth's motes.
import type { AreaLoot, Ware } from '../../../world/types';

export const FOUNDRY_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'charm', id: 'beggars-cup' } },
    { weight: 3, item: { kind: 'charm', id: 'tithe-bell' } },
    { weight: 2, item: { kind: 'rite', id: 'kindle' } },
    { weight: 2, item: { kind: 'shards', count: 3 } },
  ],
  slain: [
    { weight: 70, item: null },
    { weight: 18, item: { kind: 'shards', count: 1 } },
    { weight: 7, item: { kind: 'pitch', count: 1 } },
    { weight: 4, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    founder: [
      { weight: 3, item: { kind: 'shards', count: 3 } },
      { weight: 1, item: { kind: 'charm', id: 'mourners-hood' } },
    ],
    'bell-that-eats': [{ weight: 1, item: { kind: 'sling', id: 'bell-hammer' } }],
  },
};

export const FOUNDRY_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 }, price: 700 },
  { id: 'cure', item: { kind: 'cure', count: 1 }, price: 800 },
  { id: 'wick', item: { kind: 'wick', count: 1 }, price: 900 },
  { id: 'shards', item: { kind: 'shards', count: 1 }, price: 1800, limit: 9 },
  { id: 'drowned-bead', item: { kind: 'charm', id: 'drowned-bead' }, price: 5200 },
  { id: 'kindle', item: { kind: 'rite', id: 'kindle' }, price: 4800 },
  { id: 'unbind', item: { kind: 'rite', id: 'unbind' }, price: 9000 },
];
