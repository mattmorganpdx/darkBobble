// The Gloam (GDD §4). Tuned with `pnpm balance` against a new character: 100 health, 10 a freed orb, 6 a strike.

import type { EnemyDef } from '../sim/types';

const defs: EnemyDef[] = [
  // Teaches the parry: any blow in time puts it off, even a shot that only lands on it.
  {
    id: 'guttering',
    name: 'Guttering',
    health: 50,
    poise: 6,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [{ kind: 'strike', amount: 24, windup: 3 }],
    motes: 30,
  },
  // Buries itself. Left alone it grows a clot faster than it can be cleared.
  {
    id: 'tallow-leech',
    name: 'Tallow Leech',
    health: 60,
    poise: 20,
    weakness: 'ember',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'grow', amount: 2, windup: 2 },
      { kind: 'strike', amount: 16, windup: 2 },
    ],
    motes: 45,
  },
  // Walls itself in with stone, then brings the ceiling down.
  {
    id: 'pew-mourner',
    name: 'Pew Mourner',
    health: 70,
    poise: 20,
    weakness: 'gilt',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'petrify', amount: 2, windup: 2 },
      { kind: 'strike', amount: 28, windup: 3 },
      { kind: 'press', amount: 1, windup: 3 },
    ],
    motes: 70,
  },
  // Wax that fell and got up. The Chandler calls them.
  {
    id: 'spill',
    name: 'Spill',
    health: 20,
    poise: 10,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [{ kind: 'strike', amount: 5, windup: 3 }],
    motes: 5,
  },
  // A heavy blow, a quick one after it, and then the roof. The two together leave someone with little Vigor standing, just.
  {
    id: 'sexton',
    name: 'The Sexton',
    health: 260,
    poise: 30,
    weakness: 'moss',
    rooted: true,
    // Hangs as a triangle: one cell above two.
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
    ],
    pattern: [
      { kind: 'petrify', amount: 1, windup: 2 },
      { kind: 'strike', amount: 40, windup: 3 },
      { kind: 'strike', amount: 30, windup: 2 },
      { kind: 'press', amount: 1, windup: 3 },
    ],
    motes: 300,
  },
  {
    id: 'chandler',
    name: 'The Chandler',
    boss: true,
    health: 800,
    poise: 40,
    weakness: 'tide',
    rooted: true,
    // The anchor and all six cells around it.
    shape: [
      { dq: 0, dr: -1 },
      { dq: 1, dr: -1 },
      { dq: -1, dr: 0 },
      { dq: 1, dr: 0 },
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
    ],
    // The wax runs.
    onStagger: 'shed',
    pattern: [
      { kind: 'grow', amount: 3, windup: 2 },
      { kind: 'strike', amount: 25, windup: 3 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          { kind: 'summon', amount: 1, windup: 2, summons: 'spill' },
          { kind: 'grow', amount: 3, windup: 2 },
          { kind: 'strike', amount: 32, windup: 3 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'strike', amount: 40, windup: 3 },
          { kind: 'grow', amount: 3, windup: 2 },
        ],
      },
    ],
    motes: 1500,
  },
];

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
