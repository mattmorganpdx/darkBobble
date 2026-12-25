import { describe, expect, it } from 'vitest';
import { FAR_GEAR } from '../data/far-gear';
import { FAR_IDS, INFUSIONS } from '../data/far';
import { MILESTONES, passed } from '../data/milestones';
import { BANDS, GEAR_CHANCE, INFUSE_COST, LEES, LONG_WAY } from '../data/tuning-spoils';
import { battle } from '../sim/battle';
import type { BattleState } from '../sim/types';
import { loadoutOf } from './character';
import { enterFloor, enterWell, finishFloor, floorOf, longWay } from './deepwell';
import { needsFar } from './far';
import { reinforce } from './gear';
import { infuse } from './infuse';
import { newGame } from './run';
import { gearAt, leesAt, takeSpoils } from './spoils';
import type { Character, GameState } from './types';

const fresh = newGame('lampwright', 42);
const holding = (over: Partial<Character>, lees = 0): GameState => ({ ...fresh, at: 'cold-forge', from: 'door-lantern', character: { ...fresh.character, ...over, inventory: { ...fresh.character.inventory, lees } } });

describe('what is always there of the far end', () => {
  it('has the id of everything that is loaded later', () => {
    const { slings, rites, charms, infusions } = FAR_GEAR;
    expect(FAR_IDS).toEqual(Object.fromEntries(Object.entries({ slings, rites, charms, infusions }).map(([kind, defs]) => [kind, defs.map((d) => d.id)])));
  });

  it('knows who has to do with it', () => {
    expect(needsFar(fresh)).toBe(false);
    expect(needsFar({ ...fresh, cycle: 2 })).toBe(true);
    expect(needsFar(enterWell({ ...fresh, cycle: 2 }, 0)!)).toBe(true);
    expect(needsFar(holding({}, 1))).toBe(true);
    expect([{ charms: ['ballast'] }, { rites: ['shoulder'] }, { slings: [{ id: 'windlass', plus: 0 }] }, { sling: { id: 'censer-sling', plus: 10, infused: 'warm' } }].map((c) => needsFar(holding(c)))).toEqual([true, true, true, true]);
  });
});

describe('what a warden leaves', () => {
  const all = (floor: number, character: Character = fresh.character) => Array.from({ length: 400 }, (_, roll) => takeSpoils({ character, seed: 5 }, floor, 'sexton', roll));
  const gearIn = (runs: ReturnType<typeof all>) => runs.flatMap(({ found }) => found.flatMap(({ item }) => ('id' in item ? [item.id] : [])));

  it('is nothing before the tenth floor, and then anything of a band come to', () => {
    expect(all(5).flatMap((s) => s.found)).toEqual([]);
    for (const { from } of BANDS) {
      const seen = new Set(gearIn(all(from)));
      expect(seen, `floor ${from}`).toEqual(new Set(BANDS.filter((b) => b.from <= from).flatMap((b) => b.gear.map((g) => g.id))));
    }
    expect(gearIn(all(10)).length / 400).toBeCloseTo(GEAR_CHANCE, 1);
  });

  it('is never something owned, and in the end only lees', () => {
    const owned = { ...fresh.character, slings: FAR_IDS.slings.map((id) => ({ id, plus: 0 })), rites: FAR_IDS.rites, charms: FAR_IDS.charms };
    expect(gearAt(owned, 500)).toEqual([]);
    for (const { found } of all(500, owned)) expect(found).toEqual([{ source: 'slain', enemy: 'sexton', item: { kind: 'lees', count: leesAt(500) } }]);
  });

  it('is the same for the same roll, and put in the hand', () => {
    expect(all(60)).toEqual(all(60));
    const one = all(60).find(({ found }) => found.some(({ item }) => item.kind === 'charm'))!;
    const charm = one.found.find(({ item }) => item.kind === 'charm')!.item as { id: string };
    expect(one.character.charms).toContain(charm.id);
    expect(one.character.inventory.lees).toBe(leesAt(60));
  });

  it('is more lees the deeper it is', () => {
    expect([LEES.from - 5, LEES.from, LEES.from + LEES.oneMoreEach, 1000].map(leesAt)).toEqual([0, 1, 2, 20]);
  });

  it('comes with the floor, once', () => {
    const lit = { ...fresh, cycle: 2, well: { ...fresh.well, lit: 45 } };
    let state = enterWell(lit, 45)!;
    for (let i = 0; i < 5; i++) {
      const floor = floorOf(state)!;
      const entered = enterFloor(state)!;
      const begun = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
      const loot: BattleState['loot'] = floor.warden ? [1, 2].map((roll) => ({ source: 'slain', enemy: floor.warden!, roll })) : [];
      const { won } = finishFloor(entered.state, { ...begun, phase: 'won', loot })!;
      expect(won.found.filter(({ item }) => item.kind === 'lees')).toHaveLength(floor.warden ? 1 : 0);
      state = won.state;
    }
    expect(state.character.inventory.lees).toBe(1);
  });
});

