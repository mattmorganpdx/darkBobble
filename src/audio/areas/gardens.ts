import type { AreaSound, Note } from '../types';

/** So many beats of small wings, slowing. */
const flutter = (beats: number, gain: number, midi = 93): Note[] =>
  Array.from({ length: beats }, (_, i): Note => ({ voice: 'whoosh', at: i * 0.06 + i * i * 0.004, length: 0.09, gain: gain * (1 - i / (beats * 1.6)), midi, to: midi - 7, pan: i % 2 ? 0.2 : -0.2, wet: 0.3 }));

export const gardens: AreaSound = {
  /** Somebody hums a cradle song in six, and never gets to the end of it: the line that should come home stops one note over. */
  explore: {
    seconds: 3,
    drones: [{ midi: 50, gain: 0.08 }, { midi: 57, gain: 0.035 }],
    first: 'Dm',
    wander: { Dm: ['Edim', 'Gm'], Edim: ['Dm', 'Bb'], Gm: ['Edim', 'Dm'] },
    pad: { voice: 'warm', low: 50, spread: 0.12, gain: 0.042, rest: 0.25 },
    rings: { voice: 'mote', lows: [81, 86], slots: 6, every: 0.45, chance: 0.3, length: 0.3, gain: 0.026, more: 0.018 },
    noises: [
      { note: { voice: 'whoosh', length: 0.11, gain: 0.05, midi: 93, to: 86, pan: -0.4, wet: 0.5 }, chance: 0.6 },
      { note: { voice: 'whoosh', length: 0.09, gain: 0.04, midi: 98, to: 91, pan: 0.4, wet: 0.5 }, chance: 0.6 },
      { note: { voice: 'creak', length: 0.7, gain: 0.02, midi: 57, to: 60, pan: 0.3, wet: 0.6 }, chance: 0.1 },
    ],
    tune: {
      voice: 'choir',
      gain: 0.115,
      step: 0.5,
      ring: 0.7,
      rest: 3,
      lines: [
        [
          { chord: 'Dm', notes: [[0, 2, 69], [2, 1, 72], [3, 3, 69]] },
          { chord: 'F', notes: [[0, 2, 67], [2, 1, 69], [3, 3, 65]] },
          { chord: 'Gm', notes: [[0, 2, 67], [2, 1, 70], [3, 2, 69], [5, 1, 67]] },
          { chord: 'Am', notes: [[0, 5, 64]] },
        ],
        [
          { chord: 'Dm', notes: [[0, 2, 69], [2, 1, 72], [3, 3, 74]] },
          { chord: 'Bb', notes: [[0, 2, 74], [2, 1, 72], [3, 3, 70]] },
          { chord: 'Gm', notes: [[0, 2, 70], [2, 1, 69], [3, 2, 67], [5, 1, 65]] },
          { chord: 'Edim', notes: [[0, 5, 64]] },
        ],
        [
          { chord: 'Bb', notes: [[0, 2, 65], [2, 1, 69], [3, 3, 70]] },
          { chord: 'F', notes: [[0, 2, 69], [2, 1, 67], [3, 3, 65]] },
          { chord: 'Edim', notes: [[0, 2, 64], [2, 1, 67], [3, 3, 70]] },
          { chord: 'Dm', notes: [[0, 5, 69]] },
        ],
      ],
    },
  },
  /** The same song on a music box, too quick, with great wings going under it. */
  boss: {
    beat: 0.5,
    drones: [{ midi: 38, gain: 0.08 }, { midi: 52, gain: 0.03 }],
    phrases: [
      ['Dm', 'F', 'Gm', 'Am'],
      ['Dm', 'Bb', 'Gm', 'Edim'],
      ['Bb', 'F', 'Edim', 'Edim'],
    ],
    pulse: { voice: 'whoosh', midi: 57, to: 76, heavy: 0.19, light: 0.13, length: 0.42, beats: [0, 1, 2, 3], turn: [0, 1, 2, 2.5, 3, 3.5] },
    strings: {
      voice: 'pluck',
      low: 69,
      heavy: 0.115,
      light: 0.085,
      length: 0.9,
      figures: [
        [2, null, 3, 2, 1, null, 0, null],
        [2, 3, 2, 1, 2, null, 0, 1],
        [0, 1, 2, null, 3, 2, 1, null],
      ],
    },
    pad: { voice: 'choir', low: 53, high: 65, gain: 0.062 },
    bell: { voice: 'cracked', midi: 62, gain: 0.07, low: 81, chance: 0.35, soft: 0.03 },
  },
  foes: {
    miller: { acts: { strike: flutter(6, 0.3) }, slain: [...flutter(3, 0.2), { voice: 'mote', at: 0.05, length: 0.4, gain: 0.12, midi: 81, to: 69, wet: 0.5 }] },
    'mother-of-moths': {
      trait: [{ voice: 'whoosh', at: 0, length: 0.9, gain: 0.16, midi: 93, to: 69, wet: 0.5 }, { voice: 'choir', at: 0, length: 1.1, gain: 0.08, midi: 70, wet: 0.6 }],
      phase: [...flutter(12, 0.3, 81), { voice: 'choir', at: 0.1, length: 2.4, gain: 0.13, midi: 64, wet: 0.5 }, { voice: 'choir', at: 0.1, length: 2.4, gain: 0.12, midi: 70, wet: 0.5 }, { voice: 'cracked', at: 0, length: 2.2, gain: 0.2, midi: 62, wet: 0.5 }],
    },
  },
};
