import { afterEach, describe, expect, it } from 'vitest';
import { AREAS, WORDS } from '../data/areas';
import { CYCLES } from '../data/cycles';
import { CYCLE_STEP, DEPTHS } from '../data/tuning-world';
import { battle } from '../sim/battle';
import { defOf } from '../sim/enemies';
import { EVERY_AREA, PROVING, REGISTERED } from '../testing/areas';
import { chamberFor, hasChamber, nodeOf } from './area';
import { rulesIn } from './later';
import { canTurn, changeOf, turnVigil } from './cycle';
import { loadoutOf } from './character';
import { progressIn } from './progress';
import { die, enterChamber, finishChamber, newGame, rest, travel } from './run';
import { load, save, SAVE_KEY } from './save';
import { done } from './test-kit';
import { crossTo, litLanterns, wayDown } from './travel';
import type { AreaDef, GameState } from './types';
import { callOn } from './wanderers';

const last = REGISTERED.find((a) => a.last)!;
const bossOf = (area: AreaDef) => area.nodes.find((n) => n.kind === 'boss')!;

/** Someone who has been through a good deal, at a boss's door with one blow to go. */
function atTheEnd(area: AreaDef): GameState {
  const fresh = newGame('gleaner', 42);
  const door = bossOf(area);
  return {
    ...fresh,
    area: area.id,
    at: door.id,
    from: area.edges.find((e) => e[1] === door.id)![0],
    lastLantern: area.start,
    attempts: 61,
    character: { ...fresh.character, level: 40, motes: 900, lifetimeMotes: 400_000, charms: ['last-wick'], equippedCharms: ['last-wick'], sling: { id: 'bell-hammer', plus: 6 }, inventory: { ...fresh.character.inventory, shards: 4 } },
    progress: { ...done({ kindled: ['door-lantern'], cleared: ['chandlers-door'], slain: ['chandler'], shortcuts: ['chapel-lift'], opened: ['almonry:chest'] }), ...done({ kindled: [area.start] }, area.id) },
    carried: { health: 9, phials: 0, curse: 30 },
    remnant: { area: 'chapel', node: 'font', motes: 321 },
    lockedChests: [{ area: area.id, node: area.nodes[1].id, roll: 3 }],
    sold: { 'chapel/poor-box/shards': 5 },
    met: { ibbot: { visits: 3, stage: 0, here: 3, given: true } },
    read: ['chapel/neck-first'],
    tally: { deaths: 12, turns: 900 },
  };
}
function slay(state: GameState) {
  const { state: entered, chamber, loadout, carried, seed } = enterChamber(state)!;
  return finishChamber(entered, { ...battle.start(chamber, loadout, carried, seed), phase: 'won' })!;
}