describe('the long way down', () => {
  it('pays more for each floor won since the run began, up to a point, and only while it lasts', () => {
    const begun = enterWell({ ...fresh, cycle: 2, well: { ...fresh.well, lit: 40 } }, 40)!;
    const at = (cleared: number) => ({ ...begun, well: { ...begun.well, run: { ...begun.well.run!, cleared } } });
    expect([longWay(fresh), longWay(begun), longWay(at(41)), longWay(at(50))]).toEqual([1, 1, 1 + LONG_WAY.each, 1 + 10 * LONG_WAY.each]);
    expect(longWay(at(4000))).toBe(1 + LONG_WAY.most);
    expect(enterFloor(at(50))!.loadout.moteGain).toBeCloseTo(loadoutOf(fresh.character).moteGain * longWay(at(50)));
  });
});

describe('working lees into a sling', () => {
  const full = { id: 'censer-sling', plus: 10 };

  it('takes a sling that can be reinforced no further, and enough lees', () => {
    expect(infuse(holding({ sling: { ...full, plus: 9 } }, 9), full.id, 'heavy')).toBeNull();
    expect(infuse(holding({ sling: full }, INFUSE_COST - 1), full.id, 'heavy')).toBeNull();
    expect(infuse(holding({ sling: full }, 9), full.id, 'gravel')).toBeNull();
    expect(infuse({ ...holding({ sling: full }, 9), at: 'door-lantern' }, full.id, 'heavy')).toBeNull();
    const done = infuse(holding({ sling: full }, 9), full.id, 'heavy')!;
    expect(done.state.character).toMatchObject({ sling: { ...full, infused: 'heavy' }, inventory: { lees: 9 - INFUSE_COST } });
  });

  it('is one to a sling, in the place of the last, and stays with it', () => {
    const { state } = infuse(holding({ sling: { id: 'bell-hammer', plus: 10 }, slings: [full] }, 9), full.id, 'heavy')!;
    expect(state.character.slings).toEqual([{ ...full, infused: 'heavy' }]);
    expect(infuse(state, full.id, 'heavy')).toBeNull();
    expect(infuse(state, full.id, 'warm')!.state.character.slings).toEqual([{ ...full, infused: 'warm' }]);
    expect(reinforce(state, full.id)).toBeNull();
  });

  it('does what it says, for the one in hand alone', () => {
    const plain = loadoutOf(holding({ sling: full }).character);
    for (const { id, perks } of Object.values(INFUSIONS)) {
      const with_ = loadoutOf(holding({ sling: { ...full, infused: id } }).character);
      expect(with_, id).not.toEqual(plain);
      expect(loadoutOf(holding({ sling: full, slings: [{ id: 'bell-hammer', plus: 10, infused: id }] }).character)).toEqual(plain);
      expect(perks.length).toBeGreaterThan(0);
    }
    expect(loadoutOf(holding({ sling: { ...full, infused: 'heavy' } }).character).power).toBe(Math.round(plain.power * 1.06));
  });
});

describe('milestones', () => {
  it('are passed at their floor, and there is something for each', () => {
    expect(passed(24)).toEqual([]);
    expect(passed(25).map((m) => m.floor)).toEqual([25]);
    expect(passed(5000)).toEqual(MILESTONES);
    expect(MILESTONES.map((m) => m.floor)).toEqual([25, 50, 100, 250, 500, 1000]);
  });
});
