import { describe, expect, it } from 'vitest';
import { rngOf } from '../core/rng';
import { CHAPEL } from '../data/areas/chapel';
import { chamberFor, hasChamber } from '../world/area';
import { loadoutOf, newCharacter } from '../world/character';
import { battle } from './battle';
import { cellAt, floating, neighbours } from './grid';
import { canCast, RITE_RULES, riteTargets } from './rites';
import { angleTo, begin, eventOf, foe, kinds, orb, rowsOf, shoot } from './test-kit';
import { CHARGE_MAX, CRIT_FACTOR, DRIVE_FACTOR, MOTES_PER_DROP, MOTES_PER_POP, PITCH_POWER, STAGGER_FACTOR } from './tuning';
import {
  HUMOURS,
  ITEM_KINDS,
  MAX_ANGLE,
  SHOT_KINDS,
  type BattleEvent,
  type BattleState,
  type Command,
  type EquippedRite,
  type Loadout,
  type Perk,
  type PerkGift,
  type PerkTrigger,
  type RiteEffect,
  type ShotKind,
} from './types';

const all = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) => events.filter((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);
const at = (row: number, col: number) => ({ row, col });
const sling = (shot: ShotKind, pressWeight = 1): Partial<Loadout> => ({ sling: { id: shot, shot, pressWeight } });
const perks = (...list: Perk[]): Partial<Loadout> => ({ perks: list.map((p) => ({ ...p, from: 'test-charm' })) });
/** The first angle whose trace passes, straight up first. */
function angleWhere(state: BattleState, test: (t: ReturnType<typeof battle.trace>) => boolean): number {
  for (let a = 0; a <= MAX_ANGLE; a += 0.004) for (const angle of [a, -a]) if (test(battle.trace(state, angle))) return angle;
  throw new Error('no such shot');
}
const fire = (state: BattleState, angle: number) => battle.act(state, { kind: 'fire', angle });

describe('shatter', () => {
  it('breaks the orb it touches, rests in its place, and pays and hurts for it', () => {
    const state = begin(rowsOf('tt0m.ttt'), { enemies: [{ def: foe({ weakness: 'moss' }), at: at(0, 2) }], loadout: { ...sling('shatter'), power: 10, strike: 0 } });
    const flight = battle.trace(state, angleTo(state, at(0, 3)));
    expect(flight).toMatchObject({ lands: at(0, 3), through: at(0, 3) });
    const events = shoot(state, orb('gilt'), at(0, 3));
    expect(kinds(events).slice(0, 3)).toEqual(['shot', 'pop', 'attach']);
    expect(eventOf(events, 'pop')).toEqual({ kind: 'pop', cells: [at(0, 3)], humour: 'moss' });
    expect(cellAt(state.rows, at(0, 3))).toEqual(orb('gilt'));
    expect(all(events, 'hurt').map((e) => [e.source, e.amount, e.weak])).toEqual([['free', 20, true]]);
    expect(state.player.motes).toBe(MOTES_PER_POP);
  });

  it('matches from where it comes to rest', () => {
    const state = begin(rowsOf('ttteegmm'), { loadout: sling('shatter') });
    const events = shoot(state, orb('ember'), at(0, 5));
    expect(all(events, 'pop').map((e) => e.cells.length)).toEqual([1, 3]);
    expect(eventOf(events, 'miss')).toBeUndefined();
  });

  it('is a miss when the orb it broke is all it freed, and a miss weighs what the sling says', () => {
    const state = begin(rowsOf('tmtmtmtm'), { loadout: sling('shatter', 2), missLimit: 5 });
    expect(eventOf(shoot(state, orb('gilt'), at(0, 3)), 'miss')).toEqual({ kind: 'miss', misses: 2, limit: 5 });
    shoot(state, orb('gilt'), at(0, 6));
    // Two more would be six: it stops at the limit, and the Press comes.
    const events = shoot(state, orb('gilt'), at(0, 1));
    expect(eventOf(events, 'miss')).toEqual({ kind: 'miss', misses: 5, limit: 5 });
    expect(state).toMatchObject({ misses: 0, pressed: 1 });
  });

  it('only breaks a chain, and stops in front of stone', () => {
    const chained = begin(rowsOf('tttLtttt'), { loadout: sling('shatter') });
    const angle = angleWhere(chained, (t) => t.through?.col === 3);
    expect(battle.trace(chained, angle).lands?.row).toBe(1);
    chained.loaded = orb('gilt');
    fire(chained, angle);
    expect(cellAt(chained.rows, at(0, 3))).toEqual(orb('ember'));
    const stone = begin(rowsOf('########'), { loadout: sling('shatter') });
    expect(battle.trace(stone, 0)).toEqual(battle.trace(begin(rowsOf('########')), 0));
  });

  it('sets off an ember orb', () => {
    const state = begin(rowsOf('tttBtttt'), { loadout: sling('shatter') });
    expect(all(shoot(state, orb('gilt'), at(0, 3)), 'pop').map((e) => e.cells)).toEqual([[at(0, 3)], [at(0, 2), at(0, 4)]]);
  });
});

describe('needle', () => {
  // A fogged orb hanging in the open, with room above it.
  const fogged = () => {
    const state = begin(rowsOf('t......t', 't.....t', 't......t', 't..F..t', 't......t'), { loadout: sling('needle') });
    state.rows[3][2] = state.rows[2][2] = state.rows[1][1] = state.rows[0][1] = { kind: 'stone' };
    return state;
  };

  it('goes through fog, lifting it, and lands behind', () => {
    const state = fogged();
    const angle = angleWhere(state, (t) => t.through !== undefined);
    const flight = battle.trace(state, angle);
    expect(flight.through).toEqual(at(3, 3));
    expect(flight.lands!.row).toBeLessThan(3);
    // It only has corners at the walls.
    expect(flight.points).toHaveLength(2);
    state.loaded = orb('gilt');
    const events = fire(state, angle);
    expect(eventOf(events, 'attach')?.at).toEqual(flight.lands);
    expect(eventOf(events, 'reveal')).toEqual({ kind: 'reveal', at: at(3, 3), cell: orb('ember') });
  });

  it('stops in front of anything else, and of fog with no room behind', () => {
    const clear = fogged();
    clear.rows[3][3] = { kind: 'orb', humour: 'ember' };
    expect(battle.trace(clear, 0)).toMatchObject({ lands: { row: 4 } });
    expect(battle.trace(clear, 0).through).toBeUndefined();
    const packed = begin(rowsOf('tttttttt', 'mmmmmmm', 'tttttttt', 'FFFFFFF'), { loadout: sling('needle') });
    for (let a = -1; a <= 1; a += 0.05) expect(battle.trace(packed, a).through).toBeUndefined();
  });

  it('goes through an enemy when, and only when, it is about to crit, and the guide knows', () => {
    let pierced = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const state = begin(rowsOf('t......t', 't.....t', 't......t', 't..0..t', 't......t'), {
        seed,
        enemies: [{ def: foe({ rooted: true }), at: at(3, 3) }],
        loadout: { ...sling('needle'), critChance: 0.5, strike: 5, power: 0 },
      });
      state.loaded = orb('gilt');
      const { through, lands } = battle.trace(state, 0);
      const events = fire(state, 0);
      expect(eventOf(events, 'attach')?.at).toEqual(lands);
      expect(eventOf(events, 'hurt')).toMatchObject({ source: 'strike', crit: through !== undefined, amount: through ? 10 : 5 });
      if (through) {
        pierced++;
        expect(lands!.row).toBeLessThan(3);
      }
    }
    expect(pierced).toBeGreaterThan(15);
    expect(pierced).toBeLessThan(45);
  });
});

