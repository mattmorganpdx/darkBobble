// What builds sound like, as data: slings, rites, boons and items. `battle-cues.ts` says when each is played.
// Rites are sung or rung, and in the mode, so that they sit with whatever track is on.

import type { Boons, ItemKind, RiteEffect, ShotKind } from '../sim/types';
import { glassPitch } from './pitch';
import type { Cue, Note } from './types';

/** How each sling lets go. `flight` is the seconds the shot is in the air, `to` the pitch its rush ends on. */
export const RELEASES: Record<ShotKind, (flight: number, to: number) => Note[]> = {
  plain: (_, to) => [
    { voice: 'creak', at: 0, length: 0.11, gain: 0.13, midi: 50, to: 58, wet: 0.08 },
    { voice: 'whoosh', at: 0.02, length: 0.26, gain: 0.24, midi: 69, to, wet: 0.12 },
  ],
  shatter: (_, to) => [
    { voice: 'creak', at: 0, length: 0.2, gain: 0.17, midi: 43, to: 50, wet: 0.08 },
    { voice: 'thud', at: 0.05, length: 0.32, gain: 0.26, midi: 50, to: 34, wet: 0.15 },
    { voice: 'whoosh', at: 0.04, length: 0.38, gain: 0.26, midi: 57, to: to - 12, wet: 0.15 },
    { voice: 'bell', at: 0.05, length: 0.9, gain: 0.06, midi: 50, wet: 0.35 },
  ],
  needle: (_, to) => [
    { voice: 'tick', at: 0, length: 0.05, gain: 0.13, midi: 88, wet: 0.1 },
    { voice: 'whoosh', at: 0, length: 0.13, gain: 0.24, midi: 86, to: to + 16, wet: 0.12 },
  ],
  // Each of the two shots is one of these.
  twin: (_, to) => [
    { voice: 'creak', at: 0, length: 0.1, gain: 0.12, midi: 52, to: 60, wet: 0.08 },
    { voice: 'whoosh', at: 0.02, length: 0.22, gain: 0.2, midi: 72, to, wet: 0.12 },
  ],
  lob: (flight, to) => {
    const rise = Math.max(0.5, Math.min(1, flight)) / 2;
    return [
      { voice: 'creak', at: 0, length: 0.16, gain: 0.14, midi: 47, to: 57, wet: 0.08 },
      { voice: 'whoosh', at: 0.02, length: 2 * rise, gain: 0.17, midi: 65, to: to - 5, wet: 0.2 },
      { voice: 'bubble', at: 0.03, length: rise, gain: 0.07, midi: 79, to: 88, wet: 0.3 },
      { voice: 'bubble', at: 0.03 + rise * 0.85, length: rise, gain: 0.07, midi: 88, to: 77, wet: 0.3 },
    ];
  },
};

const sung = (midis: number[], at: number, spread: number, length: number, gain: number): Note[] =>
  midis.map((midi, i) => ({ voice: 'choir', at: at + i * spread, length, gain, midi, pan: (i % 2 ? 1 : -1) * 0.12, wet: 0.5 }));

