// What an enemy can be besides health and a pattern: armour, a shield, hiding, creeping, going off, an aura, and its place
// in the world.
import { describe, expect, it } from 'vitest';
import { battle } from './battle';
import { cellAt } from './grid';
import { angleTo, begin, eventOf, foe, kinds, orb, rowsOf, shoot } from './test-kit';
import { MOTES_PER_POP, NO_SCALE } from './tuning';
import type { BattleEvent, EnemyDef, Scale } from './types';

const all = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) => events.filter((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);
const at = (row: number, col: number) => ({ row, col });

/** The enemy on the ceiling with two ember and two tide orbs at its side, about to be shot at. Ten a freed orb, five a strike, no crits. */
const facing = (def: Partial<EnemyDef>, loadout = {}) =>
  begin(rowsOf('tt0ee.mm', '.......'), { enemies: [{ def: foe({ health: 200, ...def }), at: at(0, 2) }], loadout: { power: 10, strike: 5, critChance: 0, ...loadout }, missLimit: 99 });
/** Three freed, one of them beside the enemy. The shot itself comes to rest away from it. */
const freeOne = at(1, 3);
/** Three freed, two of them beside it, one being the shot. */
const freeTwo = at(1, 2);

describe('armour', () => {
  it('comes off all the harm of the orbs freed in a turn, down to 1, and off nothing else', () => {
    expect(all(shoot(facing({ armour: 7 }), orb('ember'), freeOne), 'hurt').map((e) => [e.source, e.amount])).toEqual([['free', 3]]);
    expect(all(shoot(facing({ armour: 7 }), orb('ember'), freeTwo), 'hurt').map((e) => [e.source, e.amount])).toEqual([['strike', 5], ['free', 13]]);
    expect(eventOf(shoot(facing({ armour: 500 }), orb('ember'), freeOne), 'hurt')?.amount).toBe(1);
  });

  it('does not stop its weakness, nor the drop', () => {
    expect(eventOf(shoot(facing({ armour: 500, weakness: 'ember' }), orb('ember'), freeOne), 'hurt')?.amount).toBe(20);
    const state = begin(rowsOf('tt.ee.mm', '...0...'), { enemies: [{ def: foe({ armour: 500 }), at: at(1, 3) }] });
    expect(kinds(shoot(state, orb('ember'), at(1, 4)))).toContain('slain');
  });

  it('dulls a blow that would have parried', () => {
    const parried = (armour: number) => {
      const state = facing({ armour, poise: 10 });
      state.enemies[0].countdown = 1;
      return kinds(shoot(state, orb('ember'), freeOne)).includes('stagger');
    };
    expect([parried(0), parried(1)]).toEqual([true, false]);
  });
});

describe('a shield', () => {
  it('stops everything until its humour is freed beside it, which only breaks it', () => {
    const state = facing({ shield: 'ember', poise: 1 });
    state.enemies[0].countdown = 1;
    expect(state.enemies[0].shielded).toBe(true);
    let events = shoot(state, orb('gilt'), at(1, 1));
    expect(all(events, 'blocked')).toEqual([{ kind: 'blocked', enemy: 0, by: 'shield' }]);
    expect(kinds(events)).not.toContain('hurt');
    expect(kinds(events)).not.toContain('stagger');

    events = shoot(state, orb('ember'), freeOne);
    expect(all(events, 'shield')).toEqual([{ kind: 'shield', enemy: 0, up: false }]);
    expect(kinds(events)).not.toContain('hurt');
    expect(state.enemies[0]).not.toHaveProperty('shielded');
    expect(state.enemies[0].health).toBe(200);
    state.loaded = orb('moss');
    expect(eventOf(battle.act(state, { kind: 'fire', angle: angleTo(state, at(0, 3)) }), 'hurt')?.amount).toBe(5);
  });

  it('does not hold it up', () => {
    const state = begin(rowsOf('tt.ee.mm', '...0...'), { enemies: [{ def: foe({ shield: 'moss' }), at: at(1, 3) }] });
    expect(kinds(shoot(state, orb('ember'), at(1, 4)))).toContain('slain');
  });
});

describe('hiding', () => {
  const pattern = [{ kind: 'strike', amount: 1, windup: 4 } as const];
  it('puts it out of reach while its countdown is above the number, and no longer', () => {
    const hurtAt = (countdown: number): BattleEvent[] => {
      const state = facing({ hides: 2, pattern });
      state.enemies[0].countdown = countdown;
      return shoot(state, orb('ember'), freeTwo);
    };
    expect(all(hurtAt(3), 'blocked')).toEqual([{ kind: 'blocked', enemy: 0, by: 'hiding' }]);
    expect(kinds(hurtAt(3))).not.toContain('hurt');
    expect(kinds(hurtAt(2))).toContain('hurt');
    expect(kinds(hurtAt(1))).toContain('hurt');
  });

  it('is no help against the drop', () => {
    const state = begin(rowsOf('tt.ee.mm', '...0...'), { enemies: [{ def: foe({ hides: 1, pattern }), at: at(1, 3) }] });
    expect(kinds(shoot(state, orb('ember'), at(1, 4)))).toContain('slain');
  });
});

describe('creeping', () => {
  it('changes places with an orb it touches, every so many turns, and nothing comes loose', () => {
    const state = begin(rowsOf('mtmtmtmt', '.m.0.t.', '...tm...'), { enemies: [{ def: foe({ moves: 2 }), at: at(1, 3) }], missLimit: 99 });
    expect(kinds(shoot(state, orb('gilt'), at(1, 0)))).not.toContain('move');
    const before = state.rows.map((row) => row.map((c) => c !== null));
    const events = shoot(state, orb('gilt'), at(1, 6));
    const [move] = all(events, 'move');
    expect(move).toMatchObject({ enemy: 0, from: at(1, 3) });
    expect(state.enemies[0].cells).toEqual([move.to]);
    expect(cellAt(state.rows, move.to)).toEqual({ kind: 'enemy', id: 0 });
    expect(cellAt(state.rows, move.from)).toEqual(move.cell);
    before[1][6] = true;
    expect(state.rows.map((row) => row.map((c) => c !== null))).toEqual(before);
  });

  it('stays where it is when it has been parried, or has nothing to change with', () => {
    const state = facing({ moves: 1, poise: 1 });
    state.enemies[0].countdown = 1;
    const events = shoot(state, orb('ember'), freeTwo);
    expect(kinds(events)).toContain('stagger');
    expect(kinds(events)).not.toContain('move');
    const alone = begin(rowsOf('0....tmt'), { enemies: [{ def: foe({ moves: 1 }), at: at(0, 0) }] });
    expect(kinds(shoot(alone, orb('gilt'), at(1, 6)))).not.toContain('move');
  });
});

describe('going off', () => {
  it('frees what it touches and hurts the Gloam beside it, when slain where it hangs', () => {
    const powder = foe({ health: 5, explodes: 30 });
    const other = foe({ health: 100 });
    const lit = begin(rowsOf('tm01.mmt', '.g..t..'), { enemies: [{ def: powder, at: at(0, 2) }, { def: other, at: at(0, 3) }], loadout: { power: 10, strike: 5, critChance: 0 } });
    const bang = shoot(lit, orb('moss'), at(1, 2));
    expect(eventOf(bang, 'blast')).toEqual({ kind: 'blast', enemy: 0, cells: [at(0, 2)] });
    // The orb to its left on the ceiling, the gilt under it, and the shot. None matched anything.
    const pops = all(bang, 'pop');
    expect(pops).toHaveLength(1);
    expect(pops[0].cells).toEqual(expect.arrayContaining([at(0, 1), at(1, 1), at(1, 2)]));
    expect(all(bang, 'hurt').map((e) => [e.enemy, e.source, e.amount])).toEqual([[0, 'strike', 5], [1, 'burst', 30], [1, 'strike', 5]]);
    expect(lit.enemies[0].health).toBe(0);
  });

  it('sets off another, and stops there', () => {
    const powder = foe({ health: 5, explodes: 30 });
    const state = begin(rowsOf('.t01.mmt', '.......'), { enemies: [{ def: powder, at: at(0, 2) }, { def: powder, at: at(0, 3) }], loadout: { strike: 5, critChance: 0 } });
    const events = shoot(state, orb('gilt'), at(1, 1));
    expect(all(events, 'blast').map((e) => e.enemy)).toEqual([0, 1]);
    expect(all(events, 'slain').map((e) => e.enemy)).toEqual([0, 1]);
  });

  it('does not when it is dropped', () => {
    const state = begin(rowsOf('tt.ee.mm', '...0...'), { enemies: [{ def: foe({ explodes: 30 }), at: at(1, 3) }] });
    const events = shoot(state, orb('ember'), at(1, 4));
    expect(kinds(events)).toContain('slain');
    expect(kinds(events)).not.toContain('blast');
  });
});

describe('an aura', () => {
  const strike = [{ kind: 'strike', amount: 10, windup: 1 } as const];
  const wounds = (aura: EnemyDef['aura'], apart: string) => {
    const state = begin(rowsOf(apart), { enemies: [{ def: foe({ aura }), at: at(0, 7) }, { def: foe({ pattern: strike }), at: at(0, apart.indexOf('1')) }], missLimit: 99 });
    return all(shoot(state, orb('gilt'), at(1, 0)), 'wound').map((e) => e.amount);
  };
  it('makes the strikes of the others heavier, as far as it reaches', () => {
    expect(wounds({ reach: 2, harm: 1.5 }, 'tmtmt1m0')).toEqual([15]);
    expect(wounds({ reach: 1.5, harm: 1.5 }, 'tmtmt1m0')).toEqual([10]);
  });

  it('does nothing for the one that has it, and goes with it', () => {
    const state = begin(rowsOf('tmtmtmt0'), { enemies: [{ def: foe({ aura: { reach: 9, harm: 3 }, pattern: strike }), at: at(0, 7) }], missLimit: 99 });
    expect(eventOf(shoot(state, orb('gilt'), at(1, 0)), 'wound')?.amount).toBe(10);
  });

  it('lends armour', () => {
    const state = begin(rowsOf('1.0ee.mm', '.......'), { enemies: [{ def: foe({ armour: 1 }), at: at(0, 2) }, { def: foe({ aura: { reach: 2, armour: 6 } }), at: at(0, 0) }], loadout: { power: 10, strike: 5 } });
    expect(all(shoot(state, orb('ember'), freeOne), 'hurt')).toMatchObject([{ enemy: 0, amount: 3 }]);
  });
});

describe('the scale of a chamber', () => {
  const scale: Scale = { health: 2, harm: 1.5, guard: 3, motes: 4 };
  const deep = (def: Partial<EnemyDef>, by: Scale | null = scale) => {
    const state = facing(def);
    const { enemies: _, ...chamber } = { id: 'deep', name: 'Deep', goal: state.goal, rows: state.rows, humours: state.humours, missLimit: 99, enemies: [] };
    return battle.start({ ...chamber, enemies: [{ def: state.enemies[0].def, at: at(0, 2) }], ...(by && { scale: by }) }, state.loadout, { health: 100, phials: 0, curse: 0 }, 1);
  };

  it('multiplies health, strikes and mending, but nothing that is counted in cells', () => {
    const pattern = [{ kind: 'strike', amount: 9, windup: 1 }, { kind: 'mend', amount: 10, windup: 1 }, { kind: 'petrify', amount: 2, windup: 1 }] as EnemyDef['pattern'];
    const state = deep({ health: 200, pattern });
    expect(state.enemies[0]).toMatchObject({ health: 400, maxHealth: 400, intent: { kind: 'strike', amount: 14 } });
    expect(eventOf(shoot(state, orb('gilt'), at(1, 4)), 'wound')?.amount).toBe(14);
    expect(state.enemies[0].intent).toMatchObject({ kind: 'mend', amount: 20 });
    shoot(state, orb('gilt'), at(1, 5));
    expect(state.enemies[0].intent).toMatchObject({ kind: 'petrify', amount: 2 });
  });

  it('multiplies poise and armour, and motes for orbs and the slain', () => {
    const guarded = deep({ poise: 10, armour: 2 });
    guarded.enemies[0].countdown = 1;
    const events = shoot(guarded, orb('ember'), freeTwo);
    // 5 and 20, less 6: under a poise of 30.
    expect(all(events, 'hurt').map((e) => e.amount)).toEqual([5, 14]);
    expect(kinds(events)).not.toContain('stagger');
    const paid = shoot(deep({ health: 1, motes: 7 }), orb('ember'), freeOne);
    expect(all(paid, 'motes').map((e) => e.amount)).toEqual(expect.arrayContaining([3 * MOTES_PER_POP * 4, 28]));
  });

  it('is the same for whatever is called into it, and all 1 if it is not given', () => {
    const lesser = foe({ health: 30 });
    const state = deep({ pattern: [{ kind: 'summon', amount: 1, windup: 1, summons: lesser }] });
    shoot(state, orb('gilt'), at(1, 4));
    expect(state.enemies[1]).toMatchObject({ def: lesser, maxHealth: 60 });
    expect(deep({}, null).scale).toEqual(NO_SCALE);
  });
});
