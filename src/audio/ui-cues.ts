import { grains } from './battle-cues';
import type { Cue, Note, UiCue } from './types';

const chord = (voice: Note['voice'], midis: number[], at: number, spread: number, length: number, gain: number): Note[] =>
  midis.map((midi, i) => ({ voice, at: at + i * spread, length, gain, midi, wet: 0.4 }));

export const UI_SOUNDS: Record<UiCue, Omit<Cue, 'key'>> = {
  tap: { priority: 1, notes: [{ voice: 'tick', at: 0, length: 0.08, gain: 0.2, midi: 74, wet: 0.1 }] },
  confirm: {
    priority: 1,
    notes: [
      { voice: 'glass', at: 0, length: 0.4, gain: 0.11, midi: 69, wet: 0.25 },
      { voice: 'glass', at: 0.07, length: 0.6, gain: 0.11, midi: 76, wet: 0.25 },
    ],
  },
  back: {
    priority: 1,
    notes: [
      { voice: 'glass', at: 0, length: 0.3, gain: 0.1, midi: 72, wet: 0.2 },
      { voice: 'glass', at: 0.06, length: 0.4, gain: 0.1, midi: 65, wet: 0.2 },
    ],
  },
  deny: {
    priority: 1,
    notes: [
      { voice: 'thud', at: 0, length: 0.12, gain: 0.22, midi: 55, to: 48, wet: 0.05 },
      { voice: 'thud', at: 0.11, length: 0.14, gain: 0.2, midi: 53, to: 45, wet: 0.05 },
    ],
  },
  'level-up': {
    priority: 3,
    notes: [
      ...chord('glass', [62, 65, 69, 74, 77], 0, 0.09, 1.2, 0.12),
      ...chord('choir', [57, 62, 65], 0.35, 0.08, 1.8, 0.09),
      { voice: 'bell', at: 0.45, length: 1.8, gain: 0.12, midi: 62, wet: 0.45 },
    ],
  },
  // LANTERN KINDLED
  lantern: {
    priority: 3,
    duck: { depth: 0.4, hold: 1.5, release: 2 },
    notes: [
      { voice: 'tick', at: 0, length: 0.05, gain: 0.22, midi: 79, wet: 0.2 },
      { voice: 'tick', at: 0.16, length: 0.05, gain: 0.26, midi: 81, wet: 0.2 },
      { voice: 'flame', at: 0.18, length: 1.6, gain: 0.3, midi: 70, to: 62, wet: 0.25 },
      ...chord('warm', [41, 53, 60, 65, 69], 0.35, 0.09, 3.6, 0.13),
      ...chord('glass', [77, 81], 1, 0.2, 1.6, 0.07),
    ],
  },
  travel: {
    priority: 1,
    notes: [
      ...[0, 0.24, 0.48].map((at): Note => ({ voice: 'thud', at, length: 0.13, gain: 0.2 - at * 0.15, midi: 52, to: 43, pan: at === 0.24 ? 0.15 : -0.1, wet: 0.45 })),
      { voice: 'whoosh', at: 0.1, length: 0.8, gain: 0.09, midi: 62, to: 69, wet: 0.5 },
    ],
  },
  // MOTES RECLAIMED
  reclaim: {
    priority: 3,
    duck: { depth: 0.5, hold: 0.8, release: 1.5 },
    notes: [...chord('choir', [57, 62, 69], 0, 0.12, 2.6, 0.11), ...chord('glass', [69, 74, 81], 0.2, 0.12, 1.4, 0.12), ...grains(9999, 0.3)],
  },
};

export const uiCue = (name: UiCue): Cue => ({ key: `ui-${name}`, ...UI_SOUNDS[name] });
