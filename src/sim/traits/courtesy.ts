import type { EnemyAction, RiteEffect } from '../types';
import { intend } from './intend';
import type { Trait } from './trait';

/** What it makes of each rite. In the first area's numbers. */
const ANSWERS: Record<RiteEffect['kind'], EnemyAction> = {
  // You put something in your cup, so it does too.
  load: { kind: 'snatch', amount: 1, windup: 2 },
  unbind: { kind: 'grow', amount: 5, windup: 2 },
  still: { kind: 'press', amount: 1, windup: 2 },
  lamplight: { kind: 'shroud', amount: 5, windup: 2 },
  reprieve: { kind: 'press', amount: 1, windup: 2 },
  bolt: { kind: 'strike', amount: 28, windup: 2 },
  ward: { kind: 'petrify', amount: 3, windup: 2 },
  mend: { kind: 'mend', amount: 40, windup: 2 },
  absolve: { kind: 'taint', amount: 3, windup: 2 },
};

/** It copies the last rite you cast, turned about. It shows what it means to do as soon as you have cast it. */
export const courtesy: Trait = {
  cast(turn, enemy, { kind }) {
    intend(turn, enemy, ANSWERS[kind]);
  },
};
