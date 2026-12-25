// The Drowned Archive, as one chunk.
import { archive as sound } from '../audio/areas/archive';
import { archive as pack } from '../data/areas/archive';
import { archive as theme } from '../render/areas/archive';
import { refile } from '../sim/traits/refile';
import { rewrite } from '../sim/traits/rewrite';
import type { AreaParcel } from './types';

export const parcel: AreaParcel = { pack, theme, sound, traits: { refile, rewrite } };
