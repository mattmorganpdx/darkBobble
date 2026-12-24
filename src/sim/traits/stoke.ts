import { defOf, intentOf, living } from '../enemies';
import { distance } from '../grid';
import { recall, remember, work } from './kit';
import type { Trait } from './trait';

/**
 * The bellows: each time it has acted, every other Gloam inside its aura is a turn nearer to acting. It is done as the
 * turn begins, and never past 1, so that nothing acts without having been seen to be about to.
 */
export const stoke: Trait = {
  act(_, enemy) {
    remember(enemy, 'full', 1);
  },
  turnStart(turn, enemy) {
    if (!recall(enemy, 'full')) return;
    remember(enemy, 'full', 0);
    const reach = defOf(enemy).aura?.reach ?? 0;
    const [mouth] = enemy.cells;
    const stoked = living(turn.state).filter((e) => e !== enemy && e.countdown > 1 && e.cells.some((c) => distance(c, mouth) <= reach));
    if (stoked.length === 0) return;
    work(turn, enemy, 'stoke');
    for (const other of stoked) {
      other.countdown--;
      turn.events.push(intentOf(other));
    }
  },
};
