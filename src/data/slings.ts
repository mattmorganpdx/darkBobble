// Slings (GDD §5.3).
import type { SlingDef } from '../world/types';
import { REINFORCE } from './tuning-gear';

const defs: SlingDef[] = [
  {
    id: 'censer-sling',
    name: 'Censer-sling',
    description: 'A lamp chain and a brass cup. Every Lampwright is given one, and most are buried with it.',
    shot: 'plain',
    pressWeight: 1,
    // The measure of all the others. `SCALING` has its numbers.
    power: 1,
    strike: 1,
    scaling: { power: { might: 'C' }, strike: { finesse: 'C' } },
    perks: [],
    reinforce: REINFORCE,
    price: 400,
  },
  {
    id: 'bell-hammer',
    name: 'Bell-hammer',
    description: 'Breaks the first glass it meets and sits down in the gap. The ceiling hears every blow that goes wrong.',
    shot: 'shatter',
    pressWeight: 2,
    power: 1.15,
    strike: 1.5,
    scaling: { power: { might: 'B' }, strike: { might: 'D' } },
    perks: [],
    reinforce: REINFORCE,
    price: 1400,
  },
  {
    id: 'shroud-needle',
    name: 'Shroud-needle',
    description: 'Made for closing the eyes of the dead. It slips through fog, and through anything it takes by surprise.',
    shot: 'needle',
    pressWeight: 1,
    power: 0.85,
    strike: 1.6,
    scaling: { power: { finesse: 'D' }, strike: { finesse: 'A' } },
    perks: [{ kind: 'stat', stat: 'critChance', add: 0.2 }],
    reinforce: REINFORCE,
    price: 1200,
  },
];

export const SLINGS: Record<string, SlingDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
