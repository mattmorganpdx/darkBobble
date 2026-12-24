import { grains } from './battle-cues';
import { glassPitch } from './pitch';
import type { Cue, Note, UiCue } from './types';

const chord = (voice: Note['voice'], midis: number[], at: number, spread: number, length: number, gain: number): Note[] =>
  midis.map((midi, i) => ({ voice, at: at + i * spread, length, gain, midi, wet: 0.4 }));

type Sound = Omit<Cue, 'key'>;

/** Hammer on glass, and a ring that climbs with each reinforcement. At +5 a choir joins it, and at +10 the hall. */
function reinforce(plus: number): Sound {
  const last = plus >= 10;
  const grand = plus >= 5 && plus % 5 === 0;
  const blows = last ? 3 : grand ? 2 : 1;
  const ring = (blows - 1) * 0.32;
  const notes: Note[] = [];
  for (let i = 0; i < blows; i++) {
    notes.push(
      { voice: 'anvil', at: i * 0.32, length: 0.9, gain: 0.2 + i * 0.03, midi: 62, wet: 0.35 },
      { voice: 'thud', at: i * 0.32, length: 0.22, gain: 0.24, midi: 53, to: 40, wet: 0.2 },
      { voice: 'glass', at: i * 0.32 + 0.01, length: 0.5, gain: 0.12, midi: 74, wet: 0.35 },
    );
  }
  const rise = grand ? 4 : 3;
  const from = Math.floor(plus / 2);
  for (let i = 0; i < rise; i++) notes.push({ voice: 'glass', at: ring + 0.14 + i * 0.1, length: i === rise - 1 ? 1.8 : 0.9, gain: 0.1, midi: glassPitch(from + i), wet: 0.45 });
  if (last) {
    notes.push(...chord('choir', [50, 57, 62, 69, 74], ring + 0.2, 0.14, 3.4, 0.1), { voice: 'bell', at: ring, length: 4, gain: 0.26, midi: 50, wet: 0.55 });
    return { priority: 3, notes, duck: { depth: 0.35, hold: 2, release: 2 } };
  }
  if (grand) notes.push(...chord('choir', [57, 62, 69], ring + 0.25, 0.1, 2, 0.09), { voice: 'bell', at: ring, length: 2.2, gain: 0.16, midi: 62, wet: 0.45 });
  return { priority: grand ? 3 : 2, notes };
}

export const UI_SOUNDS: Record<UiCue, Sound | ((plus: number) => Sound)> = {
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
  // A buckle done up, and undone.
  equip: {
    priority: 1,
    notes: [
      { voice: 'creak', at: 0, length: 0.14, gain: 0.12, midi: 48, to: 57, wet: 0.1 },
      { voice: 'tick', at: 0.12, length: 0.09, gain: 0.22, midi: 65, wet: 0.2 },
      { voice: 'glass', at: 0.16, length: 0.7, gain: 0.11, midi: 74, wet: 0.3 },
    ],
  },
  unequip: {
    priority: 1,
    notes: [
      { voice: 'tick', at: 0, length: 0.09, gain: 0.22, midi: 69, wet: 0.2 },
      { voice: 'creak', at: 0.05, length: 0.16, gain: 0.12, midi: 57, to: 47, wet: 0.1 },
      { voice: 'glass', at: 0.08, length: 0.4, gain: 0.09, midi: 65, wet: 0.25 },
    ],
  },
  // Motes go over the counter and something is put down on it.
  buy: {
    priority: 2,
    notes: [
      ...grains(60),
      { voice: 'thud', at: 0.24, length: 0.14, gain: 0.2, midi: 57, to: 48, wet: 0.12 },
      ...chord('glass', [69, 77], 0.28, 0.08, 0.8, 0.11),
    ],
  },
  // It is taken, and motes come back.
  sell: {
    priority: 2,
    notes: [
      { voice: 'tick', at: 0, length: 0.09, gain: 0.22, midi: 62, wet: 0.15 },
      { voice: 'glass', at: 0.06, length: 0.5, gain: 0.1, midi: 72, wet: 0.3 },
      ...grains(9999, 0.14),
    ],
  },
  reinforce,
  unlock: {
    priority: 2,
    notes: [
      ...[0, 0.1, 0.18].map((at, i): Note => ({ voice: 'tick', at, length: 0.07, gain: 0.2, midi: 72 - i * 5, wet: 0.2 })),
      { voice: 'grind', at: 0.26, length: 0.45, gain: 0.22, midi: 57, to: 62, wet: 0.3 },
      { voice: 'thud', at: 0.66, length: 0.35, gain: 0.26, midi: 48, to: 36, wet: 0.3 },
      ...chord('warm', [53, 60, 65], 0.7, 0.08, 1.6, 0.08),
      ...chord('glass', [74, 81], 0.78, 0.1, 1.1, 0.1),
    ],
  },
  // A name is taken up: one bell, and voices that open on it.
  origin: {
    priority: 3,
    duck: { depth: 0.45, hold: 1.2, release: 2 },
    notes: [
      { voice: 'bell', at: 0, length: 4, gain: 0.26, midi: 50, wet: 0.55 },
      ...chord('choir', [50, 57, 62, 65], 0.15, 0.2, 2.8, 0.1),
      { voice: 'flame', at: 0.7, length: 1.2, gain: 0.18, midi: 70, to: 62, wet: 0.3 },
      { voice: 'glass', at: 0.9, length: 1.6, gain: 0.08, midi: 81, wet: 0.5 },
    ],
  },
};

export function uiCue(name: UiCue, plus = 1): Cue {
  const sound = UI_SOUNDS[name];
  // Not a number, or out of range, is no reason for silence.
  const step = Math.max(1, Math.min(10, Math.round(plus) || 1));
  return { key: `ui-${name}`, ...(typeof sound === 'function' ? sound(step) : sound) };
}
