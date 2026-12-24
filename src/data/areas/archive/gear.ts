// What the Drowned Archive gives up, and what is lent out in it.
import type { AreaLoot, Ware } from '../../../world/types';

export const ARCHIVE_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'charm', id: 'beggars-cup' } },
    { weight: 3, item: { kind: 'charm', id: 'tithe-bell' } },
    { weight: 3, item: { kind: 'charm', id: 'drowned-bead' } },
    { weight: 2, item: { kind: 'rite', id: 'unbind' } },
    { weight: 2, item: { kind: 'shards', count: 3 } },
  ],
  slain: [
    { weight: 74, item: null },
    { weight: 16, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 3, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    indexer: [
      { weight: 3, item: { kind: 'shards', count: 3 } },
      { weight: 1, item: { kind: 'charm', id: 'beggars-cup' } },
    ],
    // Made for closing eyes, and it goes through fog.
    reader: [{ weight: 1, item: { kind: 'sling', id: 'shroud-needle' } }],
  },
};

export const ARCHIVE_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 8 },
  { id: 'mourners-hood', item: { kind: 'charm', id: 'mourners-hood' } },
  { id: 'oil-soaked-rag', item: { kind: 'charm', id: 'oil-soaked-rag' } },
  { id: 'kindle', item: { kind: 'rite', id: 'kindle' } },
  { id: 'stillness', item: { kind: 'rite', id: 'stillness' } },
];
