// Rites (GDD §5.4).
import type { RiteEffect } from '../sim/types';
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

/** What a rite does, plainly: over a thumb in a chamber, and on every screen that lists one. Keep it to a line or two at 14 px. */
export function riteLine(effect: RiteEffect): string {
  switch (effect.kind) {
    case 'load':
      return effect.shot === 'ember' ? 'Loads an ember shot. Matched with Ember, it bursts.' : 'Loads a wild shot. It matches any humour.';
    case 'unbind':
      return 'Frees every orb of the humour you choose.';
    case 'still':
      return effect.phases === 1 ? 'The Gloam lose their next turn.' : `The Gloam lose their next ${effect.phases} turns.`;
    case 'lamplight':
      return 'Lifts all fog, and shows more of what comes next.';
    case 'reprieve':
      return effect.rows === 1 ? 'Takes back a row of the Press.' : `Takes back up to ${effect.rows} rows of the Press.`;
    case 'bolt':
      return 'Strikes the one you choose. It can stagger.';
    case 'ward':
      return 'Halves the next strike.';
    case 'mend':
      return `Heals ${Math.round(effect.share * 100)}% of your health over ${effect.turns} turns.`;
    case 'absolve':
      return 'Makes stone and cursed orbs ordinary again.';
  }
}
