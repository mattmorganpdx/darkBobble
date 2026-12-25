// Where the rest of the game finds what is said and shown of oaths, once `src/areas` has loaded it.
import { enlistFigures } from '../render/areas';
import type { book } from '../areas/oaths';
import { enlistThings } from './gear-art';

export type OathBook = typeof book;

let opened: OathBook | null = null;
export const isBookOpen = (): boolean => opened !== null;

export function openBook(it: OathBook): void {
  enlistThings(it.things);
  enlistFigures(it.figures);
  opened = it;
}

/** For whoever has seen to it that it is loaded: `areasOf` asks for it once an oath has been sworn. */
export function oathBook(): OathBook {
  if (!opened) throw new Error('The book of oaths is not loaded. Whoever opens it awaits loadAreas first (src/areas)');
  return opened;
}
