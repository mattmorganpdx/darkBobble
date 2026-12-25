import type { AreaSound } from '../audio/types';
import type { AreaTheme } from '../render/areas';
import type { TraitId } from '../sim/traits';
import type { Trait } from '../sim/traits/trait';
import type { AreaPack } from '../world/types';

/** Everything that is one area's and nobody else's: what one chunk holds. */
export interface AreaParcel {
  pack: AreaPack;
  /** Without them it looks and sounds like the Chapel. */
  theme?: AreaTheme;
  sound?: AreaSound;
  /** The traits its enemies have, but for the Chapel's. */
  traits?: Partial<Record<TraitId, Trait>>;
}
