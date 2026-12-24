import { expect, it } from 'vitest';
import { battle } from '../battle';
import { begin, eventOf, foe, orb, rowsOf, shoot } from '../test-kit';
import { RITE_RULES } from '../rites';
import type { Loadout, RiteEffect } from '../types';

const EFFECTS: RiteEffect[] = [{ kind: 'load', shot: 'wild' }, { kind: 'unbind' }, { kind: 'still', phases: 1 }, { kind: 'lamplight', depth: 3 }, { kind: 'reprieve', rows: 1 }, { kind: 'bolt', power: 1 }, { kind: 'ward' }, { kind: 'mend', share: 0.2, turns: 2 }, { kind: 'absolve' }];
const pattern = [{ kind: 'strike', amount: 7, windup: 9 }, { kind: 'press', amount: 1, windup: 9 }] as const;

function met(...effects: RiteEffect[]) {
  const def = foe({ traits: ['courtesy'], pattern: [...pattern] });
  const rites: Loadout['rites'] = effects.map((effect) => ({ id: effect.kind, cost: 1, effect }));
  const state = begin(rowsOf('tt0mm.C#', '......t'), { enemies: [{ def, at: { row: 0, col: 2 } }], loadout: { rites }, health: 50, missLimit: 99 });
  Object.assign(state, { charge: 60, pressed: 2, scroll: -2 });
  return state;
}
const TARGETS = { none: undefined, humour: 'moss', enemy: { row: 0, col: 2 }, blight: { row: 0, col: 6 } } as const;

it.each(EFFECTS)('answers $kind with something of its own, and shows it at once', (effect) => {
  const state = met(effect);
  const events = battle.act(state, { kind: 'rite', slot: 0, target: TARGETS[RITE_RULES[effect.kind].target] });
  const { intent } = state.enemies[0];
  expect(intent.windup).toBe(2);
  expect(eventOf(events, 'intent')).toMatchObject({ enemy: 0, intent, countdown: 2 });
});

it('copies only the last, does it once, and goes back to its own ways', () => {
  const state = met({ kind: 'load', shot: 'wild' }, { kind: 'ward' });
  battle.act(state, { kind: 'rite', slot: 0 });
  expect(state.enemies[0].intent.kind).toBe('snatch');
  battle.act(state, { kind: 'rite', slot: 1 });
  expect(state.enemies[0].intent.kind).toBe('petrify');
  shoot(state, orb('gilt'), { row: 1, col: 3 });
  expect(eventOf(shoot(state, orb('gilt'), { row: 1, col: 1 }), 'act')?.action.kind).toBe('petrify');
  expect(state.enemies[0].intent).toEqual(pattern[1]);
});

it('has the answer scaled, and keeps to its pattern while nobody casts', () => {
  const state = met({ kind: 'bolt', power: 0.1 });
  state.scale = { ...state.scale, harm: 2 };
  shoot(state, orb('gilt'), { row: 1, col: 3 });
  expect(state.enemies[0].intent).toEqual(pattern[0]);
  battle.act(state, { kind: 'rite', slot: 0, target: TARGETS.enemy });
  expect(state.enemies[0].intent).toMatchObject({ kind: 'strike', amount: 56 });
});
