import { describe, expect, it } from 'vitest';
import { BOSS_PARRIES, OATH_RANKS, OATHS } from '../data/oaths';
import { aboutOf, bonusWords, newsLine, taskWords } from '../ui/oath-words';
import { battle } from '../sim/battle';
import type { BattleEvent, BattleState, Cell } from '../sim/types';
import { loadoutOf, luckOf } from './character';
import { turnVigil } from './cycle';
import { ownsGear } from './loot';
import { counted, keepOath, keptOf, NO_DEEDS, oathCost, progressOf, swear, tasksAhead, tasksFor, witness } from './oaths';
import { NO_RECORDS } from './records';
import { enterFloor, enterWell, finishFloor } from './deepwell';
import { die, enterChamber, finishChamber, newGame, retreat, travel } from './run';
import { done } from './test-kit';
import { MEASURES, type Deeds, type GameState, type Measure } from './types';

const freeze = <T>(v: T): T => {
  if (typeof v === 'object' && v !== null) Object.values(Object.freeze(v)).forEach(freeze);
  return v;
};
const STALLS = 'unclaimed-stalls';
const game = (over: Partial<GameState> = {}): GameState => freeze({ ...newGame('lampwright', 42), at: STALLS, ...over });
const rich = (state: GameState, motes = 5000): GameState => ({ ...state, character: { ...state.character, motes } });
/** Sworn, at a rank and with this much done. */
const sworn = (id: string, rank = 0, counts: Partial<Record<Measure, number>> = {}, over: Partial<GameState> = {}): GameState => {
  const state = game(over);
  return freeze({ ...state, character: { ...state.character, oath: id, oaths: { [id]: { rank, counts } } } });
};
/** Enters the chamber stood at, and wins it with these deeds. */
const winAt = (state: GameState, node: string, deeds: Partial<Deeds> = {}, over: Partial<BattleState> = {}) => {
  const entered = enterChamber({ ...state, at: node })!;
  const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
  return finishChamber(freeze({ ...entered.state, deeds: { ...NO_DEEDS, ...deeds } }), { ...fight, phase: 'won', ...over })!;
};
const reached = (floor: number): GameState['records'] => ({ ...NO_RECORDS, deepest: { wretch: { floor, began: 0 } } });
/** Every task of an order, up to a rank. */
const tasksOf = (id: string, upTo = OATH_RANKS) => Array.from({ length: upTo }, (_, i) => tasksFor(id, i + 1)).flat();
const orb = (humour: 'gilt' | 'tide'): Cell => ({ kind: 'orb', humour });
const fall = (...cells: Cell[]): BattleEvent => ({ kind: 'fall', cells: cells.map((cell, col) => ({ at: { row: 0, col }, cell })) });
const twelve = Array.from({ length: 12 }, () => orb('tide'));

describe('the orders', () => {
  const all = Object.values(OATHS);
  it('are four to six, each with five ranks of three or four tasks, five bonuses, and something of its own at the third and the last', () => {
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(all.length).toBeLessThanOrEqual(6);
    for (const { id, ranks, bonus, rewards } of all) {
      expect([ranks.length, bonus.length], id).toEqual([OATH_RANKS, OATH_RANKS]);
      for (const tasks of ranks) expect([3, 4], id).toContain(Object.keys(tasks).length);
      expect(rewards.map((r) => r.rank)).toEqual([3, 5]);
    }
    const given = all.flatMap(({ rewards }) => rewards.map(({ item }) => `${item.kind}/${item.id}`));
    expect(new Set(given).size).toBe(given.length);
  });

  it('ask for more of the same thing at a later rank, never less, and say it in words', () => {
    for (const { id } of all) {
      expect(aboutOf(id).length).toBeGreaterThan(80);
      const most: Partial<Record<Measure, number>> = {};
      for (const task of tasksOf(id)) {
        expect(task.goal, `${id} ${task.measure}`).toBeGreaterThan(most[task.measure] ?? 0);
        most[task.measure] = task.goal;
        expect(taskWords(task)).toMatch(/^[A-Z].*[^.]$/);
      }
      for (let rank = 1; rank <= OATH_RANKS; rank++) expect(bonusWords(id, rank)).toMatch(/^[+−A-Z].*\.$/);
      expect(new Set(OATHS[id].bonus.map((b) => JSON.stringify(b))).size).toBe(OATH_RANKS);
    }
  });

  it('use every measure there is', () => {
    const asked = new Set(all.flatMap(({ id }) => tasksOf(id).map((t) => t.measure)));
    expect([...asked].sort()).toEqual(Object.keys(MEASURES).sort());
  });
});

