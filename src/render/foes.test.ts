import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import type { BattleState, Enemy } from '../sim/types';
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

  it('mends whoever is listed, or itself, and never past full', () => {
    const foes = withFoes(enemy({ health: 5 }), enemy({ id: 1, health: 15, cells: [{ row: 4, col: 4 }] }));
    const action = { kind: 'mend', amount: 8, windup: 2 } as const;
    foes.mend({ kind: 'act', enemy: 0, action, cells: [] });
    foes.mend({ kind: 'act', enemy: 0, action, cells: [{ at: { row: 4, col: 4 }, cell: { kind: 'enemy', id: 1 } }] });
    expect(foes.get(0)!.health).toBe(13);
    expect(foes.get(1)!.health).toBe(20);
  });

  it('gives the wide bar to the biggest of a boss chamber', () => {
    expect(withFoes(enemy(), enemy({ id: 1, maxHealth: 400 })).boss?.id).toBe(1);
  });
});
