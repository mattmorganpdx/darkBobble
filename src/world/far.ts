// Who has to do with the far end of the game, for the shell to know whether its gear must be loaded.
import { FAR_IDS } from '../data/far';
import type { GameState } from './types';

/** Whether any of it is for sale, may be found, or is owned. */
export function needsFar({ cycle, well, character }: Pick<GameState, 'cycle' | 'well' | 'character'>): boolean {
  const { sling, slings, rites, charms, inventory } = character;
  return (
    cycle > 1 ||
    well.run !== null ||
    inventory.lees > 0 ||
    [sling, ...slings].some(({ id, infused }) => infused !== undefined || FAR_IDS.slings.includes(id)) ||
    rites.some((id) => FAR_IDS.rites.includes(id)) ||
    charms.some((id) => FAR_IDS.charms.includes(id))
  );
}
