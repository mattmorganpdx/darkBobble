import type { Levels } from './types';

export const DEFAULT_LEVELS: Levels = { master: 0.8, sfx: 0.8, music: 0.7 };

/** Gain of each bus with its slider at the top. The effects lead and the music stays under them. */
export const MIX = { sfx: 1.9, music: 0.6 };

/** Orb diameters a second, to time the glass ticks of a bank shot. The renderer's flight speed, unless it says otherwise. */
export const SHOT_SPEED = 30;

/** Notes a single event may turn into, however many orbs it frees. */
export const ARPEGGIO_MAX = 8;
export const SCATTER_MAX = 10;
/** Seconds a fall takes to come down, unless the renderer says otherwise. */
export const FALL_LANDS = 0.6;
export const GRAINS_MAX = 8;
/** Seconds between the notes of a pop. */
export const ARPEGGIO_STEP = 0.055;

/** Effect notes sounding or waiting at once. The music has its own, bounded by how it is written. */
export const SFX_VOICES = 32;
export const MUSIC_VOICES = 32;
/** Seconds in which a cue with the same key counts as the same sound. */
export const REPEAT_GAP = 0.03;
/** The same for perks, which can go off several times in a turn. */
export const PERK_GAP = 0.4;
/** Seconds between the two releases of a twin. */
export const TWIN_GAP = 0.07;

/** Seconds. */
export const FADE_IN = 1.5;
export const FADE_OUT = 2.5;

/** Where the heartbeat starts (two rows of the clot from the end: 0.5 is three, and common at the boss), and its slowest and fastest beat in seconds. */
export const HEARTBEAT = { from: 0.6, slow: 1.25, fast: 0.5 };
