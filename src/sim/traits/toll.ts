import { choose, intentOf } from '../enemies';
import { cellKey, neighbours } from '../grid';
import { STAGGER_FACTOR } from '../tuning';
import type { Turn } from '../turn';
import type { BattleEvent, CellRef, Enemy } from '../types';
import { work } from './kit';
import type { Trait } from './trait';

type Act = Extract<BattleEvent, { kind: 'act' }>;

/** It hangs under the rest, and is the last cell of the bell's shape. */
const clapperOf = (enemy: Enemy): CellRef => enemy.cells[enemy.cells.length - 1];

/** Whether anything went free beside the clapper this turn. */
function isMuffled({ events }: Turn, enemy: Enemy): boolean {
  const beside = new Set(neighbours(clapperOf(enemy)).map(cellKey));
  return events.some((e) => e.kind === 'pop' && e.cells.some((at) => beside.has(cellKey(at))));
}

/**
 * The Bell That Eats. No blow staggers it, however hard (its poise is out of reach), but an orb freed beside its clapper
 * does, on the turn before it acts. Its clapper is seen to draw back when a toll is that near. When it mends it swallows
 * the lowest row of the clot first, and the action's `amount` is for each orb of it.
 */
export const toll: Trait = {
  hurt(turn, enemy, hits) {
    if (enemy.staggered || enemy.countdown !== 1 || !isMuffled(turn, enemy)) return hits;
    enemy.staggered = true;
    turn.events.push({ kind: 'stagger', enemy: enemy.id });
    turn.due.push({ on: 'parry', enemy: enemy.id });
    choose(turn.state, enemy, enemy.step + 1);
    turn.events.push(intentOf(enemy));
    return hits.map((hit) => ({ ...hit, amount: hit.amount * STAGGER_FACTOR }));
  },
  act(turn, enemy, action) {
    if (action.kind !== 'mend') return;
    const { state, events } = turn;
    // Not what was lost or left in the clot: that is the player's.
    const food = state.rows.flatMap((cells, row) => cells.flatMap((cell, col) => (cell && cell.kind !== 'enemy' && cell.kind !== 'relic' ? [{ at: { row, col }, cell: null }] : [])));
    const eaten = food.filter(({ at }) => at.row === food[food.length - 1].at.row);
    // It eats and then it mends, so what has been said of the mending waits until after.
    const told = events.pop() as Act;
    work(turn, enemy, 'toll', eaten);
    // One orb's worth has been given already.
    const more = Math.min(action.amount * Math.max(0, eaten.length - 1), enemy.maxHealth - enemy.health);
    enemy.health += more;
    events.push({ ...told, mended: { enemy: enemy.id, amount: (told.mended?.amount ?? 0) + more, health: enemy.health } });
  },
  turnStart(turn, enemy) {
    if (enemy.intent.kind === 'strike' && enemy.countdown === 1) work(turn, enemy, 'toll');
  },
};
