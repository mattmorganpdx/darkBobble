// Enemy records: making them from data, and reading what they are and what they mean to do.
import { ENEMIES } from '../data/enemies';
import { distance, shapeCells } from './grid';
import { NO_SCALE } from './tuning';
import type { BattleEvent, BattleState, CellRef, Enemy, EnemyAction, EnemyDef, FightRules, Scale } from './types';

export function defOf({ def }: Pick<Enemy, 'def'>): EnemyDef {
  const found = ENEMIES[def];
  if (!found) throw new Error(`No such enemy as ${def}`);
  return found;
}

export const isRooted = (enemy: Enemy): boolean => defOf(enemy).rooted;
/** Whether it has drawn in where nothing reaches it. Of anything with a def and a countdown, so that the renderer can ask too. */
export const isHidden = ({ def, countdown }: Pick<Enemy, 'def' | 'countdown'>): boolean => countdown > (ENEMIES[def]?.hides ?? Infinity);
/** Nothing but the drop can hurt it now: it is behind a shield, or hiding. */
export const isGuarded = (enemy: Enemy): boolean => enemy.shielded === true || isHidden(enemy);
export const living = (state: BattleState): Enemy[] => state.enemies.filter((e) => e.health > 0);

function patternOf(enemy: Enemy): EnemyAction[] {
  const { pattern, phases = [] } = defOf(enemy);
  return enemy.phase === 0 ? pattern : phases[enemy.phase - 1].pattern;
}

/** Only what hurts and what heals counts for more further down. A row is a row. */
export function scaled(action: EnemyAction, { harm, health }: Scale): EnemyAction {
  const factor = action.kind === 'strike' ? harm : action.kind === 'mend' ? health : 1;
  return { ...action, amount: Math.round(action.amount * factor) };
}

/** Makes up its mind: the action at `step` of its pattern, and the wait before it. */
export function choose({ scale }: Pick<BattleState, 'scale'>, enemy: Enemy, step: number): void {
  const pattern = patternOf(enemy);
  enemy.step = step % pattern.length;
  enemy.intent = scaled(pattern[enemy.step], scale);
  enemy.countdown = enemy.intent.windup;
}

/** The health it starts with. */
export const healthOf = (def: string, scale: Scale = NO_SCALE): number => Math.round((ENEMIES[def]?.health ?? 1) * scale.health);

/** `rules` are for one that is there as the chamber begins. One called later has heard nothing. */
export function newEnemy(id: number, def: string, at: CellRef, scale: Scale = NO_SCALE, { roused, eager = 0 }: FightRules = {}): Enemy {
  const { shape, pattern, shield, boss, phases = [] } = defOf({ def });
  const isRoused = !!roused && boss === true && phases.length > 0;
  const maxHealth = healthOf(def, scale);
  const health = isRoused ? Math.round(maxHealth * roused) : maxHealth;
  const enemy: Enemy = { id, def, cells: shapeCells(at, shape), health, maxHealth, step: 0, phase: isRoused ? 1 : 0, countdown: 0, intent: pattern[0], staggered: false, ...(shield && { shielded: true as const }) };
  choose({ scale }, enemy, 0);
  enemy.countdown = Math.max(1, enemy.countdown - eager);
  return enemy;
}

/** Orb diameters from the nearest cell of one to the nearest of the other. */
const apart = (a: Enemy, b: Enemy): number => Math.min(...a.cells.flatMap((p) => b.cells.map((q) => distance(p, q))));

/** What the auras of the others come to for this one. */
export function auraOn(state: BattleState, enemy: Enemy): { harm: number; armour: number } {
  let [harm, armour] = [1, 0];
  for (const other of living(state)) {
    const { aura } = defOf(other);
    if (!aura || other === enemy || apart(other, enemy) > aura.reach) continue;
    harm *= aura.harm ?? 1;
    armour += aura.armour ?? 0;
  }
  return { harm, armour };
}

export const intentOf = (enemy: Enemy): BattleEvent => ({ kind: 'intent', enemy: enemy.id, intent: { ...enemy.intent }, countdown: enemy.countdown });
