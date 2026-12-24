// Shared by the tests of the world and the screens.
import type { AreaProgress, GameState } from './types';

/** `GameState.progress` with this much done in one area. */
export const done = (over: Partial<AreaProgress>, area = 'chapel'): GameState['progress'] => ({ [area]: { kindled: [], cleared: [], shortcuts: [], slain: [], opened: [], ...over } });