describe('needle, with no room behind', () => {
  /** An enemy in the front row of a full clot. */
  const packed = (critChance: number) => {
    const state = begin(rowsOf('tttttttt', 'mmmmmmm', 'ggg0gggg'), { enemies: [{ def: foe(), at: at(2, 3) }], loadout: { ...sling('needle'), critChance, strike: 10, power: 0 } });
    state.loaded = orb('tide');
    return state;
  };

  it('drives a crit in for more, from in front, and the guide says so', () => {
    const state = packed(1);
    const flight = battle.trace(state, 0);
    expect(flight).toMatchObject({ drives: at(2, 3), lands: { row: 3 } });
    expect(flight.through).toBeUndefined();
    const events = fire(state, 0);
    expect(eventOf(events, 'attach')?.at).toEqual(flight.lands);
    expect(eventOf(events, 'hurt')).toMatchObject({ source: 'strike', crit: true, amount: 10 * CRIT_FACTOR * DRIVE_FACTOR });
  });

  it('is an ordinary strike without the crit, and an ordinary crit from any other sling', () => {
    const dull = packed(0);
    expect(battle.trace(dull, 0).drives).toBeUndefined();
    expect(eventOf(fire(dull, 0), 'hurt')).toMatchObject({ crit: false, amount: 10 });
    const plain = packed(1);
    plain.loadout.sling = { id: 'plain', shot: 'plain', pressWeight: 1 };
    expect(battle.trace(plain, 0).drives).toBeUndefined();
    expect(eventOf(fire(plain, 0), 'hurt')).toMatchObject({ crit: true, amount: 10 * CRIT_FACTOR });
  });
});

describe('an ember shot', () => {
  const ember = { kind: 'ember' } as const;

  it('bursts where it lands though it matches nothing, frees what it touches, and is no miss', () => {
    const state = begin(rowsOf('ttgmmgtt', 'gtmgtmg'), { missLimit: 5 });
    const events = shoot(state, ember, at(2, 3));
    expect(eventOf(events, 'attach')?.cell).toEqual({ kind: 'orb', humour: 'ember', mod: 'ember' });
    expect(all(events, 'pop').map((e) => e.cells)).toEqual([[at(2, 3)], [at(1, 2), at(1, 3)]]);
    expect(eventOf(events, 'miss')).toBeUndefined();
    expect(cellAt(state.rows, at(2, 3))).toBeNull();
  });

  it('bursts once if it matches as well', () => {
    const events = shoot(begin(rowsOf('ttgeemtt')), ember, at(1, 3));
    expect(all(events, 'pop').map((e) => [e.humour, e.cells.length])).toEqual([['ember', 3]]);
    const beside = shoot(begin(rowsOf('ttgemett', '..eg...')), ember, at(1, 1));
    expect(all(beside, 'pop').flatMap((e) => e.cells).filter((c) => c.row === 1 && c.col === 1)).toHaveLength(1);
  });

  it('hurts the Gloam it lands against, by what it frees', () => {
    const state = begin(rowsOf('ttg0mgtt'), { enemies: [{ def: foe(), at: at(0, 3) }], loadout: { power: 10, strike: 0 } });
    const events = shoot(state, ember, at(1, 3));
    // Itself, and the orb beside them both.
    expect(all(events, 'hurt').map((e) => [e.source, e.amount])).toEqual([['free', 20]]);
  });

  it('leaves an ember orb already in the clot alone until it is popped', () => {
    const state = begin(rowsOf('ttmBmgtt'));
    shoot(state, orb('gilt'), at(1, 3));
    expect(cellAt(state.rows, at(0, 3))).toMatchObject({ mod: 'ember' });
  });
});

describe('against armour, shields and hiding', () => {
  const ember = { kind: 'ember' } as const;
  const front = (def: Parameters<typeof foe>[0], loadout: Partial<Loadout> = {}) => {
    const state = begin(rowsOf('tttttttt', 'mmmmmmm', 'ggg0gggg'), { enemies: [{ def: foe({ rooted: true, ...def }), at: at(2, 3) }], loadout: { ...sling('needle'), critChance: 1, strike: 10, power: 10, ...loadout } });
    state.loaded = orb('tide');
    return state;
  };
  const hiding = { hides: 1, pattern: [{ kind: 'strike', amount: 1, windup: 4 } as const] };
  const guarded: Array<[string, Parameters<typeof foe>[0]]> = [['a shield', { shield: 'ember' }], ['hiding', hiding]];

  it('armour dulls what is freed, and not a strike, a driven needle, a bolt or a charm', () => {
    const state = front({ armour: 500 });
    expect(all(fire(state, 0), 'hurt').map((e) => [e.source, e.amount])).toEqual([['strike', 10 * CRIT_FACTOR * DRIVE_FACTOR]]);
    const burst = begin(rowsOf('ttg0mgtt'), { enemies: [{ def: foe({ armour: 500 }), at: at(0, 3) }], loadout: { power: 10, strike: 0 } });
    expect(all(shoot(burst, ember, at(1, 3)), 'hurt').map((e) => e.amount)).toEqual([1]);
    const rite = front({ armour: 500 }, { rites: [{ id: 'b', cost: 1, effect: { kind: 'bolt', power: 3 } }] });
    rite.charge = 9;
    expect(eventOf(battle.act(rite, { kind: 'rite', slot: 0, target: at(2, 3) }), 'hurt')).toMatchObject({ source: 'rite', amount: 30 });
  });

  it.each(guarded)('%s: the guide promises a needle nothing, and a bolt cannot be wasted on it', (_, def) => {
    const state = front(def, { rites: [{ id: 'b', cost: 1, effect: { kind: 'bolt', power: 3 } }] });
    state.charge = 9;
    const { drives, through } = battle.trace(state, 0);
    expect([drives, through]).toEqual([undefined, undefined]);
    expect(riteTargets(state, 0)).toEqual([]);
    expect(battle.act(state, { kind: 'rite', slot: 0, target: at(2, 3) })).toEqual([]);
    expect(kinds(fire(state, 0))).not.toContain('hurt');
  });

  it.each(guarded)('%s: a charm that would hurt it stays quiet', (_, def) => {
    const state = front(def, perks({ kind: 'trigger', when: { on: 'phial' }, gift: { give: 'hurt', power: 1 } }));
    state.player.health = 10;
    expect(kinds(battle.act(state, { kind: 'phial' }))).toEqual(['heal']);
  });

  it('an ember shot breaks a shield of Ember by landing beside it, or of whatever it frees there', () => {
    for (const shield of ['ember', 'moss'] as const) {
      const state = begin(rowsOf('ttg0mgtt'), { enemies: [{ def: foe({ shield }), at: at(0, 3) }] });
      expect(all(shoot(state, ember, at(1, 3)), 'shield')).toEqual([{ kind: 'shield', enemy: 0, up: false }]);
    }
  });
});