export const RITES: Record<RiteEffect['kind'], Pick<Cue, 'notes' | 'duck'>> = {
  /** A flame catches, and two notes rise out of it. */
  load: {
    notes: [
      { voice: 'flame', at: 0, length: 0.6, gain: 0.24, midi: 74, to: 66, wet: 0.2 },
      ...sung([62, 69], 0.05, 0.17, 0.9, 0.1),
      { voice: 'bell', at: 0.22, length: 1.2, gain: 0.1, midi: 74, wet: 0.4 },
    ],
  },
  /** The whole choir, and a great bell. The run of what it frees goes over the top. */
  unbind: {
    notes: [
      { voice: 'bell', at: 0, length: 3, gain: 0.24, midi: 50, wet: 0.5 },
      ...sung([50, 57, 62, 65, 69], 0.03, 0.09, 2.2, 0.09),
      { voice: 'bell', at: 0.45, length: 2, gain: 0.1, midi: 62, wet: 0.5 },
    ],
  },
  /** A breath drawn in, one high note held, and nothing else in the world. */
  still: {
    notes: [
      { voice: 'whoosh', at: 0, length: 0.4, gain: 0.14, midi: 62, to: 84, wet: 0.4 },
      { voice: 'bell', at: 0.35, length: 2.6, gain: 0.13, midi: 81, wet: 0.6 },
      ...sung([69, 76], 0.35, 0, 2.2, 0.07),
    ],
    duck: { depth: 0.3, hold: 1.2, release: 2 },
  },
  /** The lantern's own chord. */
  lamplight: {
    notes: [
      ...[53, 60, 65].map((midi, i): Note => ({ voice: 'warm', at: i * 0.05, length: 1.8, gain: 0.09, midi, wet: 0.4 })),
      ...[72, 77, 81, 84].map((midi, i): Note => ({ voice: 'glass', at: 0.1 + i * 0.1, length: 1.1, gain: 0.09, midi, wet: 0.45 })),
    ],
  },
  /** Low voices lifting. The stone is heard when the view moves. */
  reprieve: {
    notes: [
      { voice: 'choir', at: 0, length: 1.2, gain: 0.13, midi: 50, to: 57, wet: 0.45 },
      { voice: 'choir', at: 0.05, length: 1.2, gain: 0.1, midi: 57, to: 62, wet: 0.45 },
      { voice: 'bell', at: 0.5, length: 1.6, gain: 0.13, midi: 57, wet: 0.45 },
    ],
  },
  /** One word, shouted. The blow itself is a `hurt`. */
  bolt: {
    notes: [
      ...sung([62, 74], 0, 0, 0.4, 0.12),
      { voice: 'whoosh', at: 0, length: 0.25, gain: 0.2, midi: 91, to: 69, wet: 0.2 },
      { voice: 'bell', at: 0.03, length: 1.1, gain: 0.16, midi: 69, wet: 0.35 },
    ],
  },
  /** A fifth, and glass closing around it. */
  ward: {
    notes: [
      ...sung([57, 64], 0, 0.04, 1.2, 0.1),
      { voice: 'bell', at: 0.12, length: 1.5, gain: 0.1, midi: 69, wet: 0.4 },
      { voice: 'glass', at: 0.2, length: 0.9, gain: 0.1, midi: 81, pan: -0.3, wet: 0.4 },
      { voice: 'glass', at: 0.27, length: 0.9, gain: 0.1, midi: 81, pan: 0.3, wet: 0.4 },
    ],
  },
  /** A slow swell, hummed. */
  mend: {
    notes: [
      ...[53, 57, 60].map((midi, i): Note => ({ voice: 'warm', at: i * 0.16, length: 1.8, gain: 0.09, midi, wet: 0.4 })),
      ...sung([65, 69], 0.35, 0.2, 1.6, 0.07),
    ],
  },
  /** The sour pair a curse is made of comes right. */
  absolve: {
    notes: [
      { voice: 'choir', at: 0, length: 1.1, gain: 0.09, midi: 64, to: 65, wet: 0.45 },
      { voice: 'choir', at: 0, length: 1.1, gain: 0.09, midi: 70, to: 69, wet: 0.45 },
      { voice: 'bell', at: 0.4, length: 1.5, gain: 0.12, midi: 65, wet: 0.5 },
      { voice: 'glass', at: 0.5, length: 1, gain: 0.08, midi: 77, wet: 0.5 },
    ],
  },
};