describe('witnessing a battle', () => {
  it('adds up what the events say, a turn at a time', () => {
    let state = witness(game(), [{ kind: 'pop', cells: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }], humour: 'gilt' }, fall(...twelve, orb('gilt'), { kind: 'wild' }, { kind: 'stone' }, { kind: 'enemy', id: 0 })]);
    expect(state.deeds).toEqual({ ...NO_DEEDS, dropped: 14, mostDropped: 14, greatDrops: 1, gilt: 4, mostGilt: 4 });
    // Two falls in one turn are one drop.
    state = witness(state, [fall(...twelve.slice(0, 5)), fall(...twelve.slice(0, 5))]);
    expect(state.deeds).toMatchObject({ dropped: 24, mostDropped: 14, greatDrops: 2 });
    state = witness(state, [
      { kind: 'hurt', enemy: 0, amount: 9, source: 'drop', crit: false, weak: false, health: 0 },
      { kind: 'slain', enemy: 0, cells: [], motes: 1 },
      { kind: 'stagger', enemy: 1 },
      { kind: 'collect', relic: 'motes', value: 5, from: { row: 0, col: 0 } },
      { kind: 'collect', relic: 'lever', value: 0, from: { row: 0, col: 0 } },
      { kind: 'wound', amount: 3, health: 9, from: 1 },
      { kind: 'heal', amount: 3, health: 12, phials: 1, source: 'phial' },
      { kind: 'heal', amount: 3, health: 15, phials: 1, source: 'perk' },
      { kind: 'rite', slot: 0, id: 'kindle', effect: 'load', cells: [], enemies: [] },
    ]);
    expect(state.deeds).toMatchObject({ slain: 1, felled: 1, parries: 1, caches: 1, wounds: 1, phials: 1, rites: 1 });
  });

  it('starts from nothing in each chamber, and agrees with a battle that is played', () => {
    const before = { ...game(), at: 'narthex', deeds: { ...NO_DEEDS, dropped: 99 } };
    const entered = enterChamber(before)!;
    expect(entered.state.deeds).toEqual(NO_DEEDS);
    const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    let { state } = entered;
    let fell = 0;
    for (let i = 0; i < 40 && fight.phase === 'playing'; i++) {
      const events = battle.act(fight, { kind: 'fire', angle: (((i * 7) % 13) - 6) * 0.2 });
      for (const e of events) if (e.kind === 'fall') fell += e.cells.filter(({ cell }) => cell.kind === 'orb').length;
      state = witness(state, events);
    }
    expect(fell).toBeGreaterThan(0);
    expect(state.deeds.dropped).toBe(fell);
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
  });
});

