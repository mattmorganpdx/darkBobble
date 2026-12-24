// Rites (GDD §5.4).
import type { RiteDef } from '../world/types';

const defs: RiteDef[] = [
  {
    id: 'kindle',
    name: 'Kindle',
    description: 'Puts a live ember in the cup. It was the first thing you were taught, and the last you were trusted with.',
    cost: 16,
    effect: { kind: 'load', shot: 'ember' },
    attunement: 10,
    price: 600,
  },
  {
    id: 'stillness',
    name: 'Stillness',
    description: 'For one breath the Gloam forget what they were about to do. Nobody knows what they remember instead.',
    cost: 24,
    effect: { kind: 'still', phases: 1 },
    attunement: 12,
    price: 900,
  },
  {
    id: 'unbind',
    name: 'Unbind',
    description: 'Name one humour, and let all of it go. Said once over a whole city.',
    cost: 48,
    effect: { kind: 'unbind' },
    attunement: 14,
    price: 1600,
  },
];

export const RITES: Record<string, RiteDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
