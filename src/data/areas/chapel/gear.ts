// What the Sunken Chapel gives up, and what is for sale in it.
import type { AreaLoot, Ware } from '../../../world/types';

export const CHAPEL_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'shroud-needle' } },
    { weight: 3, item: { kind: 'sling', id: 'bell-hammer' } },
    { weight: 3, item: { kind: 'charm', id: 'oil-soaked-rag' } },
    { weight: 3, item: { kind: 'charm', id: 'mourners-hood' } },
    { weight: 2, item: { kind: 'rite', id: 'kindle' } },
  ],
  slain: [
    { weight: 76, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    // The Chandler calls them without end.
    spill: [{ weight: 1, item: null }],
    sexton: [
      { weight: 3, item: { kind: 'shards', count: 2 } },
      { weight: 1, item: { kind: 'charm', id: 'tithe-bell' } },
    ],
    chandler: [{ weight: 1, item: { kind: 'charm', id: 'last-wick' } }],
  },
};

export const CHAPEL_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'drowned-bead', item: { kind: 'charm', id: 'drowned-bead' } },
  { id: 'stillness', item: { kind: 'rite', id: 'stillness' } },
  { id: 'unbind', item: { kind: 'rite', id: 'unbind' } },
];
