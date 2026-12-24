// The music, written a bar at a time from a seed. No Web Audio here: a bar is a list of notes.
// Every track keeps to `MODE`, and long notes overlap the next bar, so that chords melt into each other.

import { rngOf } from '../core/rng';
import { voicing } from './pitch';
import type { Bar, Note, Track } from './types';

type Rng = ReturnType<typeof rngOf>;

const CHORDS = {
  Dm: [2, 5, 9],
  Edim: [4, 7, 10],
  F: [5, 9, 0],
  Gm: [7, 10, 2],
  Am: [9, 0, 4],
  Bb: [10, 2, 5],
  C: [0, 4, 7],
} as const;
type Chord = keyof typeof CHORDS;

/** Where each chord may go: repeats make a way more likely. */
const WANDER: Record<Chord, readonly Chord[]> = {
  Dm: ['Bb', 'Bb', 'Gm', 'F', 'Am'],
  Bb: ['F', 'Gm', 'Dm', 'C'],
  Gm: ['Dm', 'Dm', 'Bb', 'Am'],
  F: ['C', 'Dm', 'Gm'],
  C: ['Dm', 'Bb', 'Am'],
  Am: ['Dm', 'Bb'],
  Edim: ['Dm'],
};

/** Writes the nth bar. */
type Writer = (bar: number, rng: Rng) => Bar;

/** One of `from` that is not the last one played, unless there is no other. */
function fresh(rng: Rng, from: readonly number[], last: number): number {
  const others = from.filter((m) => m !== last);
  return rng.pick(others.length > 0 ? others : from);
}

const choir = (midis: readonly number[], at: number, spread: number, length: number, gain: number): Note[] =>
  midis.map((midi, i) => ({ voice: 'choir', at: at + i * spread, length: length - i * spread, gain, midi, pan: (i - (midis.length - 1) / 2) * 0.25, wet: 0.6 }));

const drone = (midi: number, seconds: number, gain: number): Note => ({ voice: 'drone', at: 0, length: seconds + 2.5, gain, midi, wet: 0.2 });

/** The descent: a drone, a few bells far off, voices that come and go. */
function chapel(): Writer {
  const seconds = 9;
  let chord: Chord = 'Dm';
  let lastBell = 0;
  let toll = 2;
  return (bar, rng) => {
    if (bar > 0) chord = rng.pick(WANDER[chord]);
    const notes: Note[] = [drone(38, seconds, 0.11), drone(45, seconds, 0.05)];
    // The hall is left empty now and then, but never twice in a row for long: the drone goes on.
    if (bar > 0 && !rng.chance(0.2)) {
      notes.push(...choir(voicing(CHORDS[chord], 53), 0.4 + rng.float() * 0.8, 0.5, seconds + 0.8, 0.055));
    }
    const slots = [0, 1, 2, 3, 4, 5].filter(() => rng.chance(0.36));
    for (const slot of slots) {
      const tones = [...voicing(CHORDS[chord], 62), ...voicing(CHORDS[chord], 74)];
      lastBell = fresh(rng, tones, lastBell);
      notes.push({ voice: 'bell', at: slot * 1.4 + rng.float() * 0.3, length: 4, gain: 0.075 + rng.float() * 0.035, midi: lastBell, pan: rng.float() * 0.8 - 0.4, wet: 0.7 });
    }
    if (bar === toll) {
      notes.push({ voice: 'bell', at: 0.1, length: 7, gain: 0.13, midi: 50, wet: 0.7 });
      toll += 4 + rng.int(3);
    }
    return { seconds, notes };
  };
}

/** The one warm place: a slow lullaby in six, plucked. `alone` leaves the tune with one held note under it, as if hummed over a ware. */
function lantern(alone = false): Writer {
  const QUAVER = 0.42;
  const seconds = QUAVER * 6;
  const PHRASES: readonly (readonly Chord[])[] = [
    ['F', 'Dm', 'Bb', 'C'],
    ['F', 'Am', 'Bb', 'F'],
    ['Dm', 'Bb', 'F', 'C'],
    ['Bb', 'F', 'Gm', 'C'],
  ];
  /** Quavers of the bar on which the tune moves. */
  const RHYTHMS: readonly (readonly number[])[] = [[0, 3], [0, 2, 3], [0], [3, 5], []];
  let phrase = PHRASES[0];
  let tune = 77;
  return (bar, rng) => {
    const place = bar % 4;
    if (place === 0 && bar > 0) phrase = rng.pick(PHRASES);
    const tones = CHORDS[phrase[place]];
    const low = voicing(tones, 48);
    const mid = voicing(tones, 60);
    const notes: Note[] = [{ voice: 'warm', at: 0, length: seconds + 1.4, gain: alone ? 0.06 : 0.05, midi: voicing([tones[0]], alone ? 53 : 41)[0], wet: 0.3 }];
    for (const midi of alone ? [] : mid) notes.push({ voice: 'warm', at: 0, length: seconds + 1.4, gain: 0.028, midi, wet: 0.4 });
    const pattern = alone ? [] : [low[0], low[1], low[2], mid[0], low[2], low[1]];
    pattern.forEach((midi, i) => {
      if (i > 0 && rng.chance(0.18)) return;
      notes.push({ voice: 'pluck', at: i * QUAVER + rng.float() * 0.012, length: 1.4, gain: i === 0 ? 0.1 : 0.065, midi, pan: -0.15, wet: 0.35 });
    });
    if (alone || bar > 1) {
      for (const quaver of place === 3 ? [0] : rng.pick(RHYTHMS)) {
        // The nearest few chord tones to where the tune is, so it sings instead of leaping.
        const near = [...voicing(tones, 69), ...voicing(tones, 81)].filter((m) => Math.abs(m - tune) <= 7 && m <= 88);
        tune = near.length > 0 ? fresh(rng, near, tune) : 77;
        notes.push({ voice: 'pluck', at: quaver * QUAVER, length: alone ? 2.6 : 2, gain: alone ? 0.105 : 0.1, midi: tune, pan: alone ? 0 : 0.15, wet: 0.45 });
      }
    }
    return { seconds, notes };
  };
}

