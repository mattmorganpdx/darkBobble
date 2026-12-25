// The least there is to know about the Deepwell, for modules that everything else rests on. The rest is in ./deepwell and ./floors.
import { STRETCH } from '../data/tuning-deepwell';
import { progressIn } from './progress';
import type { GameState, WellState } from './types';

/** What a remnant, a message and a chamber's id have in place of an area, in the Deepwell. */
export const WELL = 'deepwell';
export const NO_WELL: WellState = { dug: 0, lit: 0, run: null };

/** Whether there is a Lantern under this floor. The head of the well has none. */
export const hasLantern = (floor: number): boolean => floor > 0 && floor % STRETCH === 0;
/** Whether the player stands at a Lantern in the Deepwell. */
export const atWellLantern = ({ well }: Pick<GameState, 'well'>): boolean => !!well.run && hasLantern(well.run.cleared);

/** The boards come up when the Chandler falls, and stay up when the Vigil turns. */
export const isWellOpen = (state: GameState): boolean => state.cycle > 1 || progressIn(state, 'chapel').slain.includes('chandler');

/** The remnant in the Deepwell, if that is where it is. */
export const wellRemnant = ({ remnant }: GameState): { floor: number; motes: number } | null => (remnant?.area === WELL ? { floor: Number(remnant.node), motes: remnant.motes } : null);
