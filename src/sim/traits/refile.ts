import { rngOf } from '../../core/rng';
import { choices } from '../queue';
import { HUMOURS, type Shot } from '../types';
import { work } from './kit';
import type { Trait } from './trait';

/** What has no humour comes before all that has. */
const place = (shot: Shot): number => (shot.kind === 'orb' ? HUMOURS.indexOf(shot.humour) : -1);

/**
 * The Indexer's, for its `recolour` of 0. It adds one orb to those waiting, puts them all in the order of `HUMOURS`, and
 * keeps the last. So Bone, which it is weak to, is what it keeps when it can.
 */
export const refile: Trait = {
  act(turn, enemy, { kind, amount }) {
    if (kind !== 'recolour' || amount > 0) return;
    const { state } = turn;
    const drawn: Shot = { kind: 'orb', humour: rngOf(state).pick(choices(state)) };
    state.queue = [...state.queue, drawn].sort((a, b) => place(a) - place(b)).slice(0, -1);
    work(turn, enemy, 'refile');
  },
};
