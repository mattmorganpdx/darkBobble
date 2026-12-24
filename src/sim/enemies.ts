// Enemy records: making them from data, and reading what they are and what they mean to do.
import { ENEMIES } from '../data/enemies';
import { shapeCells } from './grid';
import type { BattleEvent, BattleState, CellRef, Enemy, EnemyAction, EnemyDef } from './types';

export function defOf({ def }: Pick<Enemy, 'def'>): EnemyDef {
  const found = ENEMIES[def];
  if (!found) throw new Error(`No such enemy as ${def}`);
  return found;
}

export const isRooted = (enemy: Enemy): boolean => defOf(enemy).rooted;
export const living = (state: BattleState): Enemy[] => state.enemies.filter((e) => e.health > 0);

function patternOf(enemy: Enemy): EnemyAction[] {
  const { pattern, phases = [] } = defOf(enemy);
  return enemy.phase === 0 ? pattern : phases[enemy.phase - 1].pattern;
}

/** Makes up its mind: the action at `step` of its pattern, and the wait before it. */
export function choose(enemy: Enemy, step: number): void {
  const pattern = patternOf(enemy);
  enemy.step = step % pattern.length;
  enemy.intent = { ...pattern[enemy.step] };
  enemy.countdown = enemy.intent.windup;
}

export function newEnemy(id: number, def: string, at: CellRef): Enemy {
  const { health, shape, pattern } = defOf({ def });
  const enemy: Enemy = { id, def, cells: shapeCells(at, shape), health, maxHealth: health, step: 0, phase: 0, countdown: 0, intent: pattern[0], staggered: false };
  choose(enemy, 0);
  return enemy;
}

export const intentOf = (enemy: Enemy): BattleEvent => ({ kind: 'intent', enemy: enemy.id, intent: { ...enemy.intent }, countdown: enemy.countdown });
