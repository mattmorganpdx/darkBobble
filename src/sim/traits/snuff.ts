import { work } from './kit';
import type { Trait } from './trait';

/** Whenever it brings fog, it puts out the aim guide as well, until the next shot is thrown. */
export const snuff: Trait = {
  act(turn, enemy, { kind }) {
    if (kind !== 'shroud') return;
    turn.state.snuffed = true;
    work(turn, enemy, 'snuff');
  },
};
