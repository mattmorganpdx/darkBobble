// Loading areas. Each is a chunk of its own, but for the Chapel, which is always there. `src/sim` and `src/world` know
// nothing of this: they read tables, and whoever calls them has seen to it that what they will look for is in them.
//
//   await loadAreas([id]);   // rejects if it cannot be had, and may be called again
//   crossTo(state, id, lantern);
import { AREAS } from '../data/areas';
import { enlistCycles } from '../data/cycles';
import { enlistGear } from '../data/far';
import { enlistThings } from '../ui/gear-art';
import type * as Field from '../ui/chamber';
import { isBookOpen, openBook } from '../ui/oath-book';
import type * as OptionsSheets from '../ui/options';
import type * as WellFlow from '../ui/well-flow';
import { areasBelow } from '../world/draws';
import { needsFar } from '../world/far';
import { atWellLantern, WELL } from '../world/place';
import type { GameState } from '../world/types';
import type * as FarEnd from './far';
import type { AreaParcel } from './types';
import { unpack } from './unpack';

/** Every area but the Chapel. One line for each, under its number, so that areas can be added side by side. */
const PARCELS: Record<string, () => Promise<{ parcel: AreaParcel }>> = {
  // 2. The Tallow Catacombs
  catacombs: () => import('./catacombs'),
  // 3. The Drowned Archive
  archive: () => import('./archive'),
  // 4. The Moth Gardens
  gardens: () => import('./gardens'),
  // 5. The Foundry of Bells
  foundry: () => import('./foundry'),
  // 6. The Lightless Throne
  throne: () => import('./throne'),
};

/** No area, but it is loaded as one: what is said and shown of oaths. */
export const OATH_BOOK = 'oaths';

/** No area either: the options, and the backup of the save. */
export const OPTIONS = 'options';
let sheets: typeof OptionsSheets | null = null;
/** The options' sheets. `OPTIONS` must have been loaded. */
export function theOptions(): typeof OptionsSheets {
  if (!sheets) throw new Error('The options are not loaded. Whoever opens them awaits loadAreas first');
  return sheets;
}

/** Nor is this: the gear of the far end of the game, and the screens that only it has (./far.ts). */
export const FAR = 'far';
let far: typeof FarEnd | null = null;
/** Its screens. `FAR` must have been loaded. */
export function theFar(): typeof FarEnd {
  if (!far) throw new Error('The far end is not loaded. Whoever goes there awaits loadAreas first');
  return far;
}

/** No area either: the field a chamber is played on, with all that draws it. The title does not wait for it. */
export const FIELD = 'field';
let field: typeof Field | null = null;
/** The chamber's screen. `FIELD` must have been loaded. */
export function theField(): typeof Field {
  if (!field) throw new Error('The field is not loaded. Whoever goes into a chamber awaits loadAreas first');
  return field;
}

const underWay = new Map<string, Promise<void>>();

/** The Deepwell is no area, but it is a chunk of its own, and is asked for by `WELL` in the same way. */
let well: typeof WellFlow | null = null;
/** The Deepwell's flow and screens. `WELL` must have been loaded. */
export function theWell(): typeof WellFlow {
  if (!well) throw new Error('The Deepwell is not loaded. Whoever goes there awaits loadAreas first');
  return well;
}

export const isLoaded = (id: string): boolean => (id === WELL ? well !== null : id === OPTIONS ? sheets !== null : id === FAR ? far !== null : id === FIELD ? field !== null : id === OATH_BOOK ? isBookOpen() : Object.hasOwn(AREAS, id));

async function fetchArea(id: string): Promise<void> {
  if (id === WELL) return void (well = await import('../ui/well-flow'));
  if (id === OPTIONS) return void (sheets = await import('../ui/options'));
  if (id === FIELD) return void (field = await import('../ui/chamber'));
  if (id === OATH_BOOK) return openBook((await import('./oaths')).book);
  if (id === FAR) {
    const end = await import('./far');
    enlistGear(end.gear);
    enlistCycles(end.cycles);
    enlistThings(end.things);
    return void (far = end);
  }
  if (!Object.hasOwn(PARCELS, id)) throw new Error(`There is no area ${id}`);
  const { parcel } = await PARCELS[id]();
  unpack(parcel);
}

function loadArea(id: string): Promise<void> {
  if (isLoaded(id)) return Promise.resolve();
  let loading = underWay.get(id);
  // Forgotten once it is over, so that one that failed can be asked for again.
  if (!loading) underWay.set(id, (loading = fetchArea(id).finally(() => underWay.delete(id))));
  return loading;
}

/** Resolves once all of these are in the world. Rejects if any cannot be had: the others are still there. */
export async function loadAreas(ids: string[]): Promise<void> {
  await Promise.all(ids.map(loadArea));
}

/** Loads areas that will soon be wanted. If that fails, it fails again when they are, and is told of then. */
export const expectAreas = (ids: string[]): void => void loadAreas(ids).catch(() => {});

/** The areas that must be loaded before a state can be shown or played. A Lantern in the Deepwell can be sat at without what lies under it. */
export const areasOf = (state: GameState): string[] => [...new Set([state.area, ...(state.well.run ? [WELL] : []), ...(state.well.run || state.battle ? [FIELD] : []), ...(needsFar(state) ? [FAR] : []), ...(Object.keys(state.character.oaths).length > 0 ? [OATH_BOOK] : []), ...(atWellLantern(state) && !state.battle ? [] : areasBelow(state))])];
