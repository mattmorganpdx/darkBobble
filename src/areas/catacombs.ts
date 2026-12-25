// The Tallow Catacombs, as one chunk.
import { catacombs as sound } from '../audio/areas/catacombs';
import { catacombs as pack } from '../data/areas/catacombs';
import { catacombs as theme } from '../render/areas/catacombs';
import { twinned } from '../sim/traits/twinned';
import type { AreaParcel } from './types';

export const parcel: AreaParcel = { pack, theme, sound, traits: { twinned } };
