// The Gloam. Ids, names and weaknesses are used by the area data; the other numbers are placeholders until the enemy issue.

import type { EnemyDef } from '../sim/types';

const defs: EnemyDef[] = [
  {
    id: 'guttering',
    name: 'Guttering',
    health: 20,
    poise: 10,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [{ kind: 'strike', amount: 8, windup: 3 }],
    motes: 30,
  },
  {
    id: 'tallow-leech',
    name: 'Tallow Leech',
    health: 30,
    poise: 10,
    weakness: 'ember',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'grow', amount: 2, windup: 3 },
      { kind: 'strike', amount: 6, windup: 2 },
    ],
    motes: 45,
  },
  {
    id: 'pew-mourner',
    name: 'Pew Mourner',
    health: 45,
    poise: 20,
    weakness: 'gilt',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'strike', amount: 14, windup: 4 },
      { kind: 'press', amount: 1, windup: 4 },
    ],
    motes: 70,
  },
  {
    id: 'sexton',
    name: 'The Sexton',
    health: 160,
    poise: 30,
    weakness: 'moss',
    rooted: true,
    // Hangs as a triangle: one cell above two.
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
    ],
    pattern: [
      { kind: 'petrify', amount: 2, windup: 3 },
      { kind: 'strike', amount: 18, windup: 3 },
    ],
    motes: 300,
  },
  {
    id: 'chandler',
    name: 'The Chandler',
    health: 420,
    poise: 40,
    weakness: 'ember',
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
    pattern: [
      { kind: 'grow', amount: 4, windup: 3 },
      { kind: 'strike', amount: 16, windup: 3 },
    ],
    phases: [
      {
        belowHealth: 210,
        pattern: [
          { kind: 'grow', amount: 5, windup: 2 },
          { kind: 'strike', amount: 22, windup: 3 },
          { kind: 'press', amount: 1, windup: 3 },
        ],
      },
    ],
    motes: 1500,
  },
];

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