describe('twin', () => {
  it('throws the loaded orb and the next, and settles both in one turn', () => {
    const state = begin(rowsOf('ttgeemmm'), { loadout: sling('twin') });
    [state.loaded, state.queue[0]] = [orb('gilt'), orb('gilt')];
    const { second, ...first } = battle.trace(state, 0);
    expect(first.lands).not.toEqual(second!.lands);
    const events = fire(state, 0);
    expect(kinds(events).slice(0, 4)).toEqual(['shot', 'shot', 'attach', 'attach']);
    expect(all(events, 'shot').map((e) => e.trace)).toEqual([first, second]);
    expect(all(events, 'attach').map((e) => e.at)).toEqual([first.lands, second!.lands]);
    expect(all(events, 'miss')).toHaveLength(1);
    expect(state.turn).toBe(1);
    expect(state.queue).toHaveLength(state.loadout.queueDepth);
  });

  it('can match with itself', () => {
    const state = begin(rowsOf('tttgmttt'), { loadout: sling('twin') });
    [state.loaded, state.queue[0]] = [orb('gilt'), orb('gilt')];
    const angle = angleWhere(state, (t) => neighbours(at(0, 3)).some((n) => n.row === t.lands?.row && n.col === t.lands.col) && neighbours(t.lands!).some((n) => n.row === t.second?.lands?.row && n.col === t.second.lands.col));
    expect(eventOf(fire(state, angle), 'pop')?.cells).toHaveLength(3);
  });

  it('keeps both inside the field at the steepest aim', () => {
    const state = begin(rowsOf('tttttttt'), { loadout: sling('twin') });
    for (const a of [-MAX_ANGLE, MAX_ANGLE]) {
      const { lands, second } = battle.trace(state, a);
      expect(lands).not.toBeNull();
      expect(second!.lands).not.toEqual(lands);
    }
  });
});

describe('lob', () => {
  // Row 3 is a front line hung from the sides, with nothing behind it.
  const curtain = () => begin(rowsOf('t......t', 't.....t', 't......t', 'ttttttt'), { loadout: sling('lob') });

  it('comes down in the row behind the one it would have stopped at', () => {
    const state = curtain();
    expect(battle.trace(begin(state.rows), 0).lands?.row).toBe(4);
    const { lands, through, points } = battle.trace(state, 0);
    expect(through?.row).toBe(3);
    expect(lands?.row).toBe(2);
    expect(points).toHaveLength(2);
    state.loaded = orb('gilt');
    expect(eventOf(fire(state, 0), 'attach')?.at).toEqual(lands);
  });

  it('lands in front when the row behind is full, or there is no row behind', () => {
    for (const rows of [rowsOf('tttttttt', 'mmmmmmm'), rowsOf('tttttttt')]) {
      expect(battle.trace(begin(rows, { loadout: sling('lob') }), 0)).toEqual(battle.trace(begin(rows), 0));
    }
  });
});

describe('charge', () => {
  const rite: EquippedRite = { id: 'test', cost: 10, effect: { kind: 'ward' } };

  it('rises with every orb freed or dropped, by the rate, to its limit', () => {
    const state = begin(rowsOf('tt.ee.mm', '...t...', '...tm...'), { loadout: { rites: [rite], chargeRate: 1.25 } });
    expect(state).toMatchObject({ charge: 0, chargeMax: CHARGE_MAX });
    expect(eventOf(shoot(state, orb('ember'), at(1, 4)), 'charge')).toEqual({ kind: 'charge', amount: 7.5, charge: 7.5, max: CHARGE_MAX });
    const full = begin(rowsOf('ttteemmm'), { loadout: { rites: [rite] } });
    full.charge = CHARGE_MAX - 1;
    expect(eventOf(shoot(full, orb('ember'), at(1, 3)), 'charge')).toMatchObject({ amount: 1, charge: CHARGE_MAX });
  });

  it('is not kept without a rite', () => {
    const state = begin(rowsOf('ttteemmm'));
    expect(eventOf(shoot(state, orb('ember'), at(1, 3)), 'charge')).toBeUndefined();
    expect(state).toMatchObject({ charge: 0, chargeMax: 0 });
  });
});

