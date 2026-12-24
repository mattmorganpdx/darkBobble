import { living } from '../enemies';
import { SUMMON_LIMIT } from '../tuning';
import { raiseShield } from './kit';
import type { Trait } from './trait';

/** Nothing but the drop harms it while it has as many others about it as it can call. Kill one, and it is open again from the next shot. */
export const brood: Trait = {
  turnStart(turn, enemy) {
    if (living(turn.state).length > SUMMON_LIMIT) return raiseShield(turn, enemy);
    if (!enemy.shielded) return;
    delete enemy.shielded;
    turn.events.push({ kind: 'shield', enemy: enemy.id, up: false });
  },
};
