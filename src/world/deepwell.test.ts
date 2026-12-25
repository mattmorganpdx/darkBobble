import { describe, expect, it } from 'vitest';
import { STRETCH } from '../data/tuning-deepwell';
import { battle } from '../sim/battle';
import type { BattleState } from '../sim/types';
import { loadoutOf } from './character';
import { canBeginAt, climbOut, dieInWell, enterFloor, enterWell, finishFloor, floorOf, marksOn, retreatInWell } from './deepwell';
import { floorAt } from './floors';
import { equipCharm } from './gear';
import { isWellOpen, NO_WELL, WELL, wellRemnant } from './place';
import { die, enterChamber, finishChamber, newGame, raise, rest, travel } from './run';
import { done } from './test-kit';
import { crossTo } from './travel';
import type { Finished, GameState } from './types';
import { turnVigil } from './cycle';

/** The Chandler dead, stood at the second Lantern, hurt and with something in the purse. */
const past = (over: Partial<GameState> = {}): GameState => {
  const fresh = newGame('gleaner', 42);
  return {
    ...fresh,
    at: 'choir-lantern',
    lastLantern: 'choir-lantern',
    progress: done({ kindled: ['door-lantern', 'choir-lantern'], cleared: ['narthex', 'chandlers-door'], slain: ['chandler'] }),
    character: { ...fresh.character, level: 9, motes: 500, lifetimeMotes: 6000, inventory: { ...fresh.character.inventory, pitch: 2, wick: 1 } },
    carried: { health: 31, phials: 1, curse: 40 },
    ...over,
  };
};
/** The battle on the next floor, ended as told. */
function fight(state: GameState, over: Partial<BattleState> = {}, motes = 100): { state: GameState; battle: BattleState } {
  const entered = enterFloor(state)!;
  const begun = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
  return { state: { ...entered.state, battle: begun }, battle: { ...begun, turn: 7, phase: 'won', player: { ...begun.player, motes }, ...over } };
}
function win(state: GameState, over: Partial<BattleState> = {}, motes = 100) {
  const { state: entered, battle: ended } = fight(state, over, motes);
  return finishFloor(entered, ended)!;
}
const lose = (state: GameState, motes = 100) => {
  const { state: entered, battle: ended } = fight(state, { phase: 'lost' }, motes);
  return dieInWell(entered, ended)!;
};
/** Down this many floors, and nothing much happening on the way. */
const down = (state: GameState, floors: number): GameState => Array.from({ length: floors }).reduce<GameState>((s) => win(s).won.state, state);
const lit = (floor: number): Partial<GameState> => ({ well: { ...NO_WELL, dug: 1, lit: floor } });

describe('the head of the well', () => {
  it('opens when the Chandler falls, and stays open when the Vigil turns', () => {
    const before = past({ progress: done({ kindled: ['door-lantern'] }) });
    expect([isWellOpen(before), enterWell(before, 0)]).toEqual([false, null]);
    expect(isWellOpen(past())).toBe(true);
    expect(isWellOpen({ ...before, cycle: 2 })).toBe(true);
  });

  it('lets a run begin at the top, or at any Lantern down to the deepest lit', () => {
    const state = past(lit(10));
    expect([0, 5, 10].map((floor) => canBeginAt(state, floor))).toEqual([true, true, true]);
    for (const floor of [-5, 1, 7, 15]) expect(enterWell(state, floor)).toBeNull();
    const begun = enterWell(state, 10)!;
    expect(begun.well.run).toMatchObject({ began: 10, cleared: 10, level: 9, turns: 0 });
    expect(floorOf(begun)?.number).toBe(11);
    expect(enterWell(begun, 0)).toBeNull();
  });

  it('is gone into rested, and come out of as before', () => {
    const state = past();
    const begun = enterWell(state, 0)!;
    expect(begun.carried).toEqual({ health: loadoutOf(state.character).maxHealth, phials: state.character.phialsMax, curse: 0 });
    // Nothing has happened, but another well has been dug.
    expect(climbOut(begun)).toEqual({ ...state, well: { ...NO_WELL, dug: 1 } });
  });

  it('holds everything outside still while there is a run', () => {
    const begun = enterWell(past(), 0)!;
    expect(travel(begun, 'font')).toBeNull();
    expect(enterChamber({ ...begun, at: 'font', from: 'choir-lantern' })).toBeNull();
    expect(crossTo(begun, 'chapel', 'door-lantern')).toBeNull();
    expect(turnVigil(begun)).toBeNull();
    // Though the player was at one when they went in.
    expect(rest(begun)).toBeNull();
    expect(raise({ ...begun, character: { ...begun.character, motes: 1e6 } }, 'vigor')).toBeNull();
  });
});

