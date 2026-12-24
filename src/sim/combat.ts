// The player's side of a fight: strikes, freeing damage, the parry and phase changes (GDD §4.2, §4.3).
import { rngOf } from '../core/rng';
import { choose, defOf, intentOf, living } from './enemies';
import { cellKey, neighbours } from './grid';
import { harmFactor, humourFactor, modified } from './modifiers';
import { CRIT_FACTOR, PITCH_POWER, STAGGER_FACTOR, WEAK_FACTOR } from './tuning';
import { free, slay, type Freed, type Turn } from './turn';
import type { BattleEvent, CellRef, Enemy } from './types';

type Hurt = Extract<BattleEvent, { kind: 'hurt' }>;
/** One blow, before any stagger. */
export type Hit = Pick<Hurt, 'amount' | 'source' | 'crit' | 'weak'>;

/** All that a turn does that can hurt an enemy. */
export interface Blow {
  /** Shots at rest, and whether each came off a wall. None for a rite. */
  landed: Array<{ at: CellRef; banked: boolean }>;
  freed: Freed[];
  /** The enemy a `needle` went through, which only a crit can do. */
  pierced?: number;
  /** Where a pitch flask went up. */
  burst?: CellRef;
}

function hitsOn({ state }: Turn, enemy: Enemy, { landed, freed, pierced, burst }: Blow): Hit[] {
  const { power, strike, critChance } = state.loadout;
  const { weakness } = defOf(enemy);
  const body = new Set(enemy.cells.map(cellKey));
  const touches = (at: CellRef): boolean => neighbours(at).some((n) => body.has(cellKey(n)));
  const all = harmFactor(state);
  const hits: Hit[] = [];
  for (const { at, banked } of landed) {
    if (enemy.id !== pierced && !touches(at)) continue;
    // Rolled even when the crit is known: `trace` read this same roll to see it coming.
    const crit = rngOf(state).chance(critChance) || enemy.id === pierced;
    hits.push({ source: 'strike', amount: strike * (crit ? CRIT_FACTOR : 1) * (banked ? modified(state, 'bankStrike') : 1) * all, crit, weak: false });
  }
  const near = freed.filter((f) => touches(f.at));
  const isWeak = ({ humour }: Freed): boolean => weakness !== undefined && humour === weakness;
  const worth = near.reduce((sum, f) => sum + (isWeak(f) ? WEAK_FACTOR : 1) * humourFactor(state, f.humour), 0);
  hits.push({ source: 'free', amount: power * worth * all, crit: false, weak: near.some(isWeak) });
  if (burst && touches(burst)) hits.push({ source: 'burst', amount: power * PITCH_POWER * all, crit: false, weak: false });
  return hits.filter((h) => h.amount > 0);
}

/** Hurts every enemy the turn reached. */
export function hurtEnemies(turn: Turn, blow: Blow): void {
  const enemies = living(turn.state);
  // The one a needle went through comes first, since the first roll is the one `trace` went by.
  const inOrder = [...enemies.filter((e) => e.id === blow.pierced), ...enemies.filter((e) => e.id !== blow.pierced)];
  for (const enemy of inOrder) harm(turn, enemy, hitsOn(turn, enemy, blow), true);
}

/** Hurts one enemy. Damage worth its poise, on the turn before it acts, staggers it, if this is harm that `parries`. */
export function harm(turn: Turn, enemy: Enemy, hits: Hit[], parries: boolean): void {
  if (hits.length === 0) return;
  const { state, events } = turn;
  const { poise, onStagger, phases = [] } = defOf(enemy);
  const parried = parries && enemy.countdown === 1 && hits.reduce((sum, h) => sum + h.amount, 0) >= poise * modified(state, 'easyParry');
  const factor = parried ? STAGGER_FACTOR * modified(state, 'riposte') : 1;
  for (const hit of hits) {
    const amount = Math.max(1, Math.round(hit.amount * factor));
    enemy.health = Math.max(0, enemy.health - amount);
    events.push({ kind: 'hurt', enemy: enemy.id, ...hit, amount, health: enemy.health });
    if (hit.crit) turn.due.push({ on: 'crit', enemy: enemy.id });
  }
  if (parried) {
    events.push({ kind: 'stagger', enemy: enemy.id });
    turn.due.push({ on: 'parry', enemy: enemy.id });
  }
  if (enemy.health === 0) return slay(turn, enemy);
  const phase = Math.max(enemy.phase, phases.filter((p) => enemy.health < p.belowHealth * enemy.maxHealth).length);
  const turned = phase > enemy.phase;
  if (parried) enemy.staggered = true;
  if (turned) {
    enemy.phase = phase;
    events.push({ kind: 'phase', enemy: enemy.id, phase });
  }
  if (turned || parried) {
    choose(enemy, turned ? 0 : enemy.step + 1);
    events.push(intentOf(enemy));
  }
  // What it sheds is its own, so it hurts nothing.
  if (parried && onStagger === 'shed') free(turn, [{ humour: null, cells: enemy.cells.flatMap(neighbours) }]);
}
