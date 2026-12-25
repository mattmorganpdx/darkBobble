import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { battle } from '../sim/battle';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import type { BattleState } from '../sim/types';
import { chamberFor } from '../world/area';
import { newGame } from '../world/run';
import { AFRESH, hintFor, isDue, REMNANT_HINT, seen, silenced } from './hints';

const start = (node: string): BattleState => battle.start(chamberFor(AREAS.chapel, node, 1), DEFAULT_LOADOUT, { health: 100, phials: 3, curse: 0 }, 1);
const fresh = newGame('lampwright', 1).hints;

/** Every hint given over one state of a battle, in order. */
function told(state: BattleState, from = fresh): string[] {
  const ids: string[] = [];
  for (let hints = from, hint = hintFor(hints, state); hint; hints = seen(hints, hint), hint = hintFor(hints, state)) ids.push(hint.id);
  return ids;
}

describe('hints', () => {
  it('begin with aiming, and bring in the rest a turn at a time', () => {
    const state = start('narthex');
    expect(told(state)).toEqual(['aim']);
    state.turn = 1;
    expect(told(state)).toEqual(['match']);
    state.turn = 4;
    expect(told(state)).toEqual(['match', 'bank', 'neck', 'swap']);
    state.misses = 1;
    expect(told(state)[0]).toBe('press');
  });

  it('explain an enemy before the parry, and the parry only when there is one to make', () => {
    const state = start('nave');
    expect(told(state)).toEqual(['aim', 'intent']);
    state.enemies[0].countdown = 1;
    expect(told(state)).toEqual(['aim', 'intent', 'parry']);
    for (const enemy of state.enemies) enemy.health = 0;
    expect(told(state)).toEqual(['aim']);
  });

  it('point at the phial only when it would help', () => {
    const state = start('narthex');
    state.player.health = 40;
    expect(told(state)).toContain('phial');
    state.player.phials = 0;
    expect(told(state)).not.toContain('phial');
  });

  it('are given once, not at all when off, and from the first when turned back on', () => {
    const state = start('narthex');
    const after = seen(fresh, hintFor(fresh, state)!);
    expect(hintFor(after, state)).toBeNull();
    const off = silenced(after);
    expect([hintFor(off, state), isDue(off, REMNANT_HINT)]).toEqual([null, false]);
    expect(AFRESH).toEqual(fresh);
  });
});
