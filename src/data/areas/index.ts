import { proving } from '../../testing/proving';
import type { AreaDef, AreaPack, AreaWords } from '../../world/types';
import { ENEMIES } from '../enemies';
import * as registry from './registry';

export const AREAS: Record<string, AreaDef> = {};
/** By area id. */
export const WORDS: Record<string, AreaWords> = {};

/** Puts an area in the world. The registered ones are in it from the start. */
export function enlist({ area, enemies, words }: AreaPack): void {
  AREAS[area.id] = area;
  WORDS[area.id] = words;
  for (const def of enemies) ENEMIES[def.id] = def;
}
// The proving ground takes the place of everything below the Chapel. It is left out of any other build, with its import.
for (const pack of import.meta.env.VITE_PROVING ? [registry.chapel, proving()] : Object.values(registry)) enlist(pack);

/** From the top down. */
export const areasInOrder = (): AreaDef[] => Object.values(AREAS).sort((a, b) => a.depth - b.depth);
/** Where the way down from an area leads: the next one there is, though it may not be the next one there will be. */
export const areaBelow = (id: string): AreaDef | null => areasInOrder().find((a) => a.depth > (AREAS[id]?.depth ?? Infinity)) ?? null;

export const FIRST_AREA = 'chapel';
