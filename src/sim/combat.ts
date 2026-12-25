// The player's side of a fight: strikes, freeing damage, the parry and phase changes (GDD §4.2, §4.3).
import { rngOf } from '../core/rng';
import { auraOn, choose, defOf, intentOf, isGuarded, living } from './enemies';
import { cellKey, neighbours } from './grid';
import { harmFactor, humourFactor, modified } from './modifiers';
import { traitsOf } from './traits';
import { CRIT_FACTOR, DRIVE_FACTOR, PITCH_POWER, STAGGER_FACTOR, WEAK_FACTOR } from './tuning';
import { free, slay, type Freed, type Turn } from './turn';
import type { BattleEvent, BattleState, CellRef, Enemy } from './types';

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
  /** The enemy a `needle` crits with no room to go through. */
  driven?: number;
  /** Where a pitch flask went up. */
  burst?: CellRef;
}

/** Whether a cell is beside one of these. */
function besides(cells: CellRef[]): (at: CellRef) => boolean {
  const body = new Set(cells.map(cellKey));
  return (at) => neighbours(at).some((n) => body.has(cellKey(n)));
}

function hitsOn({ state }: Turn, enemy: Enemy, { landed, freed, pierced, driven, burst }: Blow): Hit[] {
  const { power, strike, critChance } = state.loadout;
  const { weakness, armour = 0 } = defOf(enemy);
  const touches = besides(enemy.cells);
  const all = harmFactor(state);
  const hits: Hit[] = [];
  for (const { at, banked } of landed) {
    if (enemy.id !== pierced && !touches(at)) continue;
    // Rolled even when the crit is known: `trace` read this same roll to see it coming.
    const crit = rngOf(state).chance(critChance) || enemy.id === pierced || enemy.id === driven;
    hits.push({ source: 'strike', amount: strike * (crit ? CRIT_FACTOR : 1) * (enemy.id === driven ? DRIVE_FACTOR : 1) * (banked ? modified(state, 'bankStrike') : 1) * all, crit, weak: false });
  }
  const near = freed.filter((f) => touches(f.at));
  const isWeak = ({ humour }: Freed): boolean => weakness !== undefined && humour === weakness;
  const harmOf = (orbs: Freed[]): number => power * orbs.reduce((sum, f) => sum + (isWeak(f) ? (state.rules?.weak ?? WEAK_FACTOR) : 1) * humourFactor(state, f.humour), 0) * all;
  const plate = (armour + auraOn(state, enemy).armour) * state.scale.guard;
  const whole = harmOf(near);
  const dulled = whole > 0 && plate > 0 ? Math.max(1, harmOf(near.filter(isWeak)) + Math.max(0, harmOf(near.filter((f) => !isWeak(f))) - plate)) : whole;
  hits.push({ source: 'free', amount: dulled, crit: false, weak: near.some(isWeak) });
  if (burst && touches(burst)) hits.push({ source: 'burst', amount: power * PITCH_POWER * all, crit: false, weak: false });
  return hits.filter((h) => h.amount > 0);
}

/** Hurts every enemy the turn reached. */
export function hurtEnemies(turn: Turn, blow: Blow): void {
  const enemies = living(turn.state);
  // The one a needle went into comes first, since the first roll is the one `trace` went by.
  const first = blow.pierced ?? blow.driven;
  const inOrder = [...enemies.filter((e) => e.id === first), ...enemies.filter((e) => e.id !== first)];
  for (const enemy of inOrder) {
    // An earlier one may have gone off beside it.
    if (enemy.health <= 0) continue;
    const touches = besides(enemy.cells);
    const near = blow.freed.filter((f) => touches(f.at));
    const hits = hitsOn(turn, enemy, blow);
    if (enemy.shielded && near.some((f) => f.humour === defOf(enemy).shield)) unshield(turn, enemy);
    else harm(turn, enemy, hits, true);
    if (near.length > 0) for (const trait of traitsOf(enemy)) if (enemy.health > 0) trait.popped?.(turn, enemy, near);
  }
}

function unshield({ events }: Turn, enemy: Enemy): void {
  delete enemy.shielded;
  events.push({ kind: 'shield', enemy: enemy.id, up: false });
}

/** One that `explodes` goes off where it hung: the orbs around it go free, and any Gloam there are hurt. */
function explode(turn: Turn, { id, cells }: Pick<Enemy, 'id' | 'cells'>, amount: number): void {
  const { state, events } = turn;
  events.push({ kind: 'blast', enemy: id, cells });
  const touched = living(state).filter((e) => e.cells.some(besides(cells)));
  free(turn, [{ humour: null, cells: cells.flatMap(neighbours) }]);
  for (const enemy of touched) if (enemy.health > 0) harm(turn, enemy, [{ source: 'burst', amount: amount * state.scale.health, crit: false, weak: false }], false);
}

/** The harm in one turn that staggers it, here and against this player. */
export const poiseOf = (state: BattleState, enemy: Enemy): number => defOf(enemy).poise * state.scale.guard * modified(state, 'easyParry');

/** Hurts one enemy. Damage worth its poise, on the turn before it acts, staggers it, if this is harm that `parries`. */
export function harm(turn: Turn, enemy: Enemy, blow: Hit[], parries: boolean): void {
  if (blow.length === 0) return;
  const { state, events } = turn;
  if (isGuarded(enemy)) return void events.push({ kind: 'blocked', enemy: enemy.id, by: enemy.shielded ? 'shield' : 'hiding' });
  const traits = traitsOf(enemy);
  const hits = traits.reduce((left, trait) => trait.hurt?.(turn, enemy, left) ?? left, blow);
  if (hits.length === 0) return;
  const { explodes, phases = [] } = defOf(enemy);
  const parried = parries && enemy.countdown === 1 && hits.reduce((sum, h) => sum + h.amount, 0) >= poiseOf(state, enemy);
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
  if (enemy.health === 0) {
    const { id, cells } = enemy;
    for (const trait of traits) trait.harmed?.(turn, enemy);
    slay(turn, enemy);
    if (explodes !== undefined) explode(turn, { id, cells }, explodes);
    return;
  }
  const phase = Math.max(enemy.phase, phases.filter((p) => enemy.health < p.belowHealth * enemy.maxHealth).length);
  const turned = phase > enemy.phase;
  if (parried) enemy.staggered = true;
  if (turned) {
    enemy.phase = phase;
    events.push({ kind: 'phase', enemy: enemy.id, phase });
  }
  if (turned || parried) {
    choose(state, enemy, turned ? 0 : enemy.step + 1);
    events.push(intentOf(enemy));
  }
  if (turned) for (const trait of traits) trait.phase?.(turn, enemy);
  if (parried) for (const trait of traits) trait.stagger?.(turn, enemy);
  for (const trait of traits) trait.harmed?.(turn, enemy);
}
