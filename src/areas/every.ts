// Every area at once, for Node: the tests (`setupFiles` in vite.config.ts), the balance bots and the scripts. The game must
// not import it, or every area is in the main chunk again.
import * as archive from './archive';
import * as catacombs from './catacombs';
import * as far from './far';
import * as foundry from './foundry';
import * as gardens from './gardens';
import { enlistCycles } from '../data/cycles';
import { enlistGear } from '../data/far';
import { enlistThings } from '../ui/gear-art';
import { openBook } from '../ui/oath-book';
import { book } from './oaths';
import * as throne from './throne';
import type { AreaParcel } from './types';
import { unpack } from './unpack';

openBook(book);
enlistGear(far.gear);
enlistCycles(far.cycles);
enlistThings(far.things);

/** But for the Chapel. */
export const PARCELS: AreaParcel[] = [catacombs, archive, gardens, foundry, throne].map(({ parcel }) => parcel);

// With the proving ground in the world, it takes their place.
if (!import.meta.env.VITE_PROVING) for (const parcel of PARCELS) unpack(parcel);
