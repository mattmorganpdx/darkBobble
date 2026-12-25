// The Foundry of Bells, as one chunk.
import { foundry as sound } from '../audio/areas/foundry';
import { foundry as pack } from '../data/areas/foundry';
import { foundry as theme } from '../render/areas/foundry';
import { pour } from '../sim/traits/pour';
import { stoke } from '../sim/traits/stoke';
import { toll } from '../sim/traits/toll';
import type { AreaParcel } from './types';

export const parcel: AreaParcel = { pack, theme, sound, traits: { pour, stoke, toll } };