describe('keeping an oath', () => {
  it('counts a chamber that is won, and nothing from one that is lost or left', () => {
    const state = sworn('rope-cutters');
    const deeds = { dropped: 20, mostDropped: 14, felled: 1 };
    const won = winAt(state, 'narthex', deeds);
    expect(keptOf(won.state.character, 'rope-cutters').counts).toMatchObject({ dropped: 20, mostDropped: 14, felled: 1 });
    expect(won.oath).toEqual({ oath: 'rope-cutters', tasks: [{ measure: 'mostDropped', goal: 12 }], rank: null, found: [] });
    expect(newsLine(won.oath!)).toBe('Done: drop 12 orbs in one turn.');
    const entered = enterChamber({ ...state, at: 'narthex' })!;
    const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    const seen = { ...entered.state, deeds: { ...NO_DEEDS, ...deeds } };
    expect(die(seen, { ...fight, phase: 'lost' })!.state.character.oaths).toEqual(state.character.oaths);
    expect(retreat(seen, { ...fight, phase: 'retreated' })!.state.character.oaths).toEqual(state.character.oaths);
  });

  it('counts for nobody who has not sworn', () => {
    const won = winAt(game(), 'narthex', { dropped: 500, mostDropped: 40 });
    expect([won.oath, won.state.character.oaths]).toEqual([null, {}]);
  });

  it('adds sums, keeps the best of bests, and says a task is done once', () => {
    const state = sworn('rope-cutters', 0, { dropped: 55, mostDropped: 20 });
    const first = winAt(state, 'narthex', { dropped: 10, mostDropped: 8 });
    expect(keptOf(first.state.character, 'rope-cutters').counts).toMatchObject({ dropped: 65, mostDropped: 20 });
    expect(first.oath?.tasks).toEqual([{ measure: 'dropped', goal: 60 }]);
    expect(winAt({ ...first.state, progress: {} }, 'narthex', { dropped: 10 }).oath).toBeNull();
  });

  it('knows how a chamber was won', () => {
    const counts = (node: string, deeds: Partial<Deeds>, over: Partial<BattleState> = {}, state = sworn('gilders')) => keptOf(winAt(state, node, deeds, over).state.character, 'gilders').counts;
    expect(counts('narthex', {})).toMatchObject({ dry: 1, mostUnrested: 1 });
    // There was nobody to be hurt by.
    expect(counts('narthex', {}).unhurt).toBeUndefined();
    expect(counts('nave', {}).unhurt).toBe(1);
    expect(counts('nave', { wounds: 1, phials: 1 })).not.toHaveProperty('unhurt');
    expect(counts('nave', { phials: 1 })).not.toHaveProperty('dry');
    expect(counts('nave', { parries: BOSS_PARRIES, rites: 3 })).not.toHaveProperty('parriedBosses');
    expect(counts('chandlers-door', { parries: BOSS_PARRIES, rites: 3 })).toMatchObject({ parriedBosses: 1, riteBosses: 1, dryBosses: 1, mostParries: BOSS_PARRIES, mostRites: 3 });
    expect(counts('chandlers-door', { parries: BOSS_PARRIES - 1, phials: 1 })).not.toHaveProperty('dryBosses');
    expect(counts('nave', {}, { misses: 4, missLimit: 5 }).pressed).toBe(1);
    expect(counts('nave', {}, { misses: 3, missLimit: 5 })).not.toHaveProperty('pressed');
    const { player } = battle.start(enterChamber({ ...game(), at: 'nave' })!.chamber, loadoutOf(game().character), game().carried, 1);
    expect(counts('nave', {}, { player: { ...player, health: 30 } }).faint).toBe(1);
    expect(counts('nave', {}, { player: { ...player, health: 31 } })).not.toHaveProperty('faint');
    // A boss long dead is not one more chamber without a rest.
    expect(counts('font', {}, {}, sworn('gilders', 0, {}, { progress: done({ cleared: ['narthex', 'chandlers-door', 'nave'] }) })).mostUnrested).toBe(3);
  });

  it('counts the floors of the Deepwell as chambers, and a new depth with the floor that reached it', () => {
    let state = enterWell(sworn('well-sounders', 1, { slain: 35, mostUnrested: 3 }, { progress: done({ slain: ['chandler'] }) }), 0)!;
    let won = null;
    for (let floor = 1; floor <= 5; floor++) {
      const entered = enterFloor({ ...state, deeds: { ...NO_DEEDS, slain: 99 } })!;
      expect(entered.state.deeds).toEqual(NO_DEEDS);
      const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
      won = finishFloor(freeze({ ...entered.state, deeds: { ...NO_DEEDS, slain: 1 } }), { ...fight, phase: 'won' })!.won;
      state = won.state;
      expect(keptOf(state.character, 'well-sounders').counts).toMatchObject({ slain: 35 + floor, mostUnrested: Math.max(3, floor) });
    }
    expect(won!.oath).toMatchObject({ rank: 2, tasks: [{ measure: 'deepest', goal: 5 }] });
    // Resting at the Lantern under the fifth begins the count again.
    const sixth = enterFloor(state)!;
    const fight = battle.start(sixth.chamber, sixth.loadout, sixth.carried, sixth.seed);
    expect(finishFloor(sixth.state, { ...fight, phase: 'won' })!.won.state.character.oaths['well-sounders'].counts.mostUnrested).toBe(5);
    expect(swear({ ...rich(state), at: STALLS }, 'gilders')).toBeNull();
  });

  it('gives a rank when its tasks are done, and what comes with it, once', () => {
    const enough = Object.fromEntries(tasksOf('rope-cutters', 3).map(({ measure, goal }) => [measure, goal]));
    const state = sworn('rope-cutters', 2, { ...enough, dropped: enough.dropped - 1 });
    expect(keepOath(state, state).news).toBeNull();
    const won = winAt(state, 'narthex', { dropped: 1 });
    const { character } = won.state;
    expect(won.oath).toMatchObject({ rank: 3, found: [{ source: 'oath', item: { kind: 'charm', id: 'hook-knife' } }] });
    expect(won.found).toEqual(won.oath!.found);
    expect([character.oaths['rope-cutters'].rank, ownsGear(character, { kind: 'charm', id: 'hook-knife' })]).toEqual([3, true]);
    expect(newsLine(won.oath!)).toBe('The Rope-Cutters, rank 3. Hook Knife is yours.');
    expect(keepOath(won.state, won.state)).toEqual({ state: won.state, news: null });
  });

  it('gives every rank of every order, and then asks nothing more', () => {
    for (const { id, rewards } of Object.values(OATHS)) {
      const counts = Object.fromEntries(tasksOf(id).map(({ measure, goal }) => [measure, goal]));
      const state = sworn(id, 0, counts, { records: reached(50) });
      const { state: kept, news } = keepOath(state, state);
      expect(news?.rank, id).toBe(OATH_RANKS);
      expect(news?.found.map((f) => f.item)).toEqual(rewards.map((r) => r.item));
      expect(tasksAhead(kept.character, id)).toEqual([]);
      expect(winAt(kept, 'nave', { dropped: 99 }).oath).toBeNull();
    }
  });

  it('reads the Deepwell from the records, and turns of the Vigil as they come', () => {
    const [floor] = tasksFor('well-sounders', 2);
    const state = sworn('well-sounders', 1);
    const deeper = { ...state, records: reached(7) };
    expect(progressOf(deeper, 'well-sounders', floor)).toBe(floor.goal);
    expect(keepOath(state, deeper).news?.tasks).toEqual([floor]);

    const last = { area: 'throne', at: 'seat', progress: done({ cleared: ['seat'], slain: ['first-lampwright'] }, 'throne') };
    const counts = Object.fromEntries(tasksOf('gilders').filter((t) => t.measure !== 'cycles').map(({ measure, goal }) => [measure, goal]));
    const turned = turnVigil(sworn('gilders', 4, counts, last))!;
    expect(turned.oath).toMatchObject({ rank: 5, found: [{ item: { id: 'book-of-leaf' } }] });
    expect(turned.state.character.charms).toContain('book-of-leaf');
    expect(turnVigil(sworn('abstainers', 1, {}, last))!.state.character.oaths.abstainers).toEqual({ rank: 1, counts: { cycles: 1 } });
  });
});