describe('rites', () => {
  /** A chamber with one rite, and charge for it. */
  const with_ = (effect: RiteEffect, rows = rowsOf('ttteemmm'), options: Parameters<typeof begin>[1] = {}) => {
    const state = begin(rows, { missLimit: 99, ...options, loadout: { ...options.loadout, rites: [{ id: 'test', cost: 20, effect }] } });
    state.charge = 30;
    return state;
  };
  const cast = (state: BattleState, target?: Extract<Command, { kind: 'rite' }>['target']) => battle.act(state, { kind: 'rite', slot: 0, ...(target !== undefined && { target }) });
  const striker = (amount = 20, windup = 1) => foe({ rooted: true, pattern: [{ kind: 'strike', amount, windup }] });

  it('cost charge, are refused without it, and are refused in a slot with nothing in it', () => {
    const state = with_({ kind: 'ward' });
    const events = cast(state);
    expect(events.slice(0, 2)).toEqual([
      { kind: 'rite', slot: 0, id: 'test', effect: 'ward', cells: [], enemies: [] },
      { kind: 'charge', amount: -20, charge: 10, max: CHARGE_MAX },
    ]);
    state.boons = { ...state.boons, ward: 0 };
    expect(canCast(state, 0)).toBe(false);
    expect(cast(state)).toEqual([]);
    expect(battle.act(state, { kind: 'rite', slot: 1 })).toEqual([]);
  });

  it.each(['ember', 'wild'] as const)('load: puts a %s shot in the sling, for free', (shot) => {
    const state = with_({ kind: 'load', shot });
    state.loaded = orb('tide');
    expect(eventOf(cast(state), 'queue')?.loaded).toEqual({ kind: shot });
    expect(state).toMatchObject({ loaded: { kind: shot }, turn: 0 });
    state.charge = 30;
    expect(cast(state)).toEqual([]);
  });

  it('unbind: frees every orb of a humour, hurting the Gloam, and takes the turn', () => {
    const state = with_({ kind: 'unbind' }, rowsOf('te0e.mmt', 'm.....e', 'e......m'), { enemies: [{ def: striker(), at: at(0, 2) }], loadout: { power: 10 } });
    state.loaded = orb('moss');
    const events = cast(state, 'ember');
    expect(eventOf(events, 'rite')?.cells).toEqual([at(0, 1), at(0, 3), at(1, 6), at(2, 0)]);
    expect(eventOf(events, 'pop')).toMatchObject({ humour: 'ember', cells: [at(0, 1), at(0, 3), at(1, 6), at(2, 0)] });
    expect(eventOf(events, 'fall')?.cells.map((c) => c.at)).toEqual([at(2, 7)]);
    expect(eventOf(events, 'hurt')).toMatchObject({ source: 'free', amount: 20 });
    expect(kinds(events)).toContain('wound');
    expect(kinds(events)).not.toContain('miss');
    // What it frees does not feed it, and the shot in the sling stays there.
    expect(all(events, 'charge').map((e) => e.amount)).toEqual([-20]);
    expect(state).toMatchObject({ turn: 1, loaded: orb('moss') });
  });

  it('unbind: takes a cell for its humour, and nothing else', () => {
    const state = with_({ kind: 'unbind' }, rowsOf('ttt#emmm'));
    expect(cast(state)).toEqual([]);
    expect(cast(state, 'dusk')).toEqual([]);
    expect(cast(state, at(0, 3))).toEqual([]);
    expect(eventOf(cast(state, at(0, 4)), 'pop')?.humour).toBe('ember');
  });

  it('unbind: can win', () => {
    expect(cast(with_({ kind: 'unbind' }, rowsOf('e..e..e.')), 'ember').at(-1)).toMatchObject({ kind: 'end', phase: 'won' });
  });

  it('still: the next phase passes with no countdown moved and nothing done', () => {
    const state = with_({ kind: 'still', phases: 1 }, rowsOf('tmtm.mt0'), { enemies: [{ def: striker(), at: at(0, 7) }] });
    expect(eventOf(cast(state), 'rite')?.enemies).toEqual([0]);
    let events = shoot(state, orb('gilt'), at(1, 0));
    expect(eventOf(events, 'act')).toBeUndefined();
    expect(eventOf(events, 'boon')).toEqual({ kind: 'boon', boon: 'still', left: 0 });
    expect(state.enemies[0].countdown).toBe(1);
    events = shoot(state, orb('gilt'), at(1, 2));
    expect(eventOf(events, 'act')).toBeDefined();
  });

  it('lamplight: lifts all fog and shows the deep queue until the chamber ends', () => {
    const state = with_({ kind: 'lamplight', depth: 5 }, rowsOf('tFt.mFmt'));
    const events = cast(state);
    expect(all(events, 'reveal')).toHaveLength(2);
    expect(eventOf(events, 'queue')?.queue).toHaveLength(5);
    shoot(state, orb('gilt'), at(1, 0));
    expect(state.queue).toHaveLength(5);
    state.charge = 30;
    expect(cast(state)).toEqual([]);
  });

  it('reprieve: takes back rows of the Press, as many as there are', () => {
    const state = with_({ kind: 'reprieve', rows: 2 });
    expect(cast(state)).toEqual([]);
    [state.pressed, state.scroll] = [3, -3];
    expect(eventOf(cast(state), 'scroll')).toEqual({ kind: 'scroll', by: -2, scroll: -1, reason: 'pushback' });
    state.charge = 30;
    expect(eventOf(cast(state), 'scroll')).toMatchObject({ by: -1, scroll: 0 });
    expect(state.pressed).toBe(0);
  });

  it('bolt: hurts one enemy for a multiple of power, can parry, and takes the turn', () => {
    const enemies = [{ def: foe({ health: 200, poise: 60, pattern: [{ kind: 'strike', amount: 20, windup: 1 }] }), at: at(0, 0) }, { def: foe(), at: at(0, 1) }];
    const state = with_({ kind: 'bolt', power: 6 }, rowsOf('01ttemmm'), { enemies, loadout: { power: 10 } });
    expect(riteTargets(state, 0)).toEqual([at(0, 0), at(0, 1)]);
    expect(cast(state, at(0, 4))).toEqual([]);
    const events = cast(state, at(0, 0));
    expect(all(events, 'hurt')).toEqual([{ kind: 'hurt', enemy: 0, amount: 60 * STAGGER_FACTOR, source: 'rite', crit: false, weak: false, health: 200 - 90 }]);
    expect(eventOf(events, 'stagger')).toBeDefined();
    expect(state).toMatchObject({ turn: 1, player: { health: 100 }, misses: 0 });
  });

  it('ward: halves the next strike, and only that', () => {
    const state = with_({ kind: 'ward' }, rowsOf('tmtm.mt0'), { enemies: [{ def: striker(21), at: at(0, 7) }] });
    cast(state);
    expect(eventOf(shoot(state, orb('gilt'), at(1, 0)), 'wound')).toMatchObject({ amount: 11, health: 89 });
    expect(eventOf(shoot(state, orb('gilt'), at(1, 2)), 'wound')).toMatchObject({ amount: 21 });
  });

  it('mend: gives health back over its turns', () => {
    const state = with_({ kind: 'mend', share: 0.3, turns: 3 }, rowsOf('tmtmtmtm'), { health: 50 });
    expect(eventOf(cast(state), 'heal')).toBeUndefined();
    const healed = [0, 1, 2, 3].map((col) => eventOf(shoot(state, orb('gilt'), at(1, col * 2)), 'heal')?.amount);
    expect(healed).toEqual([10, 10, 10, undefined]);
    expect(state.player.health).toBe(80);
    const well = with_({ kind: 'mend', share: 0.3, turns: 3 });
    expect(cast(well)).toEqual([]);
  });

  it('absolve: makes a stone or cursed orb ordinary, and those touching it', () => {
    const state = with_({ kind: 'absolve' }, rowsOf('t##Ctm#t'));
    expect(riteTargets(state, 0)).toEqual([at(0, 1), at(0, 2), at(0, 3), at(0, 6)]);
    expect(cast(state, at(0, 0))).toEqual([]);
    expect(all(cast(state, at(0, 2)), 'reveal').map((e) => e.at)).toEqual([at(0, 2), at(0, 1), at(0, 3)]);
    expect(cellAt(state.rows, at(0, 3))).toEqual(orb('ember'));
    for (const col of [1, 2]) expect(['tide', 'moss', 'ember']).toContain((cellAt(state.rows, at(0, col)) as { humour: string }).humour);
    expect(cellAt(state.rows, at(0, 6))).toEqual({ kind: 'stone' });
  });
});

