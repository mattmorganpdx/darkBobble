import { AREAS } from '../data/areas';
import type { GameState, Travelled } from '../world/types';
import { travel } from '../world/run';

/** The shortest walk to a node, one `travel` per step, or `null` if there is no way there yet. */
export function routeTo(game: GameState, target: string): Travelled[] | null {
  const seen = new Set([game.at]);
  const walks: Array<{ state: GameState; steps: Travelled[] }> = [{ state: game, steps: [] }];
  for (const { state, steps } of walks) {
    if (state.at === target) return steps;
    for (const { id } of AREAS[game.area].nodes) {
      if (seen.has(id)) continue;
      const step = travel(state, id);
      if (!step) continue;
      seen.add(id);
      walks.push({ state: step.state, steps: [...steps, step] });
    }
  }
  return null;
}
