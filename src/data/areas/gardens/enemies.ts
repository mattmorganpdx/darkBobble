// The Gloam of the Moth Gardens, in the Chapel's numbers (docs/AREAS.md §3).

import type { EnemyDef } from '../../../sim/types';

export const GARDENS_ENEMIES: EnemyDef[] = [
  // Weak and quick, and never where it was. Teaches that a small thing left alone is not small: two shots, or one flame.
  {
    id: 'miller',
    name: 'Miller Moth',
    health: 27,
    poise: 5,
    weakness: 'ember',
    rooted: false,
    shape: [],
    moves: 2,
    pattern: [{ kind: 'strike', amount: 5, windup: 2 }],
    motes: 6,
  },
  // Fills whatever is cut away, and goes off when it is killed where it hangs. Teaches when to let it swell: what is beside it goes too.
  {
    id: 'pod',
    name: 'Pod Gone Over',
    health: 65,
    poise: 14,
    weakness: 'gilt',
    rooted: false,
    shape: [],
    explodes: 60,
    pattern: [
      { kind: 'grow', amount: 2, windup: 2 },
      { kind: 'strike', amount: 24, windup: 3 },
    ],
    motes: 22,
  },
  // Does little itself. Teaches to go for whoever is calling, and not for what comes.
  {
    id: 'moth-keeper',
    name: 'Moth-Keeper',
    health: 125,
    poise: 18,
    weakness: 'dusk',
    rooted: false,
    shape: [],
    pattern: [
      { kind: 'summon', amount: 1, windup: 2, summons: 'miller' },
      { kind: 'strike', amount: 15, windup: 3 },
    ],
    motes: 36,
  },
  // Sours the glass, and gives what it draws out of it to everything in the ring. Teaches the order to kill in.
  {
    id: 'weeping-root',
    name: 'Weeping Root',
    health: 105,
    poise: 16,
    weakness: 'tide',
    rooted: false,
    shape: [],
    // It strengthens nobody's blows: the ring shows how far `sap` goes.
    aura: { reach: 2.5, harm: 1 },
    traits: ['sap'],
    pattern: [
      { kind: 'taint', amount: 3, windup: 2 },
      { kind: 'strike', amount: 17, windup: 2 },
      { kind: 'mend', amount: 21, windup: 2 },
    ],
    motes: 45,
  },
  // A cache of motes, until something touches it. What gives it away is the glass going bad around it. Cut loose, it was only ever fruit.
  {
    id: 'windfall',
    name: 'Windfall',
    health: 80,
    poise: 14,
    weakness: 'bone',
    rooted: false,
    shape: [],
    poses: 'motes',
    pattern: [{ kind: 'taint', amount: 1, windup: 3 }],
    phases: [
      {
        belowHealth: 0.99,
        pattern: [
          { kind: 'strike', amount: 22, windup: 2 },
          { kind: 'taint', amount: 2, windup: 2 },
        ],
      },
    ],
    motes: 30,
  },
  // Cuts the aim guide short for as long as it lives, and now and then what is in the sling. Teaches to shoot by eye.
  {
    id: 'pleacher',
    name: 'The Pleacher',
    health: 230,
    poise: 28,
    weakness: 'moss',
    rooted: true,
    // Tall and thin: one cell, two, and one.
    shape: [
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: -1, dr: 2 },
    ],
    shears: 3.4,
    pattern: [
      { kind: 'strike', amount: 34, windup: 3 },
      { kind: 'snatch', amount: 1, windup: 2 },
      { kind: 'strike', amount: 24, windup: 3 },
      { kind: 'grow', amount: 4, windup: 2 },
    ],
    motes: 190,
  },
  // Three rules: nothing touches her while three of hers live, her dust falls in sheets, and at the end she comes down.
  {
    id: 'mother-of-moths',
    name: 'Mother of Moths',
    boss: true,
    health: 470,
    poise: 40,
    weakness: 'ember',
    rooted: true,
    // Wings: five across, four, and three.
    shape: [
      { dq: -2, dr: 0 },
      { dq: -1, dr: 0 },
      { dq: 1, dr: 0 },
      { dq: 2, dr: 0 },
      { dq: -2, dr: 1 },
      { dq: -1, dr: 1 },
      { dq: 0, dr: 1 },
      { dq: 1, dr: 1 },
      { dq: -2, dr: 2 },
      { dq: -1, dr: 2 },
      { dq: 0, dr: 2 },
    ],
    traits: ['brood', 'dust'],
    pattern: [
      { kind: 'summon', amount: 1, windup: 2, summons: 'miller' },
      { kind: 'strike', amount: 20, windup: 3 },
      { kind: 'grow', amount: 2, windup: 2 },
    ],
    phases: [
      {
        belowHealth: 0.66,
        pattern: [
          // The sheet is the work of `dust`.
          { kind: 'taint', amount: 0, windup: 2 },
          { kind: 'summon', amount: 2, windup: 2, summons: 'miller' },
          { kind: 'strike', amount: 27, windup: 3 },
          { kind: 'grow', amount: 2, windup: 2 },
        ],
      },
      {
        belowHealth: 0.33,
        pattern: [
          { kind: 'press', amount: 1, windup: 3 },
          { kind: 'summon', amount: 1, windup: 2, summons: 'miller' },
          { kind: 'strike', amount: 34, windup: 3 },
          { kind: 'taint', amount: 0, windup: 2 },
        ],
      },
    ],
    motes: 1000,
  },
];
