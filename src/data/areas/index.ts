// The areas in the world. The Chapel is in it from the start. The others are loaded by `src/areas` when they are about to be
// needed, and until then there is only a sketch of each: enough to read a save, name a place and find the way.
import { proving } from '../../testing/proving';
import type { AreaDef, AreaPack, AreaSketch, AreaWords } from '../../world/types';
import { ENEMIES } from '../enemies';
import { chapel } from './chapel';
import sketches from './sketches.json';

/** Every loaded area. One that is not here may still be there to go to: ask `sketchOf`. */
export const AREAS: Record<string, AreaDef> = {};
/** By area id, as `AREAS`. */
export const WORDS: Record<string, AreaWords> = {};
/** The areas not loaded yet. The proving ground takes the place of them all. */
const AHEAD: Record<string, AreaSketch> = import.meta.env.VITE_PROVING ? {} : { ...(sketches as Record<string, AreaSketch>) };

/** Puts an area in the world, whole. */
export function enlist({ area, enemies, words }: AreaPack): void {
  AREAS[area.id] = area;
  WORDS[area.id] = words;
  for (const def of enemies) ENEMIES[def.id] = def;
  delete AHEAD[area.id];
}
enlist(chapel);
// Left out of any other build, with its import.
if (import.meta.env.VITE_PROVING) enlist(proving());

/** What is known of an area whether it is loaded or not, and `undefined` if there is no such area. */
export const sketchOf = (id: string): AreaSketch | undefined => (Object.hasOwn(AREAS, id) ? AREAS[id] : Object.hasOwn(AHEAD, id) ? AHEAD[id] : undefined);

/** An area that must be loaded by now. */
export function areaOf(id: string): AreaDef {
  if (!Object.hasOwn(AREAS, id)) throw new Error(`The area ${id} is not loaded. Whoever goes there awaits loadAreas first (src/areas)`);
  return AREAS[id];
}

/** Every area there is, loaded or not, from the top down. */
export const areasInOrder = (): AreaSketch[] => [...Object.values(AREAS), ...Object.values(AHEAD)].sort((a, b) => a.depth - b.depth);
/** Where the way down from an area leads: the next one there is, though it may not be the next one there will be. */
export const areaBelow = (id: string): AreaSketch | null => areasInOrder().find((a) => a.depth > (sketchOf(id)?.depth ?? Infinity)) ?? null;

export const FIRST_AREA = 'chapel';
