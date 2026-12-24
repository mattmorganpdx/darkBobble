// The places a trait can put its hand in, tried with traits made for the purpose.
import { afterEach, describe, expect, it } from 'vitest';
import { harm } from '../combat';
import { cellAt } from '../grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import type { BattleEvent, EnemyDef } from '../types';
import { TRIALS, type TraitId } from './index';
import { raiseShield, recall, remember, work } from './kit';
import type { Trait } from './trait';

const at = (row: number, col: number) => ({ row, col });
afterEach(() => void delete TRIALS.trial);

/** An enemy with this trait, hanging where the shots below can get at it. */
function tried(trait: Trait, def: Partial<EnemyDef> = {}, rows = rowsOf('tt0ee.mm', '.......')) {
  TRIALS.trial = trait;
  return begin(rows, { enemies: [{ def: foe({ health: 200, traits: ['trial' as TraitId], ...def }), at: at(0, 2) }], loadout: { power: 10, strike: 5, critChance: 0 }, missLimit: 99 });
}
const all = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) => events.filter((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);

describe('a trait', () => {
  it('is told of a phase, once it is in it', () => {
    const phases: number[] = [];
    const state = tried({ phase: (_, enemy) => void phases.push(enemy.phase) }, { health: 30, phases: [{ belowHealth: 0.9, pattern: [{ kind: 'press', amount: 1, windup: 3 }] }] });
    shoot(state, orb('ember'), at(1, 2));
    expect(phases).toEqual([1]);
  });

  it('is told of a stagger, with the next intent already chosen', () => {
    const seen: string[] = [];
    const state = tried({ stagger: (_, enemy) => void seen.push(enemy.intent.kind) }, { poise: 1, pattern: [{ kind: 'strike', amount: 1, windup: 1 }, { kind: 'press', amount: 1, windup: 3 }] });
    shoot(state, orb('ember'), at(1, 2));
    expect(seen).toEqual(['press']);
  });

  it('adds to an action after it is done, and what that cuts loose falls before the next shot', () => {
    // It eats the orb the moss hangs from.
    const eats: Trait = { act: (turn, enemy, action) => action.amount === 0 && work(turn, enemy, 'trial' as TraitId, [{ at: at(0, 6), cell: null }, { at: at(0, 7), cell: null }]) };
    const state = tried(eats, { pattern: [{ kind: 'petrify', amount: 0, windup: 1 }] }, rowsOf('tt0ee.mm', '......m', '......gg'));
    const events = shoot(state, orb('gilt'), at(1, 1));
    expect(kinds(events)).toEqual(['shot', 'attach', 'hurt', 'act', 'trait', 'intent', 'fall', 'motes', 'queue']);
    expect(eventOf(events, 'fall')?.cells.map((c) => c.at)).toEqual([at(1, 6), at(2, 6), at(2, 7)]);
    expect(cellAt(state.rows, at(0, 6))).toBeNull();
  });

  it('may change what a blow comes to, before a parry is judged', () => {
    const state = tried({ hurt: (_, __, hits) => hits.filter((h) => h.source === 'strike') }, { poise: 20 });
    state.enemies[0].countdown = 1;
    const events = shoot(state, orb('ember'), at(1, 2));
    expect(all(events, 'hurt').map((e) => e.source)).toEqual(['strike']);
    expect(kinds(events)).not.toContain('stagger');
    const none = tried({ hurt: () => [] });
    expect(kinds(shoot(none, orb('ember'), at(1, 2)))).not.toContain('hurt');
  });

  it('is told what went free beside it, and may hurt another for it', () => {
    const counts: number[] = [];
    const state = tried({ popped: (turn, enemy, freed) => (counts.push(freed.length), harm(turn, enemy, [{ source: 'perk', amount: 3, crit: false, weak: false }], false)) });
    const events = shoot(state, orb('ember'), at(1, 2));
    expect(counts).toEqual([2]);
    expect(all(events, 'hurt').map((e) => e.amount)).toEqual([5, 20, 3]);
    shoot(state, orb('gilt'), at(1, 1));
    expect(counts).toEqual([2]);
  });

  it('is told of harm once it is done, the blow that kills it and all', () => {
    const left: number[] = [];
    const state = tried({ harmed: (_, enemy) => void left.push(enemy.health) }, { health: 30 });
    shoot(state, orb('ember'), at(1, 2));
    expect(left).toEqual([5]);
    shoot(state, orb('gilt'), at(1, 1));
    expect(left).toEqual([5, 0]);
  });

  it('begins each turn after the first, and remembers from one to the next', () => {
    const state = tried({
      turnStart(turn, enemy) {
        remember(enemy, 'turns', recall(enemy, 'turns') + 1);
        if (recall(enemy, 'turns') === 2) raiseShield(turn, enemy);
      },
    }, { shield: 'moss' });
    delete state.enemies[0].shielded;
    expect(state.enemies[0].memory).toBeUndefined();
    const first = shoot(state, orb('gilt'), at(1, 1));
    expect(state.enemies[0].memory).toEqual({ turns: 1 });
    expect(kinds(first)).not.toContain('shield');
    const second = shoot(state, orb('gilt'), at(1, 6));
    expect(second.slice(-2).map((e) => e.kind)).toEqual(['shield', 'queue']);
    expect(state.enemies[0].shielded).toBe(true);
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
  });

  it('can end the battle as a turn begins', () => {
    const state = tried({ turnStart: (turn, enemy) => harm(turn, enemy, [{ source: 'perk', amount: 999, crit: false, weak: false }], false) });
    state.goal = { kind: 'slay' };
    expect(shoot(state, orb('gilt'), at(1, 1)).at(-1)).toEqual({ kind: 'end', phase: 'won', cause: 'goal' });
  });
});
