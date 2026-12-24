// The audio module's contract. The app talks to `AudioApi`; everything below it is how the pure files (what to play)
// hand over to the Web Audio files (how it sounds).

import type { ActionKind, BattleEvent, ShotKind } from '../sim/types';

export const UI_CUES = [
  'tap',
  'confirm',
  'back',
  'deny',
  'level-up',
  'lantern',
  'travel',
  'reclaim',
  'equip',
  'unequip',
  'buy',
  'sell',
  'reinforce',
  'unlock',
  'origin',
] as const;
export type UiCue = (typeof UI_CUES)[number];

/** The tracks that belong to no area. */
export const COMMON_TRACKS = ['title', 'lantern', 'merchant', 'smith', 'death', 'victory'] as const;
export type CommonTrack = (typeof COMMON_TRACKS)[number];
/** What an area's music is for: walking and ordinary chambers, or its boss. */
export type Mood = 'explore' | 'boss';
/** One of the common ones, or an area's: `<area id>`, and `<area id>-boss`. `TRACKS` in ./tracks has them all. */
export type Track = CommonTrack | (string & {});

/** Each 0 to 1, as on a slider. */
export interface Levels {
  master: number;
  sfx: number;
  music: number;
}

export interface AudioApi {
  /** Call from every user gesture: creates or resumes the AudioContext. Nothing makes a sound before the first one. */
  unlock(): void;
  /**
   * Plays one event. Call it at the moment the renderer shows it. For `end`, call it before changing the music: while
   * a boss's track plays, a win gets the full VIGIL KEPT instead of the short one. `lands` is how many seconds from now
   * the orbs of a `fall` come down on screen, for its boom.
   */
  battle(event: BattleEvent, lands?: number): void;
  /** `plus` is for `reinforce`: what the sling has become, 1 to 10. +5 and +10 are grander. Without it, it sounds as +1. */
  ui(cue: UiCue, plus?: number): void;
  /** How the sling in hand throws (`loadout.sling.shot`), for the sound of a release. Call it as a chamber opens. Plain until then. */
  setSling(shot: ShotKind): void;
  /** What each equipped rite costs (`loadout.rites`), so that charge can tick as one comes within reach. Call it as a chamber opens. */
  setRites(costs: readonly number[]): void;
  /** A faint tone while aiming, tenser toward the walls. Radians from straight up; null stops it. */
  aim(angle: number | null): void;
  /** How near the clot is to the vigil line, 0 to 1. With two rows left it beats like a heart, faster as it rises. */
  danger(level: number): void;
  /** Who is in the chamber, by index (`BattleState.enemies[i].def`), for those with sounds of their own. Call it as a chamber opens. */
  setFoes(defs: readonly string[]): void;
  /**
   * Crossfades to a track; null fades to silence. Asking for the one already playing changes nothing. With a mood, the first
   * is an area's theme id, and one with no music of its own has the Chapel's.
   */
  music(track: Track | null): void;
  music(area: string, mood: Mood): void;
  setLevels(levels: Levels): void;
  /** Page hidden. */
  suspend(): void;
  /** Page shown. */
  resume(): void;
}

export type VoiceName =
  | 'glass'
  | 'tick'
  | 'mote'
  | 'bell'
  | 'cracked'
  | 'anvil'
  | 'thud'
  | 'whoosh'
  | 'creak'
  | 'grind'
  | 'flame'
  | 'bubble'
  | 'choir'
  | 'warm'
  | 'drone'
  | 'pluck'
  | 'stroke';

/** One sound to make. */
export interface Note {
  voice: VoiceName;
  /** Seconds after the cue, or the bar, begins. */
  at: number;
  /** Seconds until it is silent, not counting the hall. */
  length: number;
  /** Peak, 0 to 1. */
  gain: number;
  /** Pitch, or for the voices made of noise the middle of their band. */
  midi: number;
  /** Pitch it slides to. */
  to?: number;
  /** -1 left to 1 right. */
  pan?: number;
  /** Share sent to the hall reverb, 0 to 1. */
  wet?: number;
}

export interface Duck {
  /** What is left of everything else, 0 to 1. */
  depth: number;
  /** Seconds. */
  hold: number;
  release: number;
}

export interface Cue {
  /** The same key again within a few ms is not played twice. */
  key: string;
  /** Seconds, in place of those few ms. */
  gap?: number;
  notes: Note[];
  /** Higher keeps its voices when there are too many. */
  priority: 0 | 1 | 2 | 3;
  /** Pushes everything but this cue down. */
  duck?: Duck;
}

export interface Bar {
  seconds: number;
  notes: Note[];
}

