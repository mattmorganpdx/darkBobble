// The Gloam of the Drowned Archive, in the Chapel's numbers. What they share is that the clot does not stay as it was read.

import type { EnemyDef } from '../../../sim/types';

export const ARCHIVE_ENEMIES: EnemyDef[] = [
  // Teaches not to save a match beside one: what is nearest to it is what it spoils.
  {
    id: 'ink-leech',
    name: 'Ink Leech',
    health: 50,
    poise: 16,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'recolour', amount: 4, windup: 2 },
      { kind: 'strike', amount: 20, windup: 3 },
    ],
    motes: 30,
  },
  // Teaches to remember what was there. It leaves fog where it has been, and is somewhere else.
  {
    id: 'page-moth',
    name: 'Page Moth',
    health: 40,
    poise: 8,
    weakness: 'ember',
    rooted: false,
    shape: [],
    moves: 2,
    pattern: [
      { kind: 'shroud', amount: 4, windup: 2 },
      { kind: 'strike', amount: 16, windup: 3 },
    ],
    motes: 30,
  },
  // Teaches to keep the right orb for the right desk. It attends to nothing but its own humour.
  {
    id: 'drowned-clerk',
    name: 'Drowned Clerk',
    health: 60,
    poise: 20,
    weakness: 'bone',
    shield: 'bone',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'strike', amount: 28, windup: 4 },
      { kind: 'press', amount: 1, windup: 3 },
    ],
    motes: 45,
  },
  // Teaches not to count on the next orb. It can be put off, and the parry is easy.
  {
    id: 'settling',
    name: 'Settling',
    health: 60,
    poise: 10,
    weakness: 'moss',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'snatch', amount: 1, windup: 3 },
      { kind: 'strike', amount: 16, windup: 2 },
    ],
    motes: 40,
  },
  // Teaches the Reader: shut, nothing reaches it, and it opens only to strike.
  {
    id: 'shut-book',
    name: 'Shut Book',
    health: 45,
    poise: 12,
    weakness: 'gilt',
    hides: 1,
    rooted: false,
    shape: [],
    pattern: [{ kind: 'strike', amount: 25, windup: 3 }],
    motes: 35,
  },
  // Puts what you were going to throw in order, and keeps the last of it, which is Bone if there is any. Then the drawer comes out.
  {
    id: 'indexer',
    name: 'The Indexer',
    health: 400,
    poise: 30,
    weakness: 'bone',
    rooted: true,
    // A tall cabinet: one cell, two under it, one under those.
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: -1, dr: 2 },
    ],
    traits: ['refile'],
    pattern: [
      // The trait does what this one says.
      { kind: 'recolour', amount: 0, windup: 2 },
      { kind: 'strike', amount: 42, windup: 3 },
      { kind: 'grow', amount: 3, windup: 2 },
    ],
    motes: 220,
  },
  // Shut while it reads, and open for the two turns before it acts. The lowest lines are what it reads, and they are never the same after.
  {
    id: 'reader',
    name: 'The Reader Beneath',
    boss: true,
    health: 565,
    poise: 34,
    weakness: 'gilt',
    hides: 2,
    rooted: true,
    // An eye: three cells, four under them, and three.
    shape: [
      { dq: -1, dr: 0 },
      { dq: 1, dr: 0 },
      { dq: -2, dr: 1 },
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: 1, dr: 1 },
      { dq: -2, dr: 2 },
      { dq: -1, dr: 2 },
      { dq: 0, dr: 2 },
    ],
    traits: ['rewrite'],
    // What it rewrites is up to the trait: a `recolour` of 0.
    pattern: [
      { kind: 'recolour', amount: 0, windup: 3 },
      { kind: 'grow', amount: 5, windup: 2 },
      { kind: 'strike', amount: 34, windup: 3 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          { kind: 'recolour', amount: 0, windup: 3 },
          { kind: 'strike', amount: 40, windup: 3 },
          { kind: 'summon', amount: 1, windup: 3, summons: 'page-moth' },
          { kind: 'grow', amount: 5, windup: 2 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'strike', amount: 46, windup: 4 },
          { kind: 'grow', amount: 6, windup: 2 },
          { kind: 'recolour', amount: 0, windup: 3 },
        ],
      },
    ],
    motes: 1200,
  },
];