describe('the end of the cycle', () => {
  afterEach(() => void (AREAS[PROVING.id] = PROVING));

  it('is at the bottom, and nowhere else', () => {
    expect(REGISTERED.filter((a) => a.last)).toEqual([last]);
    expect(last.depth).toBe(Math.max(...REGISTERED.map((a) => a.depth)));
    for (const { id, last: isLast } of EVERY_AREA) expect(WORDS[id].ending !== undefined, id).toBe(isLast === true);
    const slain = { ...atTheEnd(AREAS.chapel), progress: done({ slain: ['chandler'], cleared: ['chandlers-door'] }) };
    expect([canTurn(slain, bossOf(AREAS.chapel)), turnVigil(slain)]).toEqual([false, null]);
  });

  it('needs the last boss dead, the player at its door, and no battle', () => {
    const before = atTheEnd(last);
    expect(turnVigil(before)).toBeNull();
    const { state, slain } = slay(before);
    expect(slain).toBe('first-lampwright');
    expect(canTurn(state, bossOf(last))).toBe(true);
    expect(wayDown(state, bossOf(last))).toBeNull();
    expect(turnVigil({ ...state, at: last.start })).toBeNull();
    const fighting = enterChamber(before)!;
    expect(turnVigil({ ...state, battle: battle.start(fighting.chamber, fighting.loadout, fighting.carried, 1) })).toBeNull();
  });

  it('waits: after a rest, it can still be turned from the door', () => {
    const { state } = slay(atTheEnd(last));
    const rested = rest(travel(state, last.edges.find((e) => e[1] === state.at)![0])!.state)!.state;
    const back = travel(rested, bossOf(last).id)!.state;
    expect(turnVigil(back)?.state.cycle).toBe(2);
  });

  it('undoes every area there is, however much was done in each', () => {
    expect(REGISTERED.length).toBeGreaterThan(1);
    const all = Object.fromEntries(
      REGISTERED.map(({ id, nodes, shortcuts }) => [
        id,
        {
          kindled: nodes.filter((n) => n.kind === 'lantern').map((n) => n.id),
          cleared: nodes.filter((n) => 'chamber' in n).map((n) => n.id),
          shortcuts: shortcuts.map((s) => s.id),
          slain: nodes.flatMap((n) => (n.kind === 'boss' ? [n.boss] : [])),
          opened: nodes.filter((n) => 'chamber' in n).map((n) => `${n.id}:chest`),
        },
      ]),
    );
    const lockedChests = REGISTERED.map(({ id, nodes }) => ({ area: id, node: nodes.find((n) => 'chamber' in n)!.id, roll: 1 }));
    const { state: next } = turnVigil({ ...atTheEnd(last), progress: all, lockedChests })!;
    for (const area of REGISTERED) {
      const kindled = area.id === 'chapel' ? [area.start] : [];
      expect(progressIn(next, area.id), area.id).toEqual({ kindled, cleared: [], shortcuts: [], slain: [], opened: [] });
      expect(wayDown({ ...next, area: area.id }, bossOf(area)), area.id).toBeNull();
    }
    expect(next.lockedChests).toEqual([]);
    expect(litLanterns(next).map((lit) => lit.area.id)).toEqual(['chapel']);
  });

  // The proving ground stands in for a last area with nothing of the Throne's in it.
  it.each([['the last area', last], ['any marked as the last', { ...PROVING, last: true as const }]])('begins the next at the first Lantern, from %s', (_, area) => {
    AREAS[area.id] = area;
    const { state } = slay(atTheEnd(area));
    const turned = turnVigil(state)!;
    expect(turned).toMatchObject({ area: AREAS.chapel, lantern: 'door-lantern', isNew: true });
    const { state: next } = turned;
    // What was done in the world is undone.
    expect(next).toMatchObject({ cycle: 2, area: 'chapel', at: 'door-lantern', from: null, lastLantern: 'door-lantern', met: {}, lockedChests: [], battle: null });
    expect(next.progress).toEqual(done({ kindled: ['door-lantern'] }));
    // What was done by the player is not.
    for (const kept of ['character', 'tally', 'sold', 'read', 'remnant', 'hints', 'seed', 'attempts', 'version'] as const) expect(next[kept], kept).toEqual(state[kept]);
    expect(next.carried).toMatchObject({ phials: state.character.phialsMax, curse: 0 });
    expect(next.carried.health).toBeGreaterThan(9);
    expect(Object.keys(next).sort()).toEqual(Object.keys(state).sort());
  });
});

describe('the next cycle', () => {
  const { state: ended } = slay(atTheEnd(last));
  const { state: next } = turnVigil(ended)!;

  it('is the same way down with other clots, and everything in them stronger', () => {
    for (const area of [AREAS.chapel, last]) {
      for (const node of area.nodes.filter((n) => 'chamber' in n)) {
        const [was, is] = [1, 2].map((cycle) => chamberFor(area, node.id, cycle));
        expect(is.rows, node.id).not.toEqual(was.rows);
        for (const part of ['harm', 'guard', 'motes'] as const) expect(is.scale![part]).toBeCloseTo(was.scale![part] + CYCLE_STEP[part]);
        expect(is.scale!.health).toBeCloseTo(was.scale!.health + DEPTHS[area.depth - 1].healthAgain);
      }
    }
    const entered = enterChamber(travel(next, 'narthex')!.state)!;
    expect(entered.chamber.id).toBe('chapel/narthex/2');
    expect(battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed).scale.health).toBeCloseTo(1 + DEPTHS[0].healthAgain);
  });

  it('has its bosses, chests and doors back, and nobody who knows you', () => {
    expect(progressIn(next)).toMatchObject({ slain: [], shortcuts: [], opened: [] });
    expect(crossTo(next, last.id, last.start)).toBeNull();
    expect(wayDown(next, nodeOf(AREAS.chapel, 'chandlers-door'))).toBeNull();
    expect(callOn(next, 'Osk the Pew-Opener').visits).toBe(1);
    const cleared = { ...next, progress: done({ kindled: ['door-lantern'], cleared: ['narthex', 'nave'] }), at: 'almonry', from: 'nave' };
    const entered = enterChamber(cleared)!;
    const won = finishChamber(entered.state, { ...battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed), phase: 'won', loot: [{ source: 'chest', roll: 1 }] })!;
    expect(won.found).toHaveLength(1);
  });

  it('has the remnant where it fell, and a death there wakes the player at the first Lantern', () => {
    const at = { ...next, at: 'font', from: 'choir-lantern' };
    const entered = enterChamber(at)!;
    expect(entered.chamber.rows.flat()).toContainEqual({ kind: 'relic', relic: 'remnant', value: 321 });
    const died = die(entered.state, { ...battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed), phase: 'lost' })!;
    expect(died).toMatchObject({ wokeAt: 'door-lantern', state: { cycle: 2, area: 'chapel' } });
  });

  it('is saved like the first, in the same shape', () => {
    const data: Record<string, string> = {};
    const storage = { getItem: (key: string) => data[key] ?? null, setItem: (key: string, text: string) => void (data[key] = text) };
    for (const state of [ended, next]) {
      expect(save(state, storage)).toBe(true);
      expect(load(storage)).toEqual(state);
      expect(JSON.parse(data[SAVE_KEY]).version).toBe(newGame('lampwright', 1).version);
    }
  });

  it('can itself be ended, and the one after', () => {
    const again = slay({ ...atTheEnd(last), cycle: 2 }).state;
    expect(turnVigil(again)!.state.cycle).toBe(3);
  });
});

