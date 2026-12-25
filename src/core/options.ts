// What the player has chosen about how the game is shown, heard and touched. Kept apart from the save, and the sim knows
// nothing of it. Pure: `src/ui/storage.ts` keeps it, and `src/ui/apply.ts` makes it so.
import { DEFAULT_LEVELS } from '../audio/tuning';
import type { Levels } from '../audio/types';

export const MOTIONS = ['auto', 'less', 'all'] as const;
export type Motion = (typeof MOTIONS)[number];

/** How finely the field is drawn. `auto` is as finely as the phone keeps up with (`src/render/quality.ts`). */
export const QUALITIES = ['auto', 'high', 'low'] as const;
export type Quality = (typeof QUALITIES)[number];

/** How fast the sling turns under a fine aim or a held key, as a multiple. */
export const TURN_SPEED = { least: 0.5, most: 2 };

export interface Options {
  levels: Levels;
  vibration: boolean;
  /** `auto` is whatever the device asks for. */
  motion: Motion;
  quality: Quality;
  /** Events are played back faster. */
  quick: boolean;
  /** A drag from anywhere turns the sling from where it was, instead of pointing it at the finger. */
  fineAim: boolean;
  turnSpeed: number;
  /** Letting go keeps the aim, and a tap fires it. */
  confirmFire: boolean;
  leftHanded: boolean;
  boldOrbs: boolean;
  bigSigils: boolean;
  largeText: boolean;
  keepAwake: boolean;
  /** The keys have been shown beside a chamber. */
  keysShown: boolean;
}

export const DEFAULT_OPTIONS: Options = {
  levels: DEFAULT_LEVELS,
  vibration: true,
  motion: 'auto',
  quality: 'auto',
  quick: false,
  fineAim: false,
  turnSpeed: 1,
  confirmFire: false,
  leftHanded: false,
  boldOrbs: false,
  bigSigils: false,
  largeText: false,
  keepAwake: true,
  keysShown: false,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isWithin = (v: unknown, least: number, most: number): v is number => typeof v === 'number' && v >= least && v <= most;

/** From whatever was stored, by this build or another. What is missing or makes no sense is as it was at first. */
export function readOptions(raw: unknown): Options {
  const from = isRecord(raw) ? raw : {};
  const options: Options = { ...DEFAULT_OPTIONS, levels: { ...DEFAULT_LEVELS } };
  const kept = options as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(DEFAULT_OPTIONS)) if (typeof value === 'boolean' && typeof from[key] === 'boolean') kept[key] = from[key];
  if (MOTIONS.includes(from.motion as Motion)) options.motion = from.motion as Motion;
  if (QUALITIES.includes(from.quality as Quality)) options.quality = from.quality as Quality;
  if (isWithin(from.turnSpeed, TURN_SPEED.least, TURN_SPEED.most)) options.turnSpeed = from.turnSpeed;
  const levels = isRecord(from.levels) ? from.levels : {};
  for (const key of Object.keys(options.levels) as Array<keyof Levels>) {
    const level = levels[key];
    if (isWithin(level, 0, 1)) options.levels[key] = level;
  }
  return options;
}
