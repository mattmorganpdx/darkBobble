import { describe, expect, it } from 'vitest';
import { rngOf } from '../core/rng';
import { ENEMIES } from '../data/enemies';
import { battle } from '../sim/battle';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import type { BattleEvent, BattleState, Enemy } from '../sim/types';
import { chambersOf, EVERY_AREA } from '../testing/areas';
import { chamberFor, hasChamber, nodeOf } from '../world/area';
import { Foes } from './foes';

const strike = { kind: 'strike', amount: 8, windup: 3 } as const;
const enemy = (over: Partial<Enemy> = {}): Enemy => ({
  id: 0, def: 'guttering', cells: [{ row: 2, col: 3 }], health: 20, maxHealth: 20, step: 0, phase: 0, countdown: 3, intent: strike, staggered: false, ...over,
});
const withFoes = (...enemies: Enemy[]): Foes => {
  const foes = new Foes();
  foes.load({ enemies, goal: { kind: 'boss' } } as unknown as BattleState);
  return foes;
};

describe('Foes', () => {
  it('can be parried only at countdown 1, and not while it reels', () => {
    const foes = withFoes(enemy());
    expect(foes.parryable(0)).toBe(false);
    foes.intend({ kind: 'intent', enemy: 0, intent: strike, countdown: 1 });
    expect(foes.parryable(0)).toBe(true);
    foes.stagger(0, 2);
    expect(foes.parryable(0)).toBe(false);
  });

  it('recovers from a stagger with its next intent', () => {
    const foes = withFoes(enemy({ countdown: 1 }));
    foes.stagger(0, 5);
    expect(foes.get(0)!.staggered).toBe(true);
    foes.intend({ kind: 'intent', enemy: 0, intent: strike, countdown: 3 });
    expect(foes.get(0)).toMatchObject({ staggered: false, countdown: 3 });
  });

  it('threatens nothing while it acts', () => {
    const foes = withFoes(enemy({ countdown: 1 }));
    foes.act(0, 1);
    expect(foes.parryable(0)).toBe(false);
  });

  it('leaves out the slain, who may stay in the state without cells', () => {
    expect([...withFoes(enemy({ health: 0, cells: [] }), enemy({ id: 1 })).list()].map((f) => f.id)).toEqual([1]);
  });

  it('takes in a summoned Gloam, and learns its health from the first blow', () => {
    const foes = withFoes(enemy());
    const born = foes.summon(
      { kind: 'act', enemy: 0, action: { kind: 'summon', amount: 1, windup: 3, summons: 'guttering' }, cells: [{ at: { row: 3, col: 3 }, cell: { kind: 'enemy', id: 7 } }] },
      1,
    );
    expect(born.map((f) => f.id)).toEqual([7]);
    expect(born[0].maxHealth).toBe(ENEMIES.guttering.health);
    foes.hurt({ kind: 'hurt', enemy: 7, amount: 30, source: 'free', crit: false, weak: false, health: 970 }, 2);
    expect(foes.get(7)).toMatchObject({ health: 970, maxHealth: 1000 });
  });

  it('mends whoever the action says', () => {
    const foes = withFoes(enemy({ health: 5 }), enemy({ id: 1, health: 12, cells: [{ row: 4, col: 4 }] }));
    foes.mend({ kind: 'act', enemy: 0, action: { kind: 'mend', amount: 8, windup: 2 }, cells: [], mended: { enemy: 1, amount: 8, health: 20 } });
    expect([foes.get(0)!.health, foes.get(1)!.health]).toEqual([5, 20]);
  });

  it('knows how much health a summoned one has, however far down', () => {
    const foes = new Foes();
    foes.load({ enemies: [enemy()], scale: { health: 3, harm: 1, guard: 1, motes: 1 } } as unknown as BattleState);
    const cells = [{ at: { row: 3, col: 3 }, cell: { kind: 'enemy', id: 7 } as const }];
    expect(foes.summon({ kind: 'act', enemy: 0, action: { kind: 'summon', amount: 1, windup: 3, summons: 'spill' }, cells }, 1)[0].maxHealth).toBe(3 * ENEMIES.spill.health);
  });

  it('passes the wide bar from one boss to the next as they die', () => {
    const foes = withFoes(enemy({ def: 'chandler' }), enemy({ id: 1, def: 'chandler' }));
    expect(foes.boss?.id).toBe(0);
    foes.remove(0);
    expect(foes.boss?.id).toBe(1);
    foes.remove(1);
    expect(foes.boss?.id).toBe(1);
  });

  it('gives the wide bar to the boss', () => {
    expect(withFoes(enemy({ maxHealth: 9999 }), enemy({ id: 1, def: 'chandler' })).boss?.id).toBe(1);
    expect(withFoes(enemy()).boss).toBeNull();
  });
});

