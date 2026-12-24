import { poiseOf } from '../combat';
import { auraOn, defOf, scaled } from '../enemies';
import { wound } from '../perks';
import { recall, remember, work } from './kit';
import type { Trait } from './trait';

/** It parries you. A blow on the turn before it acts either staggers it or is turned aside, and then it strikes once more than it meant to. */
export const guarded: Trait = {
  hurt(turn, enemy, hits) {
    const isMine = hits.some((h) => h.source !== 'perk');
    if (enemy.countdown !== 1 || !isMine || hits.reduce((sum, h) => sum + h.amount, 0) >= poiseOf(turn.state, enemy)) return hits;
    remember(enemy, 'answer', 1);
    work(turn, enemy, 'guarded');
    return [];
  },
  // The answer waits for the Gloam's turn: a goal met by the same shot is met before it.
  act(turn, enemy) {
    const { state, events } = turn;
    const blow = defOf(enemy).pattern.find((a) => a.kind === 'strike');
    if (!recall(enemy, 'answer') || !blow || state.player.health <= 0) return;
    remember(enemy, 'answer', 0);
    const action = scaled(blow, state.scale);
    events.push({ kind: 'act', enemy: enemy.id, action, cells: [] });
    wound(turn, Math.round(action.amount * auraOn(state, enemy).harm), enemy.id);
  },
  // A rite may have stopped it from answering.
  turnStart(_, enemy) {
    if (recall(enemy, 'answer')) remember(enemy, 'answer', 0);
  },
};
