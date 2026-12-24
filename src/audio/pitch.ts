import { COLS, HUMOURS, type CellRef, type Humour, cellCentre } from '../sim/types';

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/**
 * D natural minor, as pitch classes. The effects and every track share it (the lantern's F major is the same seven
 * notes), so a pop is in tune with whatever is playing.
 */
export const MODE: readonly number[] = [0, 2, 4, 5, 7, 9, 10];
export const inMode = (midi: number): boolean => MODE.includes(((midi % 12) + 12) % 12);

/** D minor pentatonic from A4: any two of these sound well together, however pops overlap. */
const STEPS = [9, 12, 14, 17, 19] as const;
/** The nth glass pitch. 0 is A4. */
export function glassPitch(n: number): number {
  const octave = Math.floor(n / STEPS.length);
  return 60 + STEPS[n - octave * STEPS.length] + 12 * octave;
}

/** Where each humour's chime run starts. */
export const HUMOUR_STEP: Record<Humour, number> = { tide: 0, dusk: 1, ember: 2, moss: 3, gilt: 4, bone: 5 };
export const humourPitch = (humour: Humour | null): number => glassPitch(humour ? HUMOUR_STEP[humour] : HUMOUR_STEP.ember);
export const HIGHEST_GLASS = glassPitch(HUMOURS.length - 1 + 7);

/** Column to stereo, never far: many phones have one speaker, and headphones should not have a sound in one ear only. */
export const panOfX = (x: number): number => Math.max(-0.5, Math.min(0.5, x / COLS - 0.5));
export const panOf = (at: CellRef): number => panOfX(cellCentre(at.row, at.col).x);

/** Each pitch class at its lowest from `low` up, in order. A fixed `low` keeps chords near each other as they change. */
export function voicing(classes: readonly number[], low: number): number[] {
  return classes.map((pc) => low + ((((pc - low) % 12) + 12) % 12)).sort((a, b) => a - b);
}
