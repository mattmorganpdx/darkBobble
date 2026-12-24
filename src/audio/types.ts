// The audio module's contract. The app talks to `AudioApi`; everything below it is how the pure files (what to play)
// hand over to the Web Audio files (how it sounds).

import type { BattleEvent, ShotKind } from '../sim/types';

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

export const TRACKS = ['title', 'lantern', 'merchant', 'smith', 'chapel', 'chapel-boss', 'death', 'victory'] as const;
export type Track = (typeof TRACKS)[number];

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
   * `chapel-boss` plays, a win gets the full VIGIL KEPT instead of the short one. `lands` is how many seconds from now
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
  /** Crossfades to a track; null fades to silence. Asking for the one already playing changes nothing. */
  music(track: Track | null): void;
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
