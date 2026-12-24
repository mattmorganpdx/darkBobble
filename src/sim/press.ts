// Where the view sits on the clot, and the Press (GDD §3.3).
import { lowestRow } from './grid';
import { REST_ROW, type BattleEvent, type BattleState } from './types';

/** The highest `scroll` allowed: any more and the lowest orb would hang above its resting row. */
export const restingScroll = (state: BattleState): number => Math.max(0, lowestRow(state.rows) - REST_ROW) - state.pressed;

function moveView(state: BattleState, by: number, reason: 'settle' | 'press' | 'pushback', events: BattleEvent[]): void {
  state.scroll -= by;
  events.push({ kind: 'scroll', by, scroll: state.scroll, reason });
}

/** Brings the lowest orb back down to its resting row. */
export function settle(state: BattleState, events: BattleEvent[]): void {
  if (lowestRow(state.rows) < 0) return;
  const slack = state.scroll - restingScroll(state);
  if (slack > 0) moveView(state, slack, 'settle', events);
}

/** Sinks the clot toward the vigil line. */
export function pressDown(state: BattleState, rows: number, events: BattleEvent[]): void {
  state.pressed += rows;
  moveView(state, rows, 'press', events);
}

/** Takes back up to this many rows of the Press. False if there was nothing to take back. */
export function pushBack(state: BattleState, most: number, events: BattleEvent[]): boolean {
  const rows = Math.min(most, state.pressed);
  if (rows <= 0) return false;
  state.pressed -= rows;
  moveView(state, -rows, 'pushback', events);
  return true;
}
