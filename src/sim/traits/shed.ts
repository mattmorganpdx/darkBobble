import { neighbours } from '../grid';
import { free } from '../turn';
import type { Trait } from './trait';

/** The wax runs: staggered, it lets go of every orb touching it. What it sheds is its own, so it hurts nothing. */
export const shed: Trait = {
  stagger(turn, enemy) {
    free(turn, [{ humour: null, cells: enemy.cells.flatMap(neighbours) }]);
  },
};
