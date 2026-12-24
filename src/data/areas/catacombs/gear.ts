// What the Tallow Catacombs give up, and what is for sale in them.
import type { AreaLoot, Ware } from '../../../world/types';

export const CATACOMBS_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'charm', id: 'tithe-bell' } },
    { weight: 3, item: { kind: 'charm', id: 'mourners-hood' } },
    { weight: 2, item: { kind: 'sling', id: 'bell-hammer' } },
    { weight: 2, item: { kind: 'sling', id: 'shroud-needle' } },
    { weight: 2, item: { kind: 'rite', id: 'unbind' } },
  ],
  slain: [
    { weight: 74, item: null },
    { weight: 16, item: { kind: 'shards', count: 1 } },
    { weight: 6, item: { kind: 'pitch', count: 1 } },
    { weight: 2, item: { kind: 'cure', count: 1 } },
    { weight: 2, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    'fat-jar': [
      { weight: 5, item: null },
      { weight: 1, item: { kind: 'pitch', count: 1 } },
    ],
    'pall-bearer': [
      { weight: 3, item: { kind: 'shards', count: 3 } },
      { weight: 1, item: { kind: 'charm', id: 'oil-soaked-rag' } },
    ],
    // What they had was held between them. It is only found once.
    'ossuary-elder': [{ weight: 1, item: { kind: 'charm', id: 'beggars-cup' } }],
    'ossuary-younger': [{ weight: 1, item: { kind: 'shards', count: 2 } }],
  },
};

export const CATACOMBS_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 8 },
  { id: 'oil-soaked-rag', item: { kind: 'charm', id: 'oil-soaked-rag' } },
  { id: 'kindle', item: { kind: 'rite', id: 'kindle' } },
  { id: 'stillness', item: { kind: 'rite', id: 'stillness' } },
];