describe('perks that go off', () => {
  const trigger = (when: PerkTrigger, gift: PerkGift): Partial<Loadout> => perks({ kind: 'trigger', when, gift });
  const pay: PerkGift = { give: 'motes', amount: 7 };
  const fired = (events: BattleEvent[]) => all(events, 'perk').length;
  /** An enemy beside the match, about to do something. */
  const fight = (loadout: Partial<Loadout>, def: Parameters<typeof foe>[0] = {}) =>
    begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe({ pattern: [{ kind: 'strike', amount: 20, windup: 1 }], ...def }), at: at(0, 2) }], loadout: { power: 10, strike: 5, critChance: 0, ...loadout }, missLimit: 99 });

  it('on parry', () => {
    const load = trigger({ on: 'parry' }, pay);
    const events = shoot(fight(load, { poise: 10 }), orb('ember'), at(1, 3));
    expect(eventOf(events, 'perk')).toEqual({ kind: 'perk', index: 0, from: 'test-charm' });
    expect(fired(shoot(fight(load), orb('ember'), at(1, 3)))).toBe(0);
  });

  it('on slay, once for each, however they die', () => {
    const load = trigger({ on: 'slay' }, pay);
    expect(fired(shoot(fight(load, { health: 1 }), orb('ember'), at(1, 3)))).toBe(1);
    const def = foe();
    const dropped = begin(rowsOf('tt.ee.mm', '...0...', '...1....'), { enemies: [{ def, at: at(1, 3) }, { def, at: at(2, 3) }], loadout: load });
    expect(fired(shoot(dropped, orb('ember'), at(1, 4)))).toBe(2);
  });

  it('on crit', () => {
    for (const critChance of [0, 1]) expect(fired(shoot(fight({ ...trigger({ on: 'crit' }, pay), critChance }), orb('gilt'), at(1, 1)))).toBe(critChance);
  });

  it('on a pop or a drop of enough orbs', () => {
    const go = (when: PerkTrigger) => fired(shoot(begin(rowsOf('tt.ee.mm', '...t...', '...tm...'), { loadout: trigger(when, pay) }), orb('ember'), at(1, 4)));
    expect([3, 4].map((least) => go({ on: 'pop', least }))).toEqual([1, 0]);
    expect([3, 4].map((least) => go({ on: 'drop', least }))).toEqual([1, 0]);
  });

  it('on wound', () => {
    const events = shoot(fight(trigger({ on: 'wound' }, pay)), orb('gilt'), at(1, 6));
    expect(kinds(events).filter((k) => k === 'wound' || k === 'perk')).toEqual(['wound', 'perk']);
  });

  it('on phial', () => {
    const state = begin(rowsOf('ttteemmm'), { health: 50, loadout: trigger({ on: 'phial' }, pay) });
    expect(kinds(battle.act(state, { kind: 'phial' }))).toEqual(['heal', 'perk', 'motes']);
  });

  it('on start, before the first shot', () => {
    expect(begin(rowsOf('ttteemmm'), { loadout: trigger({ on: 'start' }, { give: 'shot', shot: 'wild' }) }).loaded).toEqual({ kind: 'wild' });
    expect(begin(rowsOf('ttteemmm'), { loadout: trigger({ on: 'start' }, { give: 'ward' }) }).boons.ward).toBe(1);
  });

  describe('give', () => {
    /** Each on a turn that pops three. */
    const pop = (gift: PerkGift, change: (state: BattleState) => void = () => {}, more: Partial<Loadout> = {}) => {
      const state = fight({ ...trigger({ on: 'pop', least: 3 }, gift), ...more }, { rooted: true, pattern: [{ kind: 'strike', amount: 1, windup: 99 }] });
      change(state);
      return { state, events: shoot(state, orb('ember'), at(1, 3)) };
    };

    it('motes, with the loadout gain', () => {
      expect(pop(pay, undefined, { moteGain: 2 }).state.player.motes).toBe(2 * (7 + 3 * MOTES_PER_POP));
    });
    it('heal, and nothing at full health', () => {
      expect(eventOf(pop({ give: 'heal', amount: 15 }, (s) => (s.player.health = 50)).events, 'heal')).toMatchObject({ amount: 15, health: 65, source: 'perk' });
      expect(fired(pop({ give: 'heal', amount: 15 }).events)).toBe(0);
      // The same by the share of what there could be.
      const mended = pop({ give: 'mend', share: 0.06 }, (s) => (s.player.health = 50));
      expect(eventOf(mended.events, 'heal')).toMatchObject({ amount: Math.round(mended.state.player.maxHealth * 0.06), source: 'perk' });
      expect(fired(pop({ give: 'mend', share: 0.06 }).events)).toBe(0);
    });
    it('charge, and nothing without a rite', () => {
      const rites: EquippedRite[] = [{ id: 'test', cost: 9, effect: { kind: 'ward' } }];
      expect(pop({ give: 'charge', amount: 5 }, undefined, { rites }).state.charge).toBe(8);
      expect(fired(pop({ give: 'charge', amount: 5 }).events)).toBe(0);
    });
    it('a ward', () => {
      expect(pop({ give: 'ward' }).state.boons.ward).toBe(1);
    });
    it('a shot, loaded next', () => {
      const { state, events } = pop({ give: 'shot', shot: 'ember' });
      expect(state.loaded).toEqual({ kind: 'ember' });
      expect(events.at(-1)).toMatchObject({ kind: 'queue', loaded: { kind: 'ember' } });
    });
    it('rows of the Press', () => {
      const { state } = pop({ give: 'pushback', rows: 2 }, (s) => ([s.pressed, s.scroll] = [3, -3]));
      expect(state).toMatchObject({ pressed: 1, scroll: -1 });
    });
    it('a cleansing, short of undoing hollowing', () => {
      expect(eventOf(pop({ give: 'cleanse', amount: 30 }, (s) => (s.player.curse = 50)).events, 'curse')).toEqual({ kind: 'curse', amount: -30, curse: 20, hollowed: false });
      expect(fired(pop({ give: 'cleanse', amount: 30 }, (s) => Object.assign(s.player, { curse: 100, hollowed: true })).events)).toBe(0);
    });
    it('harm to all the Gloam, which may win', () => {
      const { events } = pop({ give: 'hurt', power: 2 });
      expect(all(events, 'hurt').map((e) => [e.source, e.amount])).toEqual([['free', 10], ['perk', 20]]);
      const load = trigger({ on: 'pop', least: 3 }, { give: 'hurt', power: 2 });
      const last = begin(rowsOf('...ee..0'), { goal: { kind: 'slay' }, enemies: [{ def: foe({ health: 20 }), at: at(0, 7) }], loadout: { ...load, power: 10 } });
      expect(shoot(last, orb('ember'), at(1, 3)).at(-1)).toMatchObject({ kind: 'end', phase: 'won' });
    });
    it('harm to the one that struck, which may win too', () => {
      const load = { ...trigger({ on: 'wound' }, { give: 'hurt', power: 1 }), power: 10 };
      const def = foe({ health: 10, pattern: [{ kind: 'strike', amount: 5, windup: 1 }] });
      const state = begin(rowsOf('tmtm.m10'), { goal: { kind: 'slay' }, enemies: [{ def, at: at(0, 7) }, { def, at: at(0, 6) }], loadout: load });
      const events = shoot(state, orb('gilt'), at(1, 0));
      expect(all(events, 'hurt').map((e) => e.enemy)).toEqual([0, 1]);
      expect(events.at(-1)).toMatchObject({ kind: 'end', phase: 'won' });
      expect(state.player.health).toBe(90);
    });
  });
});

