import { intentOf, living } from '../enemies';
import { recall, remember, work } from './kit';
import type { Trait } from './trait';

/** It cries the hour: for a `recolour` of nothing, every other Gloam acts a turn sooner. Never sooner than the player can answer. */
export const fanfare: Trait = {
  act(_, enemy, { kind, amount }) {
    if (kind === 'recolour' && amount === 0) remember(enemy, 'called', 1);
  },
  // Once they have all had their turn, or one after it in the list would act without its last count being seen.
  turnStart(turn, enemy) {
    if (!recall(enemy, 'called')) return;
    remember(enemy, 'called', 0);
    const hurried = living(turn.state).filter((e) => e !== enemy && e.countdown > 1);
    if (hurried.length === 0) return;
    work(turn, enemy, 'fanfare');
    for (const other of hurried) {
      other.countdown--;
      turn.events.push(intentOf(other));
    }
  },
};
