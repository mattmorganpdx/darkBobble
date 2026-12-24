// What the Moth Gardens give up, and what is for sale in them.
import type { AreaLoot, Ware } from '../../../world/types';

export const GARDENS_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'rite', id: 'unbind' } },
    { weight: 3, item: { kind: 'sling', id: 'shroud-needle' } },
    { weight: 2, item: { kind: 'sling', id: 'bell-hammer' } },
    { weight: 2, item: { kind: 'charm', id: 'drowned-bead' } },
    { weight: 2, item: { kind: 'charm', id: 'oil-soaked-rag' } },
  ],
  slain: [
    { weight: 72, item: null },
    { weight: 14, item: { kind: 'shards', count: 1 } },
    // More of this than elsewhere: there is more need of it.
    { weight: 8, item: { kind: 'cure', count: 1 } },
    { weight: 5, item: { kind: 'pitch', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    // There is no end to them.
    miller: [{ weight: 1, item: null }],
    windfall: [
      { weight: 3, item: { kind: 'shards', count: 1 } },
      { weight: 2, item: null },
    ],
    pleacher: [
      { weight: 3, item: { kind: 'shards', count: 3 } },
      { weight: 1, item: { kind: 'charm', id: 'tithe-bell' } },
    ],
    'mother-of-moths': [{ weight: 1, item: { kind: 'charm', id: 'beggars-cup' } }],
  },
};

export const GARDENS_STOCK: Ware[] = [
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 10 },
  { id: 'keys', item: { kind: 'keys', count: 1 }, limit: 1 },
  { id: 'stillness', item: { kind: 'rite', id: 'stillness' } },
  { id: 'mourners-hood', item: { kind: 'charm', id: 'mourners-hood' } },
];