describe('perks that change a number', () => {
  const hit = (perk: Perk | null, shot: Parameters<typeof shoot>[1], where: ReturnType<typeof at>, change: (state: BattleState) => void = () => {}, def: Parameters<typeof foe>[0] = {}) => {
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe({ rooted: true, ...def }), at: at(0, 2) }], loadout: { power: 10, strike: 5, critChance: 0, ...(perk && perks(perk)) }, missLimit: 99 });
    change(state);
    return { state, events: shoot(state, shot, where) };
  };
  const amounts = (events: BattleEvent[]) => all(events, 'hurt').map((e) => e.amount);

  it('lastLight: holds at 1 health, once a chamber', () => {
    const def = foe({ pattern: [{ kind: 'strike', amount: 500, windup: 1 }] });
    const state = begin(rowsOf('tmtm.mt0'), { enemies: [{ def, at: at(0, 7) }], loadout: perks({ kind: 'lastLight' }), missLimit: 99 });
    const events = shoot(state, orb('gilt'), at(1, 0));
    expect(eventOf(events, 'wound')).toMatchObject({ health: 1 });
    expect(eventOf(events, 'perk')).toBeDefined();
    expect(shoot(state, orb('gilt'), at(1, 2)).at(-1)).toMatchObject({ phase: 'lost', cause: 'health' });
  });

  it('humourPower: only its humour', () => {
    expect(amounts(hit({ kind: 'humourPower', humour: 'ember', factor: 1.5 }, orb('ember'), at(1, 3)).events)).toEqual([15]);
    expect(amounts(hit({ kind: 'humourPower', humour: 'tide', factor: 1.5 }, orb('ember'), at(1, 3)).events)).toEqual([10]);
  });

  it('bankStrike: only off a wall', () => {
    const strike = (banked: boolean) => {
      const state = hit({ kind: 'bankStrike', factor: 3 }, orb('gilt'), at(1, 6)).state;
      state.loaded = orb('gilt');
      return amounts(fire(state, angleWhere(state, (t) => t.points.length > 2 === banked && t.lands?.row === 1 && t.lands.col === 1)));
    };
    expect(strike(false)).toEqual([5]);
    expect(strike(true)).toEqual([15]);
  });

  it('desperate: at or below its share of health', () => {
    const perk: Perk = { kind: 'desperate', below: 0.3, factor: 2 };
    expect(amounts(hit(perk, orb('ember'), at(1, 3), (s) => (s.player.health = 30)).events)).toEqual([20]);
    expect(amounts(hit(perk, orb('ember'), at(1, 3), (s) => (s.player.health = 31)).events)).toEqual([10]);
  });

  it('hollowPower: only while hollowed', () => {
    const perk: Perk = { kind: 'hollowPower', factor: 1.5 };
    expect(amounts(hit(perk, orb('ember'), at(1, 3), (s) => (s.player.hollowed = true)).events)).toEqual([15]);
    expect(amounts(hit(perk, orb('ember'), at(1, 3)).events)).toEqual([10]);
  });

  it('dropMotes: orbs that fall, not those that pop', () => {
    const state = begin(rowsOf('tt.ee.mm', '...t...'), { loadout: perks({ kind: 'dropMotes', factor: 3 }) });
    shoot(state, orb('ember'), at(1, 4));
    expect(state.player.motes).toBe(3 * MOTES_PER_POP + 3 * MOTES_PER_DROP);
  });

  it('wholeMotes: at full health only', () => {
    const motes = (health: number) => {
      const state = begin(rowsOf('ttteemmm'), { health, loadout: perks({ kind: 'wholeMotes', factor: 2 }) });
      shoot(state, orb('ember'), at(1, 3));
      return state.player.motes;
    };
    expect([motes(100), motes(99)]).toEqual([6 * MOTES_PER_POP, 3 * MOTES_PER_POP]);
  });

  it('missLimit: more or fewer, never none', () => {
    const limit = (by: number) => begin(rowsOf('ttteemmm'), { loadout: perks({ kind: 'missLimit', by }), missLimit: 5 }).missLimit;
    expect([limit(2), limit(-1), limit(-9)]).toEqual([7, 4, 1]);
  });

  it('pushbackAt: a smaller clear takes back a row', () => {
    const state = begin(rowsOf('ttteemmm'), { loadout: perks({ kind: 'pushbackAt', freed: 3 }) });
    [state.pressed, state.scroll] = [1, -1];
    shoot(state, orb('ember'), at(1, 3));
    expect(state.pressed).toBe(0);
  });

  it('curseResist: takes on less', () => {
    const state = begin(rowsOf('tttCCmmm'), { loadout: perks({ kind: 'curseResist', factor: 0.5 }) });
    expect(eventOf(shoot(state, orb('ember'), at(1, 3)), 'curse')).toMatchObject({ amount: 12 });
  });

  it('easyParry and riposte: less to parry, more for parrying', () => {
    const def = { poise: 20, pattern: [{ kind: 'strike' as const, amount: 1, windup: 1 }] };
    expect(eventOf(hit(null, orb('ember'), at(1, 3), undefined, def).events, 'stagger')).toBeUndefined();
    expect(eventOf(hit({ kind: 'easyParry', factor: 0.5 }, orb('ember'), at(1, 3), undefined, def).events, 'stagger')).toBeDefined();
    expect(amounts(hit({ kind: 'riposte', factor: 2 }, orb('ember'), at(1, 3), undefined, { ...def, poise: 10 }).events)).toEqual([10 * STAGGER_FACTOR * 2]);
  });
});

