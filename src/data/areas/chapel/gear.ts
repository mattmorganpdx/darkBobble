// What the Sunken Chapel gives up, and what is for sale in it.
import type { AreaLoot, Ware } from '../../../world/types';

export const CHAPEL_LOOT: AreaLoot = {
  chest: [
    { weight: 3, item: { kind: 'sling', id: 'shroud-needle' } },
    { weight: 3, item: { kind: 'sling', id: 'bell-hammer' } },
    { weight: 3, item: { kind: 'charm', id: 'oil-soaked-rag' } },
    { weight: 3, item: { kind: 'charm', id: 'mourners-hood' } },
    { weight: 3, item: { kind: 'rite', id: 'rebuke' } },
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
    // Once each. After that, `DUPLICATE_SHARDS`.
    sexton: [{ weight: 1, item: { kind: 'charm', id: 'sextons-prop' } }],
    chandler: [{ weight: 1, item: { kind: 'charm', id: 'last-wick' } }],
  },
};

export const CHAPEL_STOCK: Ware[] = [
  { id: 'pitch', item: { kind: 'pitch', count: 1 } },
  { id: 'cure', item: { kind: 'cure', count: 1 } },
  { id: 'wick', item: { kind: 'wick', count: 1 } },
  { id: 'shards', item: { kind: 'shards', count: 1 }, limit: 5 },
  { id: 'censer-sling', item: { kind: 'sling', id: 'censer-sling' } },
  { id: 'votive-staff', item: { kind: 'sling', id: 'votive-staff' } },
  { id: 'tithe-bell', item: { kind: 'charm', id: 'tithe-bell' } },
  { id: 'drowned-bead', item: { kind: 'charm', id: 'drowned-bead' } },
  { id: 'beggars-cup', item: { kind: 'charm', id: 'beggars-cup' } },
  { id: 'choir-pin', item: { kind: 'charm', id: 'choir-pin' } },
  { id: 'shutter', item: { kind: 'rite', id: 'shutter' } },
  { id: 'stillness', item: { kind: 'rite', id: 'stillness' } },
  { id: 'unbind', item: { kind: 'rite', id: 'unbind' } },
];