/** Work that never stops: a hammer, slower than a heart, and the hall humming under it. */
function smith(): Writer {
  const BEAT = 1.6;
  const seconds = BEAT * 4;
  let chord: Chord = 'Dm';
  return (bar, rng) => {
    const notes: Note[] = [drone(38, seconds, 0.1), drone(45, seconds, 0.045)];
    for (let beat = 0; beat < 4; beat++) {
      // Now and then the iron is turned over instead.
      if (beat === 3 && rng.chance(0.45)) continue;
      const at = beat * BEAT + rng.float() * 0.03;
      const heavy = beat % 2 === 0;
      notes.push(
        { voice: 'anvil', at, length: 1.5, gain: (heavy ? 0.12 : 0.08) + rng.float() * 0.015, midi: heavy ? 57 : 62, pan: 0.15, wet: 0.5 },
        { voice: 'thud', at, length: 0.22, gain: heavy ? 0.1 : 0.06, midi: 48, to: 36, pan: 0.1, wet: 0.25 },
      );
      // The hammer bounces.
      if (rng.chance(0.4)) notes.push({ voice: 'anvil', at: at + 0.24, length: 0.6, gain: 0.025, midi: 69, pan: 0.15, wet: 0.5 });
    }
    // The bellows, and every other bar somebody humming.
    if (rng.chance(0.6)) notes.push({ voice: 'whoosh', at: BEAT * (1 + rng.int(2)) + 0.4, length: 2.2, gain: 0.03, midi: 60, to: 67, pan: -0.25, wet: 0.4 });
    if (bar % 2 === 1) {
      chord = rng.pick(WANDER[chord]);
      notes.push(...choir(voicing(CHORDS[chord], 50).slice(0, 2), 0.5, 0.6, seconds + 0.6, 0.045));
    }
    return { seconds, notes };
  };
}

/** The same hall with something awake in it. Layers come and go over sixteen bars. */
function chapelBoss(): Writer {
  const BEAT = 0.58;
  const seconds = BEAT * 4;
  const PHRASES: readonly (readonly Chord[])[] = [
    ['Dm', 'Dm', 'Bb', 'Edim'],
    ['Dm', 'Gm', 'Dm', 'Am'],
    ['Bb', 'Gm', 'Edim', 'Am'],
  ];
  /** Eighths, as steps of the chord: 0 root, 1 third, 2 fifth, 3 the root above. */
  const FIGURES: readonly (readonly (number | null)[])[] = [
    [0, 0, 1, 0, 0, 2, 0, 1],
    [0, null, 0, 1, 0, null, 2, 1],
    [0, 0, 3, 0, 0, 2, 0, 1],
  ];
  let phrase = PHRASES[0];
  let figure = FIGURES[0];
  return (bar, rng) => {
    const place = bar % 4;
    const section = Math.floor(bar / 4) % 4;
    if (place === 0 && bar > 0) {
      phrase = rng.pick(PHRASES);
      figure = rng.pick(FIGURES);
    }
    const tones = CHORDS[phrase[place]];
    const root = voicing([tones[0]], 45)[0];
    const steps = [root, ...voicing(tones.slice(1), root), root + 12];
    const notes: Note[] = [drone(38, seconds, 0.07)];
    for (const beat of place === 3 ? [0, 1.5, 2, 3, 3.5] : [0, 1.5, 2]) {
      notes.push({ voice: 'thud', at: beat * BEAT, length: 0.3, gain: beat === 0 ? 0.17 : 0.1, midi: 45, to: 33, wet: 0.2 });
    }
    // The strings drop out for the third section, which leaves the pulse and the voices.
    if (section !== 2) {
      figure.forEach((step, i) => {
        if (step === null) return;
        notes.push({ voice: 'stroke', at: i * (BEAT / 2), length: 0.26, gain: i % 4 === 0 ? 0.095 : 0.065, midi: steps[step], pan: 0.12, wet: 0.25 });
      });
    }
    if (section > 0 && place % 2 === 0) {
      notes.push(...choir(voicing(tones, section === 3 ? 62 : 57), 0, 0.06, seconds * 2 + 0.4, 0.045));
    }
    if (place === 0) notes.push({ voice: 'bell', at: 0, length: 4, gain: 0.12, midi: 50, wet: 0.6 });
    else if (rng.chance(0.3)) notes.push({ voice: 'bell', at: rng.int(4) * BEAT, length: 2.5, gain: 0.07, midi: rng.pick(voicing(tones, 74)), pan: rng.float() * 0.6 - 0.3, wet: 0.6 });
    return { seconds, notes };
  };
}

