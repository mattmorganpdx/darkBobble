import { defOf, living } from '../enemies';
import { distance } from '../grid';
import type { Trait } from './trait';

/** Its `mend` goes to every other Gloam within reach of its aura, besides the one a `mend` always goes to. */
export const sap: Trait = {
  act({ state, events }, enemy, action) {
    // The mending itself, just done.
    const done = events.at(-1);
    if (action.kind !== 'mend' || done?.kind !== 'act') return;
    const reach = defOf(enemy).aura?.reach ?? 0;
    for (const other of living(state)) {
      if (other === enemy || other.id === done.mended?.enemy || !other.cells.some((at) => enemy.cells.some((from) => distance(from, at) <= reach))) continue;
      const amount = Math.min(action.amount, other.maxHealth - other.health);
      if (amount <= 0) continue;
      other.health += amount;
      events.push({ kind: 'act', enemy: enemy.id, action: { ...action }, cells: [], mended: { enemy: other.id, amount, health: other.health } });
    }
  },
};
