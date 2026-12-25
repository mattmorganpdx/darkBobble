// The Gloam of the Foundry (GDD §4), in the first area's numbers: src/data/tuning-world.ts makes them what they are here.

import type { EnemyDef } from '../../../sim/types';

export const FOUNDRY_ENEMIES: EnemyDef[] = [
  // Teaches whom to kill first: it hardly hurts, but the roof comes down on its word.
  {
    id: 'slag-bearer',
    name: 'Slag-Bearer',
    health: 90,
    poise: 14,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'press', amount: 1, windup: 3 },
      { kind: 'strike', amount: 14, windup: 2 },
    ],
    motes: 45,
  },
  // Cold to crack it, then heat to soften it. Anything else is wasted on the plate, unless it is dropped.
  {
    id: 'bell-wright',
    name: 'Bell-Wright',
    health: 105,
    poise: 16,
    weakness: 'ember',
    rooted: false,
    shape: [],
    armour: 10,
    shield: 'tide',
    pattern: [
      { kind: 'strike', amount: 24, windup: 4 },
      { kind: 'petrify', amount: 2, windup: 2 },
    ],
    motes: 65,
  },
  // Harmless by itself. Everything inside its ring hits harder, and sooner than it said it would.
  {
    id: 'bellows',
    name: 'Bellows',
    health: 70,
    poise: 14,
    weakness: 'bone',
    rooted: false,
    shape: [],
    aura: { reach: 2.6, harm: 1.2 },
    traits: ['stoke'],
    pattern: [{ kind: 'shroud', amount: 2, windup: 3 }],
    motes: 55,
  },
  // Swings along the clot, and every stroke has another on its heels. Putting off the first is not enough.
  {
    id: 'clapper',
    name: 'Loose Clapper',
    health: 80,
    poise: 12,
    weakness: 'dusk',
    rooted: false,
    shape: [],
    moves: 2,
    pattern: [
      { kind: 'strike', amount: 15, windup: 3 },
      { kind: 'strike', amount: 15, windup: 1 },
    ],
    motes: 45,
  },
  // Whatever is opened on the turn it pours is filled with stone. The holes must be made on the turns between.
  {
    id: 'founder',
    name: 'The Founder',
    health: 450,
    poise: 30,
    weakness: 'bone',
    rooted: true,
    // Two cells above three.
    shape: [
      { dq: -1, dr: 0 },
      { dq: 1, dr: 0 },
      { dq: 0, dr: -1 },
      { dq: 1, dr: -1 },
    ],
    traits: ['pour'],
    pattern: [
      { kind: 'petrify', amount: 0, windup: 2 },
      { kind: 'strike', amount: 36, windup: 3 },
      { kind: 'petrify', amount: 0, windup: 2 },
      { kind: 'press', amount: 1, windup: 2 },
    ],
    motes: 280,
  },
  // Three, four, five and six cells, and the clapper under them. Nothing staggers it but the clapper (src/sim/traits/toll.ts).
  {
    id: 'bell-that-eats',
    name: 'The Bell That Eats',
    boss: true,
    health: 985,
    // Out of reach. See `toll`.
    poise: 1e6,
    weakness: 'moss',
    rooted: true,
    shape: [
      ...[-1, 1].map((dq) => ({ dq, dr: 0 })),
      ...[-2, 2].map((dq) => ({ dq, dr: 0 })),
      ...[0, 1, 2].map((dq) => ({ dq, dr: -2 })),
      ...[-1, 0, 1, 2].map((dq) => ({ dq, dr: -1 })),
      ...[-3, -2, -1, 0, 1, 2].map((dq) => ({ dq, dr: 1 })),
      { dq: -1, dr: 2 },
    ],
    traits: ['toll'],
    pattern: [
      { kind: 'grow', amount: 3, windup: 2 },
      { kind: 'strike', amount: 28, windup: 3 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          // For each orb of the row it swallows.
          { kind: 'mend', amount: 10, windup: 2 },
          { kind: 'grow', amount: 4, windup: 2 },
          { kind: 'strike', amount: 34, windup: 3 },
        ],
      },
      {
        // It tolls every other turn.
        belowHealth: 0.33,
        pattern: [
          { kind: 'grow', amount: 2, windup: 1 },
          { kind: 'strike', amount: 22, windup: 1 },
        ],
      },
    ],
    motes: 1100,
  },
];