export const ITEMS: Record<ItemKind, Note[]> = {
  /** A cork, a thick pour, and something that would like to catch. */
  pitch: [
    { voice: 'tick', at: 0, length: 0.07, gain: 0.2, midi: 65, wet: 0.1 },
    { voice: 'bubble', at: 0.08, length: 0.12, gain: 0.17, midi: 50, to: 57, wet: 0.1 },
    { voice: 'bubble', at: 0.19, length: 0.14, gain: 0.17, midi: 48, to: 57, wet: 0.1 },
    { voice: 'flame', at: 0.28, length: 0.6, gain: 0.18, midi: 69, to: 62, wet: 0.2 },
  ],
  /** A cork and one clear swallow. The curse is heard as it lifts. */
  cure: [
    { voice: 'tick', at: 0, length: 0.07, gain: 0.18, midi: 74, wet: 0.1 },
    { voice: 'bubble', at: 0.09, length: 0.13, gain: 0.18, midi: 62, to: 72, wet: 0.1 },
    { voice: 'glass', at: 0.26, length: 0.9, gain: 0.1, midi: 74, wet: 0.4 },
    { voice: 'glass', at: 0.34, length: 1, gain: 0.1, midi: 77, wet: 0.4 },
  ],
  /** Struck twice, and lit. */
  wick: [
    { voice: 'tick', at: 0, length: 0.05, gain: 0.2, midi: 79, wet: 0.2 },
    { voice: 'tick', at: 0.14, length: 0.05, gain: 0.22, midi: 81, wet: 0.2 },
    { voice: 'flame', at: 0.16, length: 0.8, gain: 0.26, midi: 72, to: 64, wet: 0.25 },
  ],
};

/**
 * What each boon says once `left` of it remains, when it was not a rite that gave it: a rite is its own sound.
 * Null is silence on purpose.
 */
export const BOONS: Record<keyof Boons, (left: number) => Pick<Cue, 'notes' | 'duck'> | null> = {
  ward: (left) =>
    left > 0
      ? {
          notes: [
            { voice: 'glass', at: 0, length: 0.8, gain: 0.1, midi: 74, pan: -0.3, wet: 0.4 },
            { voice: 'glass', at: 0.07, length: 0.9, gain: 0.1, midi: 81, pan: 0.3, wet: 0.4 },
          ],
        }
      : {
          notes: [
            { voice: 'cracked', at: 0, length: 0.7, gain: 0.2, midi: 81, wet: 0.35 },
            ...[93, 88, 91, 84].map((midi, i): Note => ({ voice: 'glass', at: 0.03 + i * 0.045, length: 0.3, gain: 0.07, midi, pan: (i % 2 ? 1 : -1) * 0.3, wet: 0.3 })),
          ],
          // The wound comes with it, and would push it under.
          duck: { depth: 0.8, hold: 0.1, release: 0.5 },
        },
  /** A tick a turn, stepping down to rest as the last is given. */
  mend: (left) => ({
    notes: [
      { voice: 'warm', at: 0, length: 0.7, gain: 0.08, midi: 65, wet: 0.35 },
      { voice: 'glass', at: 0.05, length: 0.6, gain: 0.07, midi: glassPitch(3 + Math.max(0, Math.min(4, left))), wet: 0.4 },
    ],
  }),
  /** The breath is let go, and time ticks on. */
  still: (left) =>
    left > 0
      ? null
      : {
          notes: [
            { voice: 'whoosh', at: 0, length: 0.6, gain: 0.15, midi: 81, to: 62, wet: 0.4 },
            { voice: 'tick', at: 0.3, length: 0.08, gain: 0.17, midi: 69, wet: 0.3 },
            { voice: 'tick', at: 0.55, length: 0.08, gain: 0.19, midi: 62, wet: 0.3 },
          ],
        },
  /** The flask was heard as it was used. Here it goes up. */
  pitch: (left) =>
    left > 0
      ? null
      : {
          notes: [
            { voice: 'thud', at: 0, length: 0.55, gain: 0.36, midi: 48, to: 30, wet: 0.3 },
            { voice: 'flame', at: 0, length: 0.8, gain: 0.5, midi: 84, to: 64, wet: 0.25 },
          ],
        },
};