describe('items', () => {
  const holding = (items: Partial<BattleState['items']>, rows = rowsOf('ttteemmm'), options: Parameters<typeof begin>[1] = {}) => {
    const state = begin(rows, options);
    state.items = { ...state.items, ...items };
    return state;
  };

  it('come from what was carried in, and are refused when there are none', () => {
    const chamber = chamberFor(CHAPEL, 'narthex', 1);
    const state = battle.start(chamber, loadoutOf(newCharacter('lampwright')), { health: 1, phials: 0, curse: 0, items: { wick: 2 } }, 1);
    expect(state.items).toEqual({ pitch: 0, cure: 0, wick: 2 });
    for (const item of ['pitch', 'cure'] as const) expect(battle.act(state, { kind: 'item', item })).toEqual([]);
  });

  it('pitch: the next shot bursts where it lands', () => {
    const state = holding({ pitch: 2 }, rowsOf('ttm0tt..'), { enemies: [{ def: foe({ rooted: true }), at: at(0, 3) }], loadout: { power: 10, strike: 0 } });
    expect(battle.act(state, { kind: 'item', item: 'pitch' })).toEqual([{ kind: 'item', item: 'pitch', left: 1 }, { kind: 'boon', boon: 'pitch', left: 1 }]);
    expect(battle.act(state, { kind: 'item', item: 'pitch' })).toEqual([]);
    const events = shoot(state, orb('gilt'), at(1, 2));
    expect(eventOf(events, 'pop')).toEqual({ kind: 'pop', humour: null, cells: [at(1, 2), at(0, 2)] });
    expect(all(events, 'hurt').map((e) => [e.source, e.amount])).toEqual([['free', 20], ['burst', 10 * PITCH_POWER]]);
    expect(state.boons.pitch).toBe(0);
    expect(eventOf(shoot(state, orb('gilt'), at(1, 0)), 'pop')).toBeUndefined();
  });

  it('cure: clears curse, and gives back what hollowing took', () => {
    const state = holding({ cure: 1 }, undefined, { curse: 100 });
    expect(state.player).toMatchObject({ maxHealth: 50, hollowed: true });
    expect(eventOf(battle.act(state, { kind: 'item', item: 'cure' }), 'curse')).toEqual({ kind: 'curse', amount: -100, curse: 0, hollowed: false });
    expect(state.player).toMatchObject({ health: 50, maxHealth: 100, curse: 0, hollowed: false });
    const well = holding({ cure: 1 });
    expect(battle.act(well, { kind: 'item', item: 'cure' })).toEqual([]);
    expect(well.items.cure).toBe(1);
  });

  it('wick: ends the battle as a retreat', () => {
    const state = holding({ wick: 1 });
    expect(battle.act(state, { kind: 'item', item: 'wick' })).toEqual([{ kind: 'item', item: 'wick', left: 0 }, { kind: 'end', phase: 'retreated', cause: 'retreat' }]);
    expect(state).toMatchObject({ phase: 'retreated', items: { wick: 0 } });
    expect(fire(state, 0)).toEqual([]);
  });
});

describe('loot', () => {
  it('is rolled for a chest, a key and the slain, and kept in the state', () => {
    const def = foe({ health: 1 });
    const rows = rowsOf('tt0ee.mm', '...$...', '...K....');
    rows[1][3] = { kind: 'relic', relic: 'chest', value: 42 };
    const state = begin(rows, { enemies: [{ def, at: at(0, 2) }] });
    const events = shoot(state, orb('ember'), at(1, 4));
    const loot = all(events, 'loot');
    expect(loot.map((e) => [e.loot.source, e.at])).toEqual([['slain', at(0, 2)], ['chest', at(1, 3)], ['key', at(2, 3)]]);
    expect(loot[0].loot).toMatchObject({ enemy: def });
    expect(loot[1].loot).toEqual({ source: 'chest', roll: 42 });
    expect(state.loot).toEqual(loot.map((e) => e.loot));
    for (const { roll } of state.loot) expect(Number.isInteger(roll) && roll >= 0).toBe(true);
  });
});

