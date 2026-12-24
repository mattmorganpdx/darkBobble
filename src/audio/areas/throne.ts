import { MOTIF } from '../motif';
import type { AreaSound, FoeCues, Melody } from '../types';

/** What comes after the title's four bars. It has never been heard, since nobody up there remembers it. */
const ANSWER: Melody = [
  [0, 0, 77],
  [0, 0.5, 74],
  [1, 0, 76],
  [1, 0.25, 74],
  [1, 0.5, 72],
  [2, 0, 70],
  [2, 0.375, 72],
  [2, 0.625, 69],
  [3, 0, 74],
];

/** A blow turned aside. */
const GUARD: FoeCues = {
  trait: [
    { voice: 'anvil', at: 0, length: 1.1, gain: 0.3, midi: 69, wet: 0.4 },
    { voice: 'anvil', at: 0.05, length: 0.8, gain: 0.16, midi: 76, wet: 0.4 },
  ],
};

export const throne: AreaSound = {
  /** One tone, held. Now and then, a long way up, some of a tune. */
  explore: {
    seconds: 11,
    drones: [{ midi: 45, gain: 0.12 }],
    first: 'Am',
    wander: { Am: ['Am', 'Dm'], Dm: ['Am'] },
    // A voice or two, seldom.
    pad: { voice: 'warm', low: 57, spread: 1.6, gain: 0.02, rest: 0.75 },
    rings: { voice: 'glass', lows: [69], slots: 2, every: 5, chance: 0.12, length: 5, gain: 0.03, more: 0.02 },
    noises: [{ note: { voice: 'whoosh', length: 5, gain: 0.03, midi: 45, to: 52, wet: 0.7 }, chance: 0.2 }],
    scraps: { melody: MOTIF, voice: 'bell', chance: 0.4, length: 6, gain: 0.08 },
  },
  /** The title theme with its other half, over a slow tread. */
  boss: {
    beat: 0.72,
    drones: [{ midi: 38, gain: 0.08 }],
    phrases: [
      ['Dm', 'Bb', 'C', 'Dm'],
      ['F', 'C', 'Gm', 'Dm'],
    ],
    pulse: { voice: 'thud', midi: 43, to: 31, heavy: 0.17, light: 0.08, length: 0.42, beats: [0, 2], turn: [0, 2, 3, 3.5] },
    strings: {
      voice: 'stroke',
      low: 45,
      heavy: 0.08,
      light: 0.05,
      length: 0.34,
      figures: [
        [0, 2, 3, 2, 1, 2, 3, 2],
        [0, null, 2, 3, null, 2, 1, 2],
        [0, 1, 2, 1, 3, 2, 1, null],
      ],
    },
    pad: { voice: 'choir', low: 50, high: 57, gain: 0.04 },
    bell: { voice: 'bell', midi: 50, gain: 0.1, low: 74, chance: 0.2, soft: 0.04 },
    tunes: { voice: 'choir', length: 2.2, gain: 0.1, of: [MOTIF, ANSWER] },
  },
  foes: {
    doorward: GUARD,
    chamberlain: GUARD,
    snuffer: {
      trait: [
        { voice: 'whoosh', at: 0, length: 0.7, gain: 0.3, midi: 76, to: 53, wet: 0.3 },
        { voice: 'tick', at: 0.16, length: 0.1, gain: 0.2, midi: 74, wet: 0.4 },
      ],
    },
    // A horn, a fifth at a time.
    crier: {
      trait: [
        { voice: 'choir', at: 0, length: 0.7, gain: 0.2, midi: 57, wet: 0.5 },
        { voice: 'choir', at: 0.22, length: 1.4, gain: 0.24, midi: 64, wet: 0.6 },
      ],
    },
    // The sound of a sling, and of glass, lower than yours.
    'first-lampwright': {
      trait: [
        { voice: 'whoosh', at: 0, length: 0.32, gain: 0.24, midi: 62, to: 74, wet: 0.3 },
        { voice: 'glass', at: 0.28, length: 1, gain: 0.2, midi: 62, wet: 0.45 },
      ],
      phase: [
        { voice: 'bell', at: 0, length: 4, gain: 0.3, midi: 62, wet: 0.6 },
        { voice: 'flame', at: 0.1, length: 1.8, gain: 0.3, midi: 57, wet: 0.4 },
        { voice: 'bell', at: 0.5, length: 4, gain: 0.24, midi: 57, wet: 0.6 },
      ],
    },
  },
};
