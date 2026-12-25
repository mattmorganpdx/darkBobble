// Rites (GDD §5.4).
import type { RiteEffect } from '../sim/types';
import type { RiteDef } from '../world/types';

const defs: RiteDef[] = [
  {
    id: 'kindle',
    name: 'Kindle',
    description: 'Puts a live ember in the cup. It was the first thing you were taught, and the last you were trusted with.',
    cost: 28,
    effect: { kind: 'load', shot: 'ember' },
    attunement: 10,
    price: 600,
  },
  {
    id: 'accord',
    name: 'Accord',
    description: 'A soul with no humour left in it will answer to any name. This is how you ask.',
    cost: 36,
    effect: { kind: 'load', shot: 'wild' },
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
  {
    id: 'stillness',
    name: 'Stillness',
    description: 'For one breath the Gloam forget what they were about to do. Nobody knows what they remember instead.',
    cost: 20,
    effect: { kind: 'still', phases: 1 },
    attunement: 12,
    price: 900,
  },
  {
    id: 'vespers',
    name: 'Vespers',
    description: 'The whole of the evening office, for those who have the time. While it lasts, everyone does.',
    cost: 44,
    effect: { kind: 'still', phases: 3 },
    attunement: 18,
    price: 1900,
  },
  {
    id: 'lamplight',
    name: 'Lamplight',
    description: 'Only light, and only for a while. The archivists forbade it near the books, and then there were no books.',
    cost: 14,
    effect: { kind: 'lamplight', depth: 3 },
    attunement: 10,
    price: 700,
  },
  {
    id: 'reprieve',
    name: 'Reprieve',
    description: 'The foundrymen said it with their shoulders against the roof. It still thinks they are there.',
    cost: 18,
    effect: { kind: 'reprieve', rows: 2 },
    attunement: 12,
    price: 1100,
  },
  {
    id: 'rebuke',
    name: 'Rebuke',
    description: 'One word, and not a long one. It was meant for children who talked in the choir.',
    cost: 18,
    effect: { kind: 'bolt', power: 3 },
    attunement: 10,
    price: 700,
  },
  {
    id: 'sentence',
    name: 'Sentence',
    description: 'The same word with everything after it. The First Lampwright is said to have finished it once.',
    cost: 56,
    effect: { kind: 'bolt', power: 7 },
    attunement: 20,
    price: 2200,
  },
  {
    id: 'shutter',
    name: 'Shutter',
    description: 'Closes over you like the slide of a lantern. What strikes it was only ever striking at the light.',
    cost: 34,
    effect: { kind: 'ward' },
    attunement: 10,
    price: 800,
  },
  {
    id: 'salve',
    name: 'Salve',
    description: 'Tallow, and a hand that is not there laying it on. Do not ask the catacombs whose tallow.',
    cost: 34,
    effect: { kind: 'mend', share: 0.16, turns: 4 },
    attunement: 12,
    price: 1000,
  },
  {
    id: 'absolve',
    name: 'Absolve',
    description: 'Stone was a soul that would not speak. A cursed one spoke too much. This forgives them both.',
    cost: 14,
    effect: { kind: 'absolve' },
    attunement: 10,
    price: 700,
  },  // Given by the Wick-Trimmers, and by nobody else (src/data/oaths.ts).
  {
    id: 'compline',
    name: 'Compline',
    description: 'The office said last, in the dark, with the snuffer in one hand. It leaves a little quiet over, for whoever is still up.',
    cost: 31,
    effect: { kind: 'still', phases: 2 },
    attunement: 14,
    price: 1200,
  },
];

export const RITES: Record<string, RiteDef> = Object.fromEntries(defs.map((def) => [def.id, def]));

/** What a rite does, plainly: over a thumb in a chamber, and on every screen that lists one. Keep it to a line or two at 14 px. */
export function riteLine(effect: RiteEffect): string {
  switch (effect.kind) {
    case 'load':
      return effect.shot === 'ember' ? 'Loads an ember shot. It bursts where it lands, matched or not.' : 'Loads a wild shot. It matches any humour.';
    case 'unbind':
      return 'Frees every orb of the humour you choose.';
    case 'still':
      return effect.phases === 1 ? 'The Gloam lose their next turn.' : `The Gloam lose their next ${effect.phases} turns.`;
    case 'lamplight':
      return 'Lifts all fog, and shows more of what comes next.';
    case 'reprieve':
      return effect.rows === 1 ? 'Takes back a row of the Press.' : `Takes back up to ${effect.rows} rows of the Press.`;
    case 'bolt':
      return `Strikes the one you choose for ${effect.power} orbs’ worth of harm. It can stagger.`;
    case 'ward':
      return 'Halves the next strike.';
    case 'mend':
      return `Heals ${Math.round(effect.share * 100)}% of your health over ${effect.turns} turns.`;
    case 'absolve':
      return 'Makes stone and cursed orbs ordinary again.';
  }
}
