import type { AreaSound } from '../types';

export const foundry: AreaSound = {
  /** Work going on somewhere under the floor: a hammer that never hurries, breath through leather, long low brass. */
  explore: {
    seconds: 8,
    drones: [{ midi: 33, gain: 0.1 }, { midi: 40, gain: 0.05 }],
    first: 'Am',
    // It turns about A, and seldom comes home to D.
    wander: { Am: ['Am', 'C', 'Gm', 'Dm'], C: ['Am', 'Gm'], Gm: ['Am', 'Dm'], Dm: ['Am', 'C'] },
    pad: { voice: 'warm', low: 45, spread: 0.9, gain: 0.06, rest: 0.35 },
    rings: { voice: 'anvil', lows: [57], slots: 4, every: 2, chance: 0.7, length: 1.6, gain: 0.05, more: 0.02 },
    toll: { voice: 'cracked', midi: 45, gain: 0.11, length: 6, first: 1, least: 3, spare: 2 },
    noises: [
      { note: { voice: 'thud', length: 0.7, gain: 0.13, midi: 45, to: 31, wet: 0.5 }, chance: 0.8 },
      { note: { voice: 'whoosh', length: 2.6, gain: 0.045, midi: 57, to: 65, pan: -0.3, wet: 0.4 }, chance: 0.6 },
      { note: { voice: 'grind', length: 1.8, gain: 0.035, midi: 60, to: 55, pan: 0.3, wet: 0.5 }, chance: 0.3 },
    ],
  },
  /** Slow, and built on the bell: it is struck on the first beat of every bar, and everything else is what the stroke shakes loose. */
  boss: {
    beat: 0.72,
    drones: [{ midi: 33, gain: 0.07 }, { midi: 45, gain: 0.03 }],
    phrases: [
      ['Am', 'Am', 'Gm', 'Am'],
      ['Am', 'Bb', 'Am', 'Edim'],
      ['Dm', 'C', 'Bb', 'Am'],
    ],
    pulse: { voice: 'cracked', midi: 45, heavy: 0.13, light: 0.055, length: 1.9, beats: [0, 2], turn: [0, 2, 3] },
    strings: {
      voice: 'anvil',
      low: 57,
      heavy: 0.075,
      light: 0.04,
      length: 0.4,
      figures: [
        [0, null, null, 0, 2, null, 0, null],
        [0, null, 0, null, 1, null, null, 2],
        [null, 0, null, 0, 3, null, 2, null],
      ],
    },
    pad: { voice: 'warm', low: 45, high: 57, gain: 0.05 },
    bell: { voice: 'bell', midi: 33, gain: 0.17, low: 57, chance: 0.4, soft: 0.07 },
  },
  foes: {
    clapper: { acts: { strike: [{ voice: 'cracked', at: 0, length: 0.9, gain: 0.3, midi: 62, wet: 0.35 }, { voice: 'thud', at: 0, length: 0.25, gain: 0.3, midi: 50, to: 38, wet: 0.2 }] } },
    bellows: { trait: [{ voice: 'whoosh', at: 0, length: 0.9, gain: 0.3, midi: 60, to: 74, wet: 0.35 }, { voice: 'creak', at: 0, length: 0.5, gain: 0.12, midi: 50, to: 55, wet: 0.2 }] },
    founder: {
      trait: [{ voice: 'flame', at: 0, length: 0.9, gain: 0.35, midi: 79, to: 65, wet: 0.25 }, { voice: 'grind', at: 0.25, length: 0.6, gain: 0.2, midi: 62, to: 55, wet: 0.3 }],
      stagger: [{ voice: 'anvil', at: 0, length: 1.2, gain: 0.32, midi: 57, wet: 0.4 }, { voice: 'thud', at: 0, length: 0.3, gain: 0.26, midi: 50, to: 36, wet: 0.2 }],
    },
    'bell-that-eats': {
      acts: {
        // The toll.
        strike: [
          { voice: 'bell', at: 0, length: 3.2, gain: 0.42, midi: 45, wet: 0.55 },
          { voice: 'cracked', at: 0, length: 1.6, gain: 0.2, midi: 57, wet: 0.45 },
          { voice: 'thud', at: 0, length: 0.4, gain: 0.3, midi: 45, to: 29, wet: 0.3 },
        ],
      },
      // Stopped with a hand.
      stagger: [{ voice: 'bell', at: 0, length: 0.28, gain: 0.34, midi: 57, wet: 0.1 }, { voice: 'thud', at: 0, length: 0.3, gain: 0.34, midi: 55, to: 43, wet: 0.1 }],
      trait: [{ voice: 'creak', at: 0, length: 0.6, gain: 0.2, midi: 45, to: 52, wet: 0.35 }, { voice: 'grind', at: 0.05, length: 0.5, gain: 0.14, midi: 57, to: 64, wet: 0.3 }],
      phase: [
        { voice: 'cracked', at: 0, length: 3, gain: 0.34, midi: 45, wet: 0.5 },
        { voice: 'bell', at: 0.12, length: 3, gain: 0.2, midi: 52, wet: 0.5 },
        { voice: 'flame', at: 0.1, length: 1.4, gain: 0.25, midi: 74, to: 62, wet: 0.3 },
      ],
      slain: [
        { voice: 'cracked', at: 0, length: 3.4, gain: 0.36, midi: 45, wet: 0.55 },
        { voice: 'bell', at: 0.5, length: 3.4, gain: 0.26, midi: 38, wet: 0.55 },
        { voice: 'grind', at: 0.1, length: 1.4, gain: 0.24, midi: 62, to: 50, wet: 0.35 },
      ],
    },
  },
};