/** Shows events to `Foes` as the renderer does. */
function show(foes: Foes, events: BattleEvent[], now: number): void {
  for (const e of events) {
    if (e.kind === 'hurt') foes.hurt(e, now);
    else if (e.kind === 'stagger') foes.stagger(e.enemy, now);
    else if (e.kind === 'phase') foes.enterPhase(e, now);
    else if (e.kind === 'intent') foes.intend(e);
    else if (e.kind === 'slain') foes.remove(e.enemy);
    else if (e.kind === 'shield') foes.shield(e);
    else if (e.kind === 'move') foes.move(e, now);
    else if (e.kind === 'trait') foes.reseat(e, now);
    else if (e.kind === 'act') {
      foes.act(e.enemy, now);
      foes.summon(e, now);
      foes.mend(e);
    }
  }
}

describe('Foes in every area', { timeout: 240_000 }, () => {
  const shown = (e: Pick<Enemy, 'id' | 'health' | 'countdown' | 'phase' | 'staggered' | 'cells'> & { shielded?: boolean }) => ({ shielded: e.shielded === true, id: e.id, health: e.health, countdown: e.countdown, phase: e.phase, staggered: e.staggered, cells: e.cells });
  const chambers = chambersOf(EVERY_AREA).filter(([, area, id]) => {
    const node = nodeOf(area, id);
    return hasChamber(node) && node.chamber.enemies.length > 0;
  });
  const seen = new Set<string>();

  it.each(chambers)('keeps up with the sim in %s from its events alone', (_, area, node) => {
    // Enough health to last through every phase, and enough power to get there.
    const loadout = { ...DEFAULT_LOADOUT, maxHealth: 1e6, power: 25 };
    for (let seed = 1; seed <= 6; seed++) {
      const state = battle.start(chamberFor(area, node, 1), loadout, { health: 1e6, phials: 0, curse: 0 }, seed);
      const foes = new Foes();
      foes.load(state);
      const rng = rngOf({ rng: seed });
      for (let turn = 1; turn <= 60 && state.phase === 'playing'; turn++) {
        // The best of a few shots: enough aim to get the Gloam hurt, staggered and killed.
        const tries = Array.from({ length: 8 }, () => (rng.float() - 0.5) * 2.4).map((angle) => {
          const copy = structuredClone(state);
          return { angle, worth: battle.act(copy, { kind: 'fire', angle }).reduce((n, e) => n + (e.kind === 'hurt' ? e.amount : e.kind === 'pop' ? e.cells.length : 0), 0) };
        });
        const { angle } = tries.reduce((a, b) => (b.worth > a.worth ? b : a));
        const events = battle.act(state, { kind: 'fire', angle });
        for (const e of events) seen.add(e.kind === 'act' ? e.action.kind : e.kind);
        show(foes, events, turn);
        // A battle won on the turn of a parry ends before the Gloam phase, which is what would clear it.
        if (state.phase !== 'playing') for (const e of state.enemies) e.staggered = false;
        expect([...foes.list()].map(shown)).toEqual(state.enemies.filter((e) => e.health > 0).map(shown));
      }
    }
  });

  it('saw everything the Gloam do to be kept up with', () => {
    expect([...seen]).toEqual(expect.arrayContaining(['hurt', 'stagger', 'phase', 'slain', 'summon', 'grow', 'strike', 'shield', 'blocked', 'move', 'blast']));
  });
});