describe('going down', () => {
  it('carries health, phials and motes from floor to floor, and changes nothing it was given', () => {
    const begun = enterWell(past(), 0)!;
    const frozen = structuredClone(begun);
    const { won, floor, lantern } = win(begun, { items: { pitch: 1, cure: 0, wick: 1 }, loot: [] }, 120);
    expect(begun).toEqual(frozen);
    expect([floor, lantern, won.motes, won.slain]).toEqual([1, null, 120, null]);
    expect(won.state).toMatchObject({ character: { motes: 620, lifetimeMotes: 6120, inventory: { pitch: 1, wick: 1 } }, tally: { turns: 7, deaths: 0 }, battle: null, well: { lit: 0, run: { cleared: 1, turns: 7 } } });
    // Where they stood outside is where they stand still.
    expect([won.state.at, won.state.progress]).toEqual([begun.at, begun.progress]);
    expect(climbOut(won.state)).toBeNull();
  });

  it('comes to a Lantern every five floors, which is a rest, and lights the way back', () => {
    const near = down(enterWell(past(), 0)!, STRETCH - 1);
    const hurt = { ...near, carried: { health: 3, phials: 0, curse: 60 } };
    const { won, lantern } = win(hurt, { loot: [] });
    expect(lantern).toEqual({ isNew: true, records: ['deepest', 'fromTop', 'turns'] });
    const { state } = won;
    expect(state.well.lit).toBe(STRETCH);
    expect(state.carried).toMatchObject({ phials: state.character.phialsMax, curse: 0 });
    expect(state.records).toMatchObject({ deepest: { gleaner: { floor: 5, began: 0 } }, fromTop: 5, turns: 35 });
    // It can be sat at, and what is carried spent at it.
    const rich = { ...state, character: { ...state.character, motes: 5000 } };
    const raised = raise(rich, 'vigor')!;
    expect(raised.state.character.level).toBe(10);
    expect(rest({ ...raised.state, carried: { health: 1, phials: 0, curse: 0 } })).toMatchObject({ kindled: false, reset: [], state: { carried: { phials: state.character.phialsMax } } });
    expect(equipCharm({ ...rich, character: { ...rich.character, charms: ['last-wick'], equippedCharms: [] } }, 'last-wick', 0)).not.toBeNull();
    // Out, with what was earned, and as hurt as on going in.
    const out = climbOut(raised.state)!;
    expect(out).toMatchObject({ at: 'choir-lantern', carried: { health: 31, phials: 1, curse: 40 }, well: { run: null, lit: STRETCH }, character: { level: 10 } });
    // The second time it is not news.
    expect(win(down(enterWell(out, 0)!, STRETCH - 1)).lantern).toMatchObject({ isNew: false });
  });

  it('keeps the run as hard as it began, whatever is learned on the way', () => {
    const begun = enterWell(past(), 0)!;
    const grown = { ...begun, character: { ...begun.character, level: 30 } };
    expect(floorOf(grown)).toEqual(floorOf(begun));
    expect(floorOf(enterWell(past({ character: grown.character }), 0)!)!.scale.health).toBeGreaterThan(floorOf(begun)!.scale.health);
  });

  it('gives what was found there, and never gear', () => {
    const begun = enterWell(past(), 0)!;
    const loot: BattleState['loot'] = Array.from({ length: 200 }, (_, roll) => ({ source: roll % 2 ? 'chest' : 'slain', enemy: 'guttering', roll }));
    const { won } = win(begun, { loot, items: { pitch: 0, cure: 0, wick: 0 } });
    expect(won.found.length).toBeGreaterThan(90);
    expect(won.found.every(({ item }) => 'count' in item)).toBe(true);
    const total = (kind: string) => won.found.reduce((n, { item }) => n + ('count' in item && item.kind === kind ? item.count : 0), 0);
    expect(won.state.character.inventory).toMatchObject({ shards: total('shards') + begun.character.inventory.shards, pitch: total('pitch'), cure: total('cure'), wick: total('wick') });
  });

  it('puts the turn of the well on the player as well as on the floor', () => {
    let seen = 0;
    for (let seed = 0; seed < 60; seed++) {
      const begun = enterWell({ ...past(lit(5)), seed }, 5)!;
      const { loadout, state } = enterFloor(begun)!;
      const isThin = floorOf(state)!.turns.some((t) => t.id === 'thin-oil');
      const own = loadoutOf(state.character).phialHeal;
      expect(loadout.phialHeal).toBe(isThin ? Math.round(own / 2) : own);
      if (isThin) seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('holds no more than the counter can show', () => {
    const begun = enterWell(past(), 0)!;
    const rich = { ...begun, character: { ...begun.character, motes: 999_999_990, lifetimeMotes: 999_999_950 } };
    expect(win(rich).won.state.character).toMatchObject({ motes: 999_999_999, lifetimeMotes: 999_999_999 });
    expect(lose(rich).remnant!.motes).toBe(999_999_999);
  });

  it('goes on past floor 2000', () => {
    const { won, lantern } = win(down(enterWell(past(lit(1995)), 1995)!, STRETCH - 1));
    expect([lantern!.isNew, won.state.well.lit]).toEqual([true, 2000]);
    expect(floorOf(won.state)!.number).toBe(2001);
    expect(JSON.parse(JSON.stringify(won.state))).toEqual(won.state);
  });
});

describe('dying there', () => {
  const at = down(enterWell(past(), 0)!, 2);
  const died = lose(at, 40);

  it('ends the run, keeps the character, and leaves the motes on the floor', () => {
    expect(died).toMatchObject({ floor: 3, lost: 0, wokeAt: 'choir-lantern', records: ['deepest', 'fromTop', 'turns'], remnant: { area: WELL, node: '3', motes: 740 } });
    const { state } = died;
    expect(state).toMatchObject({ at: 'choir-lantern', tally: { deaths: 1, turns: 21 }, character: { level: 9, motes: 0, lifetimeMotes: 6240 }, well: { run: null, lit: 0 } });
    expect(state.carried.curse).toBe(0);
    expect(state.records).toMatchObject({ deepest: { gleaner: { floor: 3, began: 0 } }, fromTop: 3, turns: 21 });
  });

  it('keeps the same well until they are fetched, and they can be', () => {
    const again = enterWell(died.state, 0)!;
    expect(again.well.run!.seed).toBe(at.well.run!.seed);
    expect(floorOf(again)).toEqual(floorAt(at.well.run!.seed, 1, 9));
    expect(wellRemnant(again)).toEqual({ floor: 3, motes: 740 });
    const there = down(again, 2);
    const entered = enterFloor(there)!;
    expect(entered.chamber.rows.flat()).toContainEqual({ kind: 'relic', relic: 'remnant', value: 740 });
    // Cut loose, or still hanging when the floor is won.
    const begun = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    const cut = begun.rows.map((row) => row.map((cell) => (cell?.kind === 'relic' && cell.relic === 'remnant' ? null : cell)));
    for (const [rows, motes] of [[cut, 840], [begun.rows, 100]] as const) {
      const won: Finished = finishFloor(entered.state, { ...begun, phase: 'won', rows, player: { ...begun.player, motes } })!.won;
      expect(won).toMatchObject({ motes: 840, reclaimed: 740, state: { remnant: null, character: { motes: 1040 } } });
      expect(won.state.character.lifetimeMotes).toBe(there.character.lifetimeMotes + 100);
      expect(won.state.well.run!.seed).toBe(at.well.run!.seed);
    }
    // And then the next is another.
    expect(enterWell({ ...died.state, remnant: null }, 0)!.well.run!.seed).not.toBe(at.well.run!.seed);
  });

  it('loses them if the player dies again first, there or anywhere', () => {
    const again = lose(enterWell(died.state, 0)!, 5);
    expect(again).toMatchObject({ lost: 740, remnant: { node: '1', motes: 5 } });
    const font = enterChamber({ ...died.state, at: 'font', from: 'choir-lantern' })!;
    const fell = die(font.state, { ...battle.start(font.chamber, font.loadout, font.carried, 1), phase: 'lost' })!;
    expect(fell).toMatchObject({ lost: 740, remnant: null });
  });

  it('leaves nothing if there was nothing', () => {
    const poor = enterWell(past({ character: { ...past().character, motes: 0 } }), 0)!;
    expect(lose(poor, 0)).toMatchObject({ remnant: null, floor: 1 });
  });
});

describe('a homeward wick', () => {
  const wick = (state: GameState) => {
    const { state: entered, battle: ended } = fight(state, { phase: 'retreated', items: { pitch: 2, cure: 0, wick: 0 } }, 30);
    return retreatInWell(entered, ended)!;
  };

  it('goes up to the last Lantern, and the floors since are to do again', () => {
    const back = wick(down(enterWell(past(lit(5)), 5)!, 3));
    expect(back).toMatchObject({ lantern: 5, state: { well: { run: { cleared: 5, began: 5 } }, character: { motes: 830, inventory: { wick: 0 } } } });
    expect(climbOut(back.state)).not.toBeNull();
    expect(back.state.records.deepest.gleaner).toEqual({ floor: 9, began: 5 });
  });

  it('goes all the way out when there was none', () => {
    const back = wick(down(enterWell(past(), 0)!, 2));
    expect(back).toMatchObject({ lantern: null, state: { at: 'choir-lantern', well: { run: null }, carried: { health: 31, phials: 1, curse: 40 }, character: { motes: 730 } } });
  });
});

describe('what is written there', () => {
  it('is on some floors, on the two walls, and the same each time', () => {
    const all = Array.from({ length: 200 }, (_, floor) => marksOn(8, floor + 1));
    expect(all).toEqual(Array.from({ length: 200 }, (_, floor) => marksOn(8, floor + 1)));
    const written = all.filter((marks) => marks.length > 0);
    expect(written.length).toBeGreaterThan(20);
    expect(written.length).toBeLessThan(80);
    for (const marks of written) expect(new Set(marks.map((m) => m.side)).size).toBe(marks.length);
    expect(written.flat().every(({ id, text }) => id.startsWith(`${WELL}/`) && text.length <= 60)).toBe(true);
  });
});

it('a chamber gives the flasks found in it, as well as keeping those not used', () => {
  const state = { ...past(), at: 'nave', from: 'narthex' };
  const entered = enterChamber(state)!;
  const loot: BattleState['loot'] = Array.from({ length: 100 }, (_, roll) => ({ source: 'slain', enemy: 'guttering', roll }));
  const won = finishChamber(entered.state, { ...battle.start(entered.chamber, entered.loadout, entered.carried, 1), phase: 'won', loot })!;
  const pitch = won.found.filter(({ item }) => item.kind === 'pitch').length;
  expect(pitch).toBeGreaterThan(0);
  expect(won.state.character.inventory.pitch).toBe(2 + pitch);
});
