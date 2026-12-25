// The Vigil turning (GDD §6.4): the last boss is dead, and it all begins again, harder. In the style of ./run.
import { AREAS, FIRST_AREA } from '../data/areas';
import { CYCLES } from '../data/cycles';
import { nodeOf } from './area';
import { counted, keepOath } from './oaths';
import { progressIn } from './progress';
import { restAt } from './run';
import type { AreaNode, Arrived, CycleChange, GameState } from './types';

/** What this cycle is the first to have. None in the first, nor once everything has come. */
export const changeOf = (cycle: number): CycleChange | undefined => CYCLES[cycle - 2];

/** Whether the cycle can be ended from this boss's door: the boss is dead, and there is nothing further down. */
export const canTurn = (state: GameState, node: AreaNode): boolean => AREAS[state.area].last === true && node.kind === 'boss' && progressIn(state).slain.includes(node.boss);

/**
 * Ends the cycle and begins the next, from the last boss's door. Every Lantern is out, every boss and Gloam is back and
 * stronger (`CYCLE_STEP`), locked chests are shut in walls that have moved, and nobody remembers you. The character keeps
 * everything, with what has been counted: motes freed, deaths, turns, wares bought, messages read. So does the remnant,
 * which hangs where it fell. Coming to the first Lantern is a rest.
 */
export function turnVigil(state: GameState): Arrived | null {
  if (state.battle || state.well.run || !canTurn(state, nodeOf(AREAS[state.area], state.at))) return null;
  const area = AREAS[FIRST_AREA];
  const next: GameState = { ...state, cycle: state.cycle + 1, area: area.id, progress: {}, met: {}, lockedChests: [] };
  const { state: kept, news } = keepOath(state, counted(next, { cycles: 1 }));
  return { state: restAt(kept, area.start).state, area, lantern: area.start, isNew: true, oath: news };
}