describe('properties, with every kind of gear', { timeout: 120_000 }, () => {
  const EFFECTS: RiteEffect[] = [
    { kind: 'load', shot: 'ember' },
    { kind: 'unbind' },
    { kind: 'still', phases: 1 },
    { kind: 'lamplight', depth: 4 },
    { kind: 'reprieve', rows: 2 },
    { kind: 'bolt', power: 5 },
    { kind: 'ward' },
    { kind: 'mend', share: 0.3, turns: 3 },
    { kind: 'absolve' },
    { kind: 'load', shot: 'wild' },
  ];
  const PERKS: Perk[] = [
    { kind: 'trigger', when: { on: 'start' }, gift: { give: 'shot', shot: 'wild' } },
    { kind: 'trigger', when: { on: 'parry' }, gift: { give: 'heal', amount: 5 } },
    { kind: 'trigger', when: { on: 'slay' }, gift: { give: 'hurt', power: 1 } },
    { kind: 'trigger', when: { on: 'crit' }, gift: { give: 'charge', amount: 3 } },
    { kind: 'trigger', when: { on: 'pop', least: 6 }, gift: { give: 'pushback', rows: 1 } },
    { kind: 'trigger', when: { on: 'drop', least: 6 }, gift: { give: 'shot', shot: 'ember' } },
    { kind: 'trigger', when: { on: 'wound' }, gift: { give: 'hurt', power: 1 } },
    { kind: 'trigger', when: { on: 'phial' }, gift: { give: 'cleanse', amount: 20 } },
    { kind: 'lastLight' },
    { kind: 'missLimit', by: 1 },
    { kind: 'riposte', factor: 1.2 },
  ];
  const nodes = CHAPEL.nodes.filter(hasChamber).map((n) => n.id);

  const play = (node: string, shot: ShotKind, seed: number, each: (state: BattleState, events: BattleEvent[], command: Command, before: BattleState) => void = () => {}) => {
    const loadout: Loadout = {
      ...loadoutOf(newCharacter('lampwright')),
      critChance: 0.3,
      sling: { id: shot, shot, pressWeight: 2 },
      // More slots than anyone could have, so that every rite gets its turn.
      rites: EFFECTS.map((effect, i) => ({ id: `rite-${i}`, cost: 5, effect })),
      perks: PERKS.map((p, i) => ({ ...p, from: `charm-${i}` })),
    };
    // Other clots, but no harder ones: a longer battle has more in it.
    const chamber = { ...chamberFor(CHAPEL, node, 1 + (seed % 5)), scale: undefined };
    // Nothing in the Chapel fogs, curses or chains, so some of its orbs begin that way.
    const mods = rngOf({ rng: seed });
    for (const cell of chamber.rows.flat()) if (cell?.kind === 'orb' && mods.chance(0.15)) cell.mod = mods.pick(['fog', 'cursed', 'chained', 'ember']);
    const state = battle.start(chamber, loadout, { health: loadout.maxHealth - 40, phials: 4, curse: 40, items: { pitch: 3, cure: 1, wick: seed % 7 === 0 ? 1 : 0 } }, seed);
    const rng = rngOf({ rng: seed * 31 });
    const log: BattleEvent[] = [];
    const go = (command: Command) => {
      if (state.phase !== 'playing') return;
      const before = structuredClone(state);
      const events = battle.act(state, command);
      each(state, events, command, before);
      log.push(...events);
    };
    while (state.phase === 'playing' && state.turn < 400) {
      if (state.player.health < 40) go({ kind: 'phial' });
      if (rng.chance(0.2)) go({ kind: 'swap' });
      if (rng.chance(0.1)) go({ kind: 'item', item: rng.pick(ITEM_KINDS) });
      const slot = rng.int(EFFECTS.length);
      const targets = riteTargets(state, slot);
      if (rng.chance(0.6)) go({ kind: 'rite', slot, ...(targets.length > 0 && { target: rng.chance(0.2) ? rng.pick(HUMOURS) : rng.pick(targets) }) });
      go({ kind: 'fire', angle: (rng.float() * 2 - 1) * MAX_ANGLE });
    }
    return { state, log };
  };

  it.each(SHOT_KINDS)('%s: the same seed and commands give the same battle', (shot) => {
    for (const [i, node] of nodes.entries()) expect(play(node, shot, i + 1)).toEqual(play(node, shot, i + 1));
  });

  it.each(SHOT_KINDS)('%s: goes where the guide said, and nothing breaks the board', (shot) => {
    const seen = new Set<string>();
    let beyond = 0;
    for (const node of nodes) {
      for (let seed = 1; seed <= 6; seed++) {
        play(node, shot, seed, (state, events, command, before) => {
          for (const e of events) seen.add(e.kind === 'rite' ? e.effect : e.kind);
          expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
          if (events.length === 0) expect(state).toEqual(before);
          if (command.kind === 'rite') {
            expect(events.length > 0).toBe(canCast(before, command.slot, command.target));
            if (events.length > 0) expect(state.turn - before.turn).toBe(RITE_RULES[before.loadout.rites[command.slot].effect.kind].takesTurn ? 1 : 0);
          }
          if (command.kind === 'fire') {
            const { second, ...first } = battle.trace(before, command.angle);
            const flights = second ? [first, second] : [first];
            expect(all(events, 'shot').map((e) => e.trace)).toEqual(flights);
            expect(all(events, 'attach').map((e) => e.at)).toEqual(flights.map((f) => f.lands));
            if (first.through || first.drives) beyond++;
            if (first.drives) expect(events.some((e) => e.kind === 'hurt' && e.source === 'strike' && e.crit)).toBe(true);
            for (const { lands } of flights) {
              const broken = shot === 'shatter' && lands!.row === first.through?.row && lands!.col === first.through.col;
              if (!broken) expect(cellAt(before.rows, lands!)).toBeNull();
            }
          }
          const anchors = state.enemies.flatMap((e) => (e.health > 0 && ['sexton', 'chandler'].includes(e.def) ? e.cells : []));
          expect(floating(state.rows, anchors)).toEqual([]);
          for (const e of state.enemies) expect(e.health === 0).toBe(e.cells.length === 0);
          expect(state.charge >= 0 && state.charge <= state.chargeMax).toBe(true);
          expect(state.player.health >= 0 && state.player.health <= state.player.maxHealth).toBe(true);
          if (state.phase !== 'playing') return expect(events.at(-1)?.kind).toBe('end');
          expect(state.queue).toHaveLength(state.loadout.queueDepth);
          expect(state.misses).toBeLessThan(state.missLimit);
        });
      }
    }
    // The run is worth nothing if it never gets to these.
    for (const kind of ['perk', 'boon', 'item', 'loot', 'charge', ...EFFECTS.map((e) => e.kind)]) expect(seen, kind).toContain(kind);
    if (shot === 'shatter' || shot === 'needle' || shot === 'lob') expect(beyond).toBeGreaterThan(0);
  });
});

it('a weakness does as much as the chamber has it do, and double if it does not say', () => {
  const hurt = (rules?: { weak: number }) => {
    const state = begin(rowsOf('mm0m.ttt'), { enemies: [{ def: foe({ weakness: 'moss', health: 500 }), at: at(0, 2) }], loadout: { power: 10, strike: 0 } });
    if (rules) state.rules = rules;
    return all(shoot(state, orb('moss'), at(1, 0)), 'hurt').filter((e) => e.source === 'free').reduce((sum, e) => sum + e.amount, 0);
  };
  expect(hurt()).toBeGreaterThan(0);
  expect(hurt({ weak: 1.5 })).toBe(hurt() * 0.75);
});
