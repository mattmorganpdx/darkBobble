// Loading areas. Each is a chunk of its own, but for the Chapel, which is always there. `src/sim` and `src/world` know
// nothing of this: they read tables, and whoever calls them has seen to it that what they will look for is in them.
//
//   await loadAreas([id]);   // rejects if it cannot be had, and may be called again
//   crossTo(state, id, lantern);
import { AREAS } from '../data/areas';
import type { GameState } from '../world/types';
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

const underWay = new Map<string, Promise<void>>();

export const isLoaded = (id: string): boolean => Object.hasOwn(AREAS, id);

async function fetchArea(id: string): Promise<void> {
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

/** The areas that must be loaded before a state can be shown or played. */
export const areasOf = (state: GameState): string[] => [state.area];
