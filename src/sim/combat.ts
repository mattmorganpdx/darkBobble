// The player's side of a fight: strikes, freeing damage, the parry and phase changes (GDD §4.2, §4.3).
import { rngOf } from '../core/rng';
import { choose, defOf, intentOf, living } from './enemies';
import { cellKey, neighbours } from './grid';
import { CRIT_FACTOR, STAGGER_FACTOR, WEAK_FACTOR } from './tuning';
import { free, slay, type Freed, type Turn } from './turn';
import type { BattleEvent, CellRef, Enemy } from './types';

type Hurt = Extract<BattleEvent, { kind: 'hurt' }>;

/** What a shot at rest on `landed` and the orbs it freed do to one enemy, before any stagger. */
function hitsOn({ state }: Turn, enemy: Enemy, landed: CellRef, freed: Freed[]): Array<Pick<Hurt, 'amount' | 'source' | 'crit' | 'weak'>> {
  const { power, strike, critChance } = state.loadout;
  const { weakness } = defOf(enemy);
  const body = new Set(enemy.cells.map(cellKey));
  const touches = (at: CellRef): boolean => neighbours(at).some((n) => body.has(cellKey(n)));
  const hits: ReturnType<typeof hitsOn> = [];
  if (touches(landed)) {
    const crit = rngOf(state).chance(critChance);
    hits.push({ source: 'strike', amount: strike * (crit ? CRIT_FACTOR : 1), crit, weak: false });
  }
  const near = freed.filter((f) => touches(f.at));
  const weak = near.filter((f) => weakness && f.humour === weakness).length;
  hits.push({ source: 'free', amount: power * (near.length + weak * (WEAK_FACTOR - 1)), crit: false, weak: weak > 0 });
  return hits.filter((h) => h.amount > 0);
}

/** Hurts every enemy the turn reached. Damage worth its poise, on the turn before it acts, staggers it. */
export function hurtEnemies(turn: Turn, landed: CellRef, freed: Freed[]): void {
  const { state, events } = turn;
  for (const enemy of living(state)) {
    const hits = hitsOn(turn, enemy, landed, freed);
    if (hits.length === 0) continue;
    const { poise, onStagger, phases = [] } = defOf(enemy);
    const parried = enemy.countdown === 1 && hits.reduce((sum, h) => sum + h.amount, 0) >= poise;
    for (const hit of hits) {
      const amount = Math.max(1, Math.round(hit.amount * (parried ? STAGGER_FACTOR : 1)));
      enemy.health = Math.max(0, enemy.health - amount);
      events.push({ kind: 'hurt', enemy: enemy.id, ...hit, amount, health: enemy.health });
    }
    if (parried) events.push({ kind: 'stagger', enemy: enemy.id });
    if (enemy.health === 0) {
      slay(turn, enemy);
      continue;
    }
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
}
