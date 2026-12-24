import type { AreaSound } from '../types';

export const archive: AreaSound = {
  /** Held notes heard through water. The chord climbs a note at a time, and the bar ends before it gets anywhere. */
  explore: {
    seconds: 12,
    drones: [{ midi: 31, gain: 0.1 }, { midi: 43, gain: 0.085 }],
    first: 'Gm',
    // Never home to D minor.
    wander: { Gm: ['Edim', 'Edim', 'C', 'Am'], Edim: ['Gm', 'C', 'C'], C: ['Gm', 'Edim', 'Am'], Am: ['Edim', 'Gm'] },
    pad: { voice: 'warm', low: 52, spread: 2.6, gain: 0.07, rest: 0.12 },
    rings: { voice: 'glass', lows: [79], slots: 5, every: 2.2, chance: 0.16, length: 2.2, gain: 0.028, more: 0.02 },
    toll: { voice: 'choir', midi: 45, gain: 0.08, length: 9, first: 3, least: 4, spare: 3 },
    noises: [
      { note: { voice: 'bubble', length: 0.16, gain: 0.07, midi: 76, to: 86, pan: -0.4, wet: 0.8 }, chance: 0.75 },
      { note: { voice: 'bubble', length: 0.12, gain: 0.05, midi: 81, to: 88, pan: 0.45, wet: 0.85 }, chance: 0.6 },
      { note: { voice: 'tick', length: 0.08, gain: 0.05, midi: 84, pan: 0.2, wet: 0.8 }, chance: 0.5 },
      { note: { voice: 'creak', length: 1.6, gain: 0.03, midi: 45, to: 43, pan: -0.2, wet: 0.7 }, chance: 0.14 },
    ],
  },
  /** The same figure, faster, and something counting under it. */
  boss: {
    beat: 0.7,
    drones: [{ midi: 31, gain: 0.06 }, { midi: 43, gain: 0.06 }],
    phrases: [
      ['Gm', 'Gm', 'Edim', 'C'],
      ['Gm', 'Bb', 'Edim', 'Am'],
      ['C', 'Edim', 'Gm', 'Edim'],
    ],
    pulse: { voice: 'thud', midi: 43, to: 31, heavy: 0.16, light: 0.08, length: 0.42, beats: [0, 2.5], turn: [0, 1, 2, 2.5, 3.5] },
    strings: {
      voice: 'pluck',
      low: 43,
      heavy: 0.1,
      light: 0.075,
      length: 0.9,
      // Up, and up, and never the top.
      figures: [
        [0, null, 1, null, 2, null, 1, 2],
        [0, 1, 2, null, 0, 1, 2, null],
        [null, 0, null, 1, null, 2, 3, null],
      ],
    },
    pad: { voice: 'warm', low: 55, high: 64, gain: 0.05 },
    bell: { voice: 'cracked', midi: 43, gain: 0.1, low: 79, chance: 0.35, soft: 0.05 },
  },
  foes: {
    reader: {
      // Pages, a great many, one way and then the other.
      trait: [
        { voice: 'whoosh', at: 0, length: 0.5, gain: 0.12, midi: 72, to: 84, wet: 0.4 },
        { voice: 'whoosh', at: 0.22, length: 0.6, gain: 0.09, midi: 81, to: 69, pan: 0.2, wet: 0.5 },
        { voice: 'warm', at: 0.1, length: 1.2, gain: 0.09, midi: 58, to: 57, wet: 0.6 },
      ],
    },
  },
};
