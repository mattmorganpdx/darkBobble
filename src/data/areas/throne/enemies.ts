// The Gloam of the Lightless Throne: a household still in waiting. In the Chapel's numbers, as docs/AREAS.md asks.
import type { EnemyDef } from '../../../sim/types';

export const THRONE_ENEMIES: EnemyDef[] = [
  // Teaches holding back. A blow on its last count must be enough to stagger it, or it strikes twice.
  {
    id: 'doorward',
    name: 'Doorward',
    health: 120,
    poise: 16,
    weakness: 'tide',
    rooted: false,
    shape: [],
    traits: ['guarded'],
    pattern: [{ kind: 'strike', amount: 18, windup: 3 }],
    motes: 45,
  },
  // Teaches when not to cast. Leave your rites alone and it hardly troubles you.
  {
    id: 'courtier',
    name: 'Courtier',
    health: 105,
    poise: 14,
    weakness: 'gilt',
    rooted: false,
    shape: [],
    traits: ['courtesy'],
    pattern: [
      { kind: 'taint', amount: 1, windup: 2 },
      { kind: 'strike', amount: 15, windup: 3 },
    ],
    motes: 45,
  },
  // Teaches the angles. Every shot it lets you see is one to remember.
  {
    id: 'snuffer',
    name: 'Snuffer',
    health: 80,
    poise: 10,
    weakness: 'ember',
    rooted: false,
    shape: [],
    traits: ['snuff'],
    pattern: [
      { kind: 'shroud', amount: 2, windup: 2 },
      { kind: 'strike', amount: 15, windup: 3 },
    ],
    motes: 40,
  },
  // Teaches who to kill first. It does little, and nobody else can wait while it does it.
  {
    id: 'crier',
    name: 'Crier',
    health: 95,
    poise: 14,
    weakness: 'dusk',
    rooted: false,
    shape: [],
    traits: ['fanfare'],
    pattern: [
      // It changes nothing itself: the rest is in `src/sim/traits/fanfare.ts`.
      { kind: 'recolour', amount: 0, windup: 2 },
      { kind: 'press', amount: 1, windup: 4 },
    ],
    motes: 45,
  },
  // Two of the household's lessons at once: find what opens it, then hit it hard on one or not at all.
  {
    id: 'chamberlain',
    name: 'The Chamberlain',
    health: 225,
    poise: 18,
    weakness: 'bone',
    shield: 'moss',
    rooted: true,
    // Hangs as a tall diamond: one cell, two, one.
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: -1, dr: 2 },
    ],
    traits: ['guarded'],
    pattern: [
      { kind: 'grow', amount: 3, windup: 2 },
      { kind: 'strike', amount: 26, windup: 3 },
    ],
    motes: 220,
  },
  {
    id: 'first-lampwright',
    name: 'The First Lampwright',
    boss: true,
    health: 1240,
    poise: 34,
    weakness: 'ember',
    rooted: true,
    // Head, shoulders and knees. The gap between the knees is its cup (`src/sim/traits/rival.ts`).
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: -2, dr: 2 },
      { dq: 0, dr: 2 },
    ],
    traits: ['rival'],
    // A `grow` of nothing is a throw.
    pattern: [
      { kind: 'grow', amount: 0, windup: 2 },
      { kind: 'grow', amount: 3, windup: 2 },
      { kind: 'strike', amount: 22, windup: 3 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          { kind: 'grow', amount: 3, windup: 2 },
          { kind: 'grow', amount: 0, windup: 2 },
          { kind: 'strike', amount: 28, windup: 3 },
          { kind: 'grow', amount: 0, windup: 2 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'grow', amount: 0, windup: 2 },
          { kind: 'strike', amount: 34, windup: 3 },
          { kind: 'grow', amount: 4, windup: 2 },
        ],
      },
    ],
    motes: 1500,
  },
];