describe('swearing', () => {
  it('is done at the stalls, and free the first time', () => {
    const { state, cost, news } = swear(game(), 'gilders')!;
    expect([cost, news, state.character.oath, state.character.oaths]).toEqual([0, null, 'gilders', { gilders: { rank: 0, counts: {} } }]);
    expect(swear(game({ at: 'door-lantern' }), 'gilders')).toBeNull();
    expect(swear(game(), 'tinkers')).toBeNull();
    expect(swear(game(), 'toString')).toBeNull();
    expect(swear(state, 'gilders')).toBeNull();
    const entered = enterChamber({ ...game(), at: 'narthex' })!;
    const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    expect(swear({ ...game(), battle: fight }, 'gilders')).toBeNull();
  });

  it('costs motes to change, keeps what was done, and goes on from there', () => {
    const state = rich(sworn('gilders', 2, { gilt: 200 }));
    const cost = oathCost(state.character);
    expect(cost).toBeGreaterThan(0);
    expect(oathCost({ ...state.character, level: 20 })).toBeGreaterThan(cost);
    expect(swear(rich(state, cost - 1), 'abstainers')).toBeNull();
    const changed = swear(state, 'abstainers')!;
    expect(changed.state.character).toMatchObject({ motes: 5000 - cost, oath: 'abstainers', oaths: { gilders: { rank: 2, counts: { gilt: 200 } }, abstainers: { rank: 0, counts: {} } } });
    // Only the one sworn is counted.
    const won = winAt(changed.state, 'narthex', { gilt: 30 }).state;
    expect(won.character.oaths.gilders.counts).toEqual({ gilt: 200 });
    const back = swear({ ...won, at: STALLS }, 'gilders')!.state;
    expect(keptOf(counted(back, { gilt: 5 }).character, 'gilders')).toEqual({ rank: 2, counts: { gilt: 205 } });
  });

  it('can be got to from the second Lantern, past the Poor-Box', () => {
    expect(travel(travel(game({ at: 'choir-lantern' }), 'poor-box')!.state, STALLS)?.state.at).toBe(STALLS);
  });
});

describe('the bonus', () => {
  it('is in the loadout from the first rank, for the oath sworn, and each rank takes the place of the last', () => {
    const plain = loadoutOf(game().character);
    for (const { id } of Object.values(OATHS)) {
      expect(loadoutOf(sworn(id).character)).toEqual(plain);
      for (let rank = 1; rank <= OATH_RANKS; rank++) {
        const { character } = sworn(id, rank);
        expect(loadoutOf(character), `${id} ${rank}`).not.toEqual(plain);
        expect(loadoutOf(character).perks.every((p) => p.from === id)).toBe(true);
        expect(loadoutOf({ ...character, oath: null })).toEqual(plain);
        expect(luckOf(character)).toBe(1);
      }
    }
    const [first, last] = [1, 5].map((rank) => loadoutOf(sworn('abstainers', rank).character));
    expect(first.phialHeal).toBeLessThan(plain.phialHeal);
    expect(last.perks).toHaveLength(first.perks.length);
  });
});
