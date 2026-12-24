// What the sling is holding and what comes next. It only ever offers humours the clot still has.
import { rngOf } from '../core/rng';
import type { Rows } from './grid';
import { HUMOURS, type BattleState, type Humour, type Shot } from './types';

export function humoursIn(rows: Rows): Humour[] {
  const present = new Set(rows.flatMap((row) => row.flatMap((c) => (c?.kind === 'orb' ? [c.humour] : []))));
  return HUMOURS.filter((h) => present.has(h));
}

/** Humours to draw from: those in the clot, or the chamber's own when only stone is left. */
export function choices(state: BattleState): Humour[] {
  const present = humoursIn(state.rows);
  if (present.length > 0) return present;
  return state.humours.length > 0 ? state.humours : [...HUMOURS];
}

function draw(state: BattleState): Shot {
  const rng = rngOf(state);
  if (state.loadout.wildChance > 0 && rng.chance(state.loadout.wildChance)) return { kind: 'wild' };
  return { kind: 'orb', humour: rng.pick(choices(state)) };
}

/** Redraws orbs whose humour has left the clot and tops the queue up to its depth. */
export function refresh(state: BattleState): void {
  const offered = choices(state);
  const keep = (shot: Shot): Shot =>
    shot.kind !== 'orb' || offered.includes(shot.humour) ? shot : { kind: 'orb', humour: rngOf(state).pick(offered) };
  state.loaded = keep(state.loaded);
  state.queue = state.queue.map(keep);
  while (state.queue.length < state.loadout.queueDepth) state.queue.push(draw(state));
}

/** Loads the next shot after one has been fired. */
export function advance(state: BattleState): void {
  state.loaded = state.queue.shift() ?? draw(state);
  refresh(state);
}
