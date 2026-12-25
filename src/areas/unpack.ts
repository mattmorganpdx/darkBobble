import { enlistSound } from '../audio/tracks';
import { enlist } from '../data/areas';
import { enlistTheme } from '../render/areas';
import { enlistTraits } from '../sim/traits';
import type { AreaParcel } from './types';

/** Puts everything of an area in its place, all at once: nobody can see an area half there. */
export function unpack({ pack, theme, sound, traits }: AreaParcel): void {
  if (traits) enlistTraits(traits);
  if (theme) enlistTheme(pack.area.theme, theme);
  if (sound) enlistSound(pack.area.theme, sound);
  enlist(pack);
}
