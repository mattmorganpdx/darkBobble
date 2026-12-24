import type { AreaSound } from '../types';

export const chapel: AreaSound = {
  /** A drone, a few bells far off, voices that come and go. */
  explore: {
    seconds: 9,
    drones: [{ midi: 38, gain: 0.11 }, { midi: 45, gain: 0.05 }],
    first: 'Dm',
    pad: { voice: 'choir', low: 53, spread: 0.5, gain: 0.055, rest: 0.2 },
    rings: { voice: 'bell', lows: [62, 74], slots: 6, every: 1.4, chance: 0.36, length: 4, gain: 0.075, more: 0.035 },
    toll: { voice: 'bell', midi: 50, gain: 0.13, length: 7, first: 2, least: 4, spare: 2 },
  },
  /** The same hall with something awake in it. */
  boss: {
    beat: 0.58,
    drones: [{ midi: 38, gain: 0.07 }],
    phrases: [
      ['Dm', 'Dm', 'Bb', 'Edim'],
      ['Dm', 'Gm', 'Dm', 'Am'],
      ['Bb', 'Gm', 'Edim', 'Am'],
    ],
    pulse: { voice: 'thud', midi: 45, to: 33, heavy: 0.17, light: 0.1, length: 0.3, beats: [0, 1.5, 2], turn: [0, 1.5, 2, 3, 3.5] },
    strings: {
      voice: 'stroke',
      low: 45,
      heavy: 0.095,
      light: 0.065,
      length: 0.26,
      figures: [
        [0, 0, 1, 0, 0, 2, 0, 1],
        [0, null, 0, 1, 0, null, 2, 1],
        [0, 0, 3, 0, 0, 2, 0, 1],
      ],
    },
    pad: { voice: 'choir', low: 57, high: 62, gain: 0.045 },
    bell: { voice: 'bell', midi: 50, gain: 0.12, low: 74, chance: 0.3, soft: 0.07 },
  },
};