/** One motif, over and over in different light. */
function title(): Writer {
  const seconds = 7;
  /** Bar, seconds into it, pitch. */
  const MOTIF: readonly (readonly [number, number, number])[] = [
    [0, 0, 74],
    [0, 2.6, 69],
    [1, 0, 70],
    [1, 1.3, 69],
    [1, 2.6, 65],
    [2, 0, 67],
    [2, 2.6, 64],
    [3, 0, 62],
  ];
  const HARMONY: readonly Chord[] = ['Dm', 'Bb', 'C', 'Dm'];
  let voice: 'bell' | 'choir' = 'bell';
  let octave = 0;
  return (bar, rng) => {
    const place = bar % 4;
    if (place === 0 && bar > 0) {
      voice = voice === 'bell' && rng.chance(0.5) ? 'choir' : 'bell';
      octave = voice === 'bell' && rng.chance(0.4) ? 12 : 0;
    }
    const notes: Note[] = [drone(38, seconds, 0.1)];
    for (const [, at, midi] of MOTIF.filter(([b]) => b === place)) {
      notes.push(
        voice === 'bell'
          ? { voice, at: at + 0.2, length: 5, gain: octave ? 0.07 : 0.1, midi: midi + octave, wet: 0.65 }
          : { voice, at: at + 0.2, length: 3.4, gain: 0.08, midi, wet: 0.65 },
      );
    }
    if (bar >= 4) notes.push(...choir(voicing(CHORDS[HARMONY[place]], 50), 0.3, 0.4, seconds + 0.8, 0.04));
    return { seconds, notes };
  };
}

/** After the light fails: the voices sink, and then there is little. */
function death(): Writer {
  const seconds = 8;
  const SINKING: readonly Chord[] = ['Dm', 'Am', 'Gm', 'Dm'];
  return (bar, rng) => {
    const chord = bar < 4 ? SINKING[bar] : rng.pick(['Dm', 'Gm'] as const);
    const notes: Note[] = [drone(38, seconds, 0.09)];
    if (bar < 4 || rng.chance(0.5)) notes.push(...choir(voicing(CHORDS[chord], Math.max(48, 57 - 3 * bar)), 0.5, 0.6, seconds, 0.055));
    if (bar % 2 === 1) notes.push({ voice: 'bell', at: 1 + rng.float(), length: 6, gain: 0.08, midi: rng.pick(voicing(CHORDS[chord], 57)), wet: 0.7 });
    return { seconds, notes };
  };
}

/** The vigil is kept: open fifths, then the way back to F, and then quiet. */
function victory(): Writer {
  const seconds = 6;
  const RISING: readonly Chord[] = ['Dm', 'Bb', 'F', 'C'];
  return (bar, rng) => {
    const chord = bar < 4 ? RISING[bar] : rng.pick(['F', 'Bb', 'Dm', 'C'] as const);
    const notes: Note[] = [drone(38, seconds, 0.06)];
    // The first bar has no third in it: neither sad nor glad yet.
    notes.push(...choir(bar === 0 ? [50, 57, 62, 69] : voicing(CHORDS[chord], 55), 0.1, 0.25, seconds + 1, 0.05));
    if (bar > 0) notes.push({ voice: 'warm', at: 0, length: seconds + 1, gain: 0.055, midi: voicing([CHORDS[chord][0]], 41)[0], wet: 0.4 });
    const tones = voicing(CHORDS[chord], 69);
    const rings = bar < 4 ? 3 : rng.int(3);
    for (let i = 0; i < rings; i++) notes.push({ voice: 'glass', at: 1 + i * 0.75, length: 2.4, gain: 0.05, midi: bar === 0 ? [69, 74, 81][i] : tones[i], wet: 0.7 });
    return { seconds, notes };
  };
}

const WRITERS: Record<Track, () => Writer> = { title, lantern: () => lantern(), merchant: () => lantern(true), smith, chapel, 'chapel-boss': chapelBoss, death, victory };

/** The track as an endless run of bars: call it for the next one. The same seed gives the same music. */
export function createScore(track: Track, seed: number): () => Bar {
  const rng = rngOf({ rng: seed | 0 });
  const write = WRITERS[track]();
  let bar = 0;
  return () => write(bar++, rng);
}