describe('what each cycle changes for good', () => {
  /** A boss with phases to it, met alone in the cycle asked for. */
  const boss = bossOf(AREAS.chapel);
  const begun = (node: string, cycle: number) => {
    const { character } = newGame('lampwright', 1);
    const loadout = loadoutOf(character);
    const chamber = chamberFor(AREAS.chapel, node, cycle);
    return { chamber, state: battle.start(chamber, loadout, { health: loadout.maxHealth, phials: 3, curse: 0 }, 7) };
  };

  it('is one thing a cycle from the second to the seventh, and after that nothing new', () => {
    expect(changeOf(1)).toBeUndefined();
    expect([2, 3, 4, 5, 6, 7].map((cycle) => changeOf(cycle)?.name)).toEqual(CYCLES.map((c) => c.name));
    expect(changeOf(8)).toBeUndefined();
    expect(rulesIn(1)).toEqual({});
    expect(rulesIn(9)).toEqual(rulesIn(7));
    expect(Object.keys(rulesIn(7)).sort()).toEqual(CYCLES.flatMap((c) => Object.keys(c.rules)).sort());
  });

  it('leaves the first cycle with no rules at all', () => {
    for (const area of REGISTERED) for (const node of area.nodes.filter(hasChamber)) expect(chamberFor(area, node.id, 1).rules, node.id).toBeUndefined();
    expect('rules' in begun(boss.id, 1).state).toBe(false);
  });

  it('sinks every clot a row, but never past what may be sunk', () => {
    expect(chamberFor(AREAS.chapel, 'nave', 1).sunk).toBeUndefined();
    for (const area of REGISTERED) for (const node of area.nodes.filter(hasChamber)) expect(chamberFor(area, node.id, 2).sunk, node.id).toBe(Math.min(3, (node.chamber.sunk ?? 0) + 1));
  });

  it('has each Gloam act a turn sooner the first time, and as ever after that', () => {
    const [was, is] = [3, 4].map((cycle) => begun('nave', cycle).state.enemies.map((e) => [e.def, e.countdown]));
    expect(is).toEqual(was.map(([def, countdown]) => [def, Math.max(1, (countdown as number) - 1)]));
    expect(begun('nave', 4).state.enemies[0].intent.windup).toBe(begun('nave', 3).state.enemies[0].intent.windup);
  });

  it('begins a boss in its second phase with a fifth of its health gone, and nobody else', () => {
    const [before, after] = [6, 7].map((cycle) => begun(boss.id, cycle).state.enemies[0]);
    expect([before.phase, after.phase]).toEqual([0, 1]);
    expect([before.health, after.health / after.maxHealth]).toEqual([before.maxHealth, expect.closeTo(0.8)]);
    expect(after.intent.kind).toBe(defOf(after).phases![0].pattern[0].kind);
    expect(begun('sextons-walk', 7).state.enemies.every((e) => e.phase === 0)).toBe(true);
  });
});
