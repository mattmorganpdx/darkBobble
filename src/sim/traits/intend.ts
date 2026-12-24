// For traits that have an enemy change its mind.
import { intentOf, scaled } from '../enemies';
import type { Turn } from '../turn';
import type { Enemy, EnemyAction } from '../types';

/** It drops what it was about to do, and means to do this instead. Its pattern goes on from there afterwards. `action` is in the first area's numbers. */
export function intend({ state, events }: Turn, enemy: Enemy, action: EnemyAction): void {
  enemy.intent = scaled(action, state.scale);
  enemy.countdown = action.windup;
  events.push(intentOf(enemy));
}
