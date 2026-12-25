// The Lightless Throne, as one chunk.
import { throne as sound } from '../audio/areas/throne';
import { throne as pack } from '../data/areas/throne';
import { throne as theme } from '../render/areas/throne';
import { courtesy } from '../sim/traits/courtesy';
import { fanfare } from '../sim/traits/fanfare';
import { guarded } from '../sim/traits/guarded';
import { rival } from '../sim/traits/rival';
import { snuff } from '../sim/traits/snuff';
import type { AreaParcel } from './types';

export const parcel: AreaParcel = { pack, theme, sound, traits: { courtesy, fanfare, guarded, rival, snuff } };
