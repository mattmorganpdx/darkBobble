import type { AreaSound, FoeCues } from '../types';

/** A joint going back into place. */
const TWIN: FoeCues = {
  trait: [
    { voice: 'grind', at: 0, length: 0.4, gain: 0.12, midi: 74, to: 69 },
    { voice: 'tick', at: 0.22, length: 0.12, gain: 0.16, midi: 81 },
    { voice: 'tick', at: 0.31, length: 0.12, gain: 0.12, midi: 76 },
  ],
};

export const catacombs: AreaSound = {
  /** Two notes on a small bell, and the same two a fifth lower from further along the shelf. The walls are too near to ring. */
  explore: {
    seconds: 10,
    hall: 0.12,
    drones: [{ midi: 43, gain: 0.09 }, { midi: 50, gain: 0.04 }],
    first: 'Gm',
    wander: { Gm: ['Gm', 'Dm', 'Bb'], Dm: ['Gm', 'Gm', 'Am'], Bb: ['Gm', 'Dm'], Am: ['Gm', 'Dm'] },
    pad: { voice: 'warm', low: 48, spread: 0.9, gain: 0.035, rest: 0.5 },
    rings: { voice: 'pluck', lows: [67], slots: 5, every: 1.7, chance: 0.14, length: 0.7, gain: 0.04, more: 0.02 },
    toll: { voice: 'bell', midi: 62, gain: 0.15, length: 2.4, first: 0, least: 1, spare: 1, then: [{ at: 2.1, midi: 60 }, { at: 5, midi: 55 }, { at: 7.1, midi: 53 }] },
    noises: [
      // Wax, letting go of the shelf above.
      { note: { voice: 'bubble', length: 0.09, gain: 0.05, midi: 74, to: 81, pan: 0.3, wet: 0.05 }, chance: 0.5 },
      { note: { voice: 'tick', length: 0.1, gain: 0.05, midi: 69, pan: -0.35, wet: 0.05 }, chance: 0.4 },
      { note: { voice: 'grind', length: 1.3, gain: 0.025, midi: 62, to: 57, pan: -0.2, wet: 0.05 }, chance: 0.2 },
    ],
  },
  /** One low, one high, by turns, and neither waits for the other to finish. */
  boss: {
    beat: 0.66,
    hall: 0.25,
    drones: [{ midi: 43, gain: 0.06 }],
    phrases: [
      ['Gm', 'Gm', 'Dm', 'Edim'],
      ['Gm', 'Bb', 'Gm', 'Am'],
      ['Dm', 'Gm', 'Edim', 'Dm'],
    ],
    pulse: { voice: 'thud', midi: 48, to: 36, heavy: 0.16, light: 0.12, length: 0.24, beats: [0, 1, 2], turn: [0, 1, 2, 2.5, 3, 3.5] },
    strings: {
      voice: 'pluck',
      low: 43,
      heavy: 0.12,
      light: 0.085,
      length: 0.5,
      figures: [
        [0, 3, null, 2, 0, 3, null, 1],
        [0, null, 3, null, 1, null, 3, 2],
        [0, 3, 0, 2, null, 3, 0, 1],
      ],
    },
    pad: { voice: 'warm', low: 55, high: 62, gain: 0.04 },
    bell: { voice: 'cracked', midi: 55, gain: 0.1, low: 67, chance: 0.35, soft: 0.05 },
  },
  foes: {
    leadlined: { hurt: [{ voice: 'anvil', at: 0, length: 0.3, gain: 0.14, midi: 50 }, { voice: 'thud', at: 0, length: 0.16, gain: 0.16, midi: 45, to: 38 }] },
    'pall-bearer': { acts: { press: [{ voice: 'grind', at: 0, length: 0.5, gain: 0.18, midi: 62, to: 55 }, { voice: 'thud', at: 0.42, length: 0.5, gain: 0.3, midi: 41, to: 29 }] } },
    'ossuary-elder': TWIN,
    'ossuary-younger': TWIN,
  },
};
