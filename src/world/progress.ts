// How far the player has come in each area. It is kept by area, so that going to another and back forgets nothing.
import type { AreaNode, AreaProgress, GameState } from './types';

const NONE: AreaProgress = { kindled: [], cleared: [], shortcuts: [], slain: [], opened: [] };

type Run = Pick<GameState, 'area' | 'progress'>;

/** In an area, or in the one the player is in. Nothing at all in one they have not come to. */
export const progressIn = ({ area, progress }: Run, of: string = area): AreaProgress => (Object.hasOwn(progress, of) ? progress[of] : NONE);

/** The save's `progress` with some of one area's changed: the one the player is in, unless told. */
export const withProgress = (state: Run, change: Partial<AreaProgress>, of: string = state.area): GameState['progress'] => ({
  ...state.progress,
  [of]: { ...progressIn(state, of), ...change },
});

export const isCleared = (state: Run, { id }: Pick<AreaNode, 'id'>): boolean => progressIn(state).cleared.includes(id);
export const isKindled = (state: Run, { id }: Pick<AreaNode, 'id'>): boolean => progressIn(state).kindled.includes(id);