export type Chord = 'Dm' | 'Edim' | 'F' | 'Gm' | 'Am' | 'Bb' | 'C';

/** Pitches are midi numbers, and must be in `MODE` (./pitch.ts): the sounds of the glass are, and the music plays under them. */
export interface Drone {
  midi: number;
  gain: number;
}

/** A melody of four bars: which bar, how far into it from 0 to 1, and the pitch. */
export type Melody = ReadonlyArray<readonly [bar: number, at: number, midi: number]>;

/** An area's music for walking and for ordinary chambers: a drone, a chord that comes and goes, and notes far off. */
export interface ExploreScore {
  /** Of one bar. */
  seconds: number;
  drones: Drone[];
  first: Chord;
  /** Where each chord may go, in place of the usual ways. Repeats make a way more likely. */
  wander?: Partial<Record<Chord, readonly Chord[]>>;
  /** A chord held over the bar, from `low` up, a note every `spread` seconds. `rest` is the chance of a bar without it. */
  pad: { voice: VoiceName; low: number; spread: number; gain: number; rest: number };
  /** Single notes of the chord, from each of `lows` up: `slots` places in the bar, `every` seconds apart, each with this `chance` of one. */
  rings: { voice: VoiceName; lows: number[]; slots: number; every: number; chance: number; length: number; gain: number; more: number };
  /** One low note every few bars: first in bar `first`, then after `least` more, or up to `spare` later. */
  toll?: { voice: VoiceName; midi: number; gain: number; length: number; first: number; least: number; spare: number; /** The rest of it, if it is more than one note: seconds after the first. */ then?: Array<{ at: number; midi: number }> };
  /** Of what is usually sent to the hall, how much is. 1 if left out, and near 0 for somewhere close and dry. */
  hall?: number;
  /** Noises of the place, each with a `chance` in every bar, somewhere in it. */
  noises?: Array<{ note: Omit<Note, 'at'>; chance: number }>;
  /** Some of a tune, half remembered: in a bar, with this `chance`, all that one of its bars has. */
  scraps?: { melody: Melody; voice: VoiceName; chance: number; length: number; gain: number };
  tune?: Tune;
}

/** A melody, sung through line by line, with a `rest` of so many bars after each. While it is sung, the chords are its own. */
export interface Tune {
  voice: VoiceName;
  gain: number;
  /** Seconds to a step, and what each note rings on for after its time. */
  step: number;
  ring: number;
  rest: number;
  /** Lines of bars: a chord, and notes as `[step, steps long, midi]`. */
  lines: ReadonlyArray<ReadonlyArray<{ chord: Chord; notes: ReadonlyArray<readonly [at: number, long: number, midi: number]> }>>;
}

/** A boss's music: a pulse, strings over it, voices, a bell. The layers come and go over sixteen bars of four beats. */
export interface BossScore {
  /** Seconds. */
  beat: number;
  /** As for `ExploreScore`. */
  hall?: number;
  drones: Drone[];
  /** Four chords each, one to a bar. */
  phrases: readonly (readonly Chord[])[];
  /** Beats struck in a bar, and in the last of every four. */
  pulse: { voice: VoiceName; midi: number; to?: number; heavy: number; light: number; length: number; beats: readonly number[]; turn: readonly number[] };
  /** Eight eighths, as steps of the chord: 0 root, 1 third, 2 fifth, 3 the root above, null a rest. From `low` up. */
  strings: { voice: VoiceName; low: number; heavy: number; light: number; length: number; figures: readonly (readonly (number | null)[])[] };
  /** From `low` up, and from `high` in the last of the four sections. */
  pad: { voice: VoiceName; low: number; high: number; gain: number };
  /** On the first of every four bars. Then now and then one of the chord, from `low` up. */
  bell: { voice: VoiceName; midi: number; gain: number; low: number; chance: number; soft: number };
  /** A melody for each of `phrases`, which then come round in order. It rests while the strings do. */
  tunes?: { voice: VoiceName; length: number; gain: number; of: readonly Melody[] };
}

/** Sounds one enemy makes in place of the usual ones. Gains and lengths as in ./battle-cues.ts, and pitches in `MODE`. */
export interface FoeCues {
  acts?: Partial<Record<ActionKind, Note[]>>;
  hurt?: Note[];
  stagger?: Note[];
  phase?: Note[];
  slain?: Note[];
  /** When a trait of its own is at work. */
  trait?: Note[];
}

/** What an area sounds like (`src/audio/areas/<id>.ts`). */
export interface AreaSound {
  explore: ExploreScore;
  boss: BossScore;
  /** By enemy def id. */
  foes?: Record<string, FoeCues>;
}
