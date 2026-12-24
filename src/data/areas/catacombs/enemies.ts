// The Gloam of the Catacombs. In the Chapel's numbers, as docs/AREAS.md says: depth 2 multiplies them.
import type { EnemyDef } from '../../../sim/types';

/** What the two of them have in common: a head and a foot two cells wide, and a waist of one. */
const TWIN: Omit<EnemyDef, 'id' | 'pattern' | 'phases'> = {
  name: 'The Ossuary Twins',
  boss: true,
  health: 425,
  poise: 26,
  rooted: true,
  shape: [
    { dq: 0, dr: -1 },
    { dq: 1, dr: -1 },
    { dq: -1, dr: 1 },
    { dq: 0, dr: 1 },
  ],
  traits: ['twinned'],
  motes: 600,
};

export const CATACOMBS_ENEMIES: EnemyDef[] = [
  // Teaches waiting: nothing reaches it until the turn before it strikes, and then anything does. Or bring down its shelf.
  {
    id: 'shelfmate',
    name: 'Shelfmate',
    health: 45,
    poise: 8,
    weakness: 'moss',
    rooted: false,
    shape: [],
    hides: 1,
    pattern: [{ kind: 'strike', amount: 17, windup: 3 }],
    motes: 35,
  },
  // Teaches the weakness and the drop: three orbs of anything but Ember hardly mark it.
  {
    id: 'leadlined',
    name: 'Leadlined',
    health: 70,
    poise: 14,
    weakness: 'ember',
    rooted: false,
    shape: [],
    armour: 12,
    pattern: [
      { kind: 'strike', amount: 18, windup: 3 },
      { kind: 'strike', amount: 18, windup: 3 },
      { kind: 'press', amount: 1, windup: 4 },
    ],
    motes: 60,
  },
  // Teaches haste: each course it lays is one less way in, and one more thing to bring down with it.
  {
    id: 'waller',
    name: 'The Waller',
    health: 60,
    poise: 16,
    weakness: 'tide',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'petrify', amount: 2, windup: 2 },
      { kind: 'strike', amount: 12, windup: 3 },
    ],
    motes: 50,
  },
  // Teaches whom to go for first: it does no harm itself, and undoes what is done to the rest.
  {
    id: 'winder',
    name: 'Sheet Winder',
    health: 50,
    poise: 12,
    weakness: 'dusk',
    rooted: false,
    shape: [],
    aura: { reach: 2.6, armour: 6 },
    pattern: [{ kind: 'mend', amount: 20, windup: 3 }],
    motes: 60,
  },
  // Teaches that a Gloam can be of use: broken where it hangs, it takes its neighbours, chains and lead and all.
  {
    id: 'fat-jar',
    name: 'Jar of Fat',
    health: 24,
    poise: 12,
    weakness: 'gilt',
    rooted: false,
    shape: [],
    explodes: 60,
    pattern: [{ kind: 'strike', amount: 12, windup: 4 }],
    motes: 25,
  },
  // The block comes down, and then the hand that held it. In between it sees to it that there is more stone.
  {
    id: 'pall-bearer',
    name: 'The Pall-Bearer',
    health: 225,
    poise: 28,
    weakness: 'dusk',
    rooted: true,
    // The block is two cells wide, and it stands under it.
    shape: [
      { dq: 0, dr: -1 },
      { dq: 1, dr: -1 },
    ],
    armour: 8,
    pattern: [
      { kind: 'press', amount: 1, windup: 3 },
      { kind: 'strike', amount: 36, windup: 3 },
      { kind: 'petrify', amount: 2, windup: 2 },
      { kind: 'strike', amount: 28, windup: 3 },
    ],
    motes: 300,
  },
  // One life between two, a wall each. Their windups are all alike, so that they go on taking it in turns.
  {
    ...TWIN,
    id: 'ossuary-elder',
    weakness: 'moss',
    pattern: [
      { kind: 'strike', amount: 22, windup: 4 },
      { kind: 'mend', amount: 20, windup: 4 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          { kind: 'grow', amount: 3, windup: 4 },
          { kind: 'strike', amount: 26, windup: 4 },
          { kind: 'mend', amount: 24, windup: 4 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'strike', amount: 30, windup: 4 },
          { kind: 'grow', amount: 3, windup: 4 },
        ],
      },
    ],
  },
  {
    ...TWIN,
    id: 'ossuary-younger',
    weakness: 'dusk',
    pattern: [
      { kind: 'grow', amount: 3, windup: 4 },
      { kind: 'strike', amount: 20, windup: 4 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          { kind: 'strike', amount: 24, windup: 4 },
          { kind: 'mend', amount: 24, windup: 4 },
          { kind: 'grow', amount: 3, windup: 4 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'grow', amount: 3, windup: 4 },
          { kind: 'strike', amount: 26, windup: 4 },
        ],
      },
    ],
  },
];
