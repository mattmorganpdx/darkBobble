// The Moth Gardens, as one chunk.
import { gardens as sound } from '../audio/areas/gardens';
import { gardens as pack } from '../data/areas/gardens';
import { gardens as theme } from '../render/areas/gardens';
import { brood } from '../sim/traits/brood';
import { dust } from '../sim/traits/dust';
import { sap } from '../sim/traits/sap';
import type { AreaParcel } from './types';

export const parcel: AreaParcel = { pack, theme, sound, traits: { brood, dust, sap } };
