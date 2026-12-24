// What the screen makes of the two things only the Gardens' Gloam have: one that `poses`, and one that `shears`.
import { describe, expect, it } from 'vitest';
import { begin, foe, rowsOf } from '../../../sim/test-kit';
import type { EnemyDef } from '../../../sim/types';
import { Foes } from '../../foes';

function shown(def: Partial<EnemyDef>): Foes {
  const foes = new Foes();
  foes.load(begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe(def), at: { row: 0, col: 2 } }] }));
  return foes;
}
const strike = (windup: number) => [{ kind: 'strike' as const, amount: 5, windup }];

describe('one that poses', () => {
  const posing = () => shown({ poses: 'motes', pattern: strike(1), phases: [{ belowHealth: 0.99, pattern: strike(1) }] });

  it('is a relic, and nothing to parry, until it is hurt', () => {
    const foes = posing();
    expect(foes.guise(foes.get(0))).toEqual({ kind: 'relic', relic: 'motes', value: 0 });
    expect(foes.parryable(0)).toBe(false);
    foes.enterPhase({ kind: 'phase', enemy: 0, phase: 1 }, 1);
    expect(foes.guise(foes.get(0))).toBeNull();
    expect(foes.parryable(0)).toBe(true);
  });

  it('shows itself as it falls', () => {
    const foes = posing();
    foes.drop(0);
    expect(foes.guise(foes.get(0))).toBeNull();
  });

  it('is not what the others do', () => {
    const foes = shown({ pattern: strike(1) });
    expect([foes.guise(foes.get(0)), foes.guise(undefined), foes.parryable(0)]).toEqual([null, null, true]);
  });
});

it('one that shears cuts the guide short, until it is gone', () => {
  const foes = shown({ shears: 3.4 });
  expect(foes.sight).toBe(3.4);
  foes.remove(0);
  expect(foes.sight).toBe(Infinity);
  expect(shown({}).sight).toBe(Infinity);
});
