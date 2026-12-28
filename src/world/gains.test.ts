import { describe, expect, it } from 'vitest';
import { battle } from '../sim/battle';
import { MAX_CHARM_SLOTS, PHIALS_TO_FIND } from '../data/tuning-gear';
import { PHIAL_FROM } from '../data/tuning-spoils';
import { REGISTERED } from '../testing/areas';
import type { BattleState } from '../sim/types';
import { chamberFor, hasChamber, openEdges } from './area';
import { chamberProblems } from './chamber';
import { newCharacter } from './character';
import { turnVigil } from './cycle';
import { climbOut, enterFloor, enterWell, finishFloor, floorOf } from './deepwell';
import { dueAt, give, isHanging, phialAt, shutSlots } from './gains';
import { WELL } from './place';
import { die, enterChamber, finishChamber, newGame, restAt } from './run';
import { done } from './test-kit';
import type { Entered, GameState } from './types';

const PLACES = REGISTERED.flatMap((area) => area.nodes.filter(hasChamber).flatMap((node) => {
  const gain = dueAt({ once: [] }, area, node.id);
  return gain ? [{ area, node, gain }] : [];
}));
const PHIALS = PLACES.filter(({ gain }) => gain === 'phial');
const SLOTS = PLACES.filter(({ gain }) => gain === 'slot');

describe('what is given once', () => {
  it('comes to as many as there may be, spread over the way down', () => {
    expect(PHIALS).toHaveLength(PHIALS_TO_FIND - 1);
    expect(SLOTS).toHaveLength(MAX_CHARM_SLOTS - newCharacter('lampwright').charmSlots);
    expect(PLACES.map(({ area, gain }) => [area.depth, gain])).toEqual([[2, 'phial'], [3, 'slot'], [4, 'phial'], [6, 'slot']]);
  });

  // Saves from before phials hung anywhere have them for being past the place, and that must be so.
  it.each(PHIALS.map(({ area, node }) => [node.name, area, node.id] as const))('%s is on the only way to the boss, and to every lever that opens a shorter one', (_, area, id) => {
    const seen = new Set([area.start]);
    const ways = openEdges(area, []).filter((edge) => !edge.includes(id));
    for (let i = 0; i < area.nodes.length; i++) for (const [a, b] of ways) if (seen.has(a) || seen.has(b)) seen.add(a).add(b);
    const beyond = [...area.nodes.filter((n) => n.kind === 'boss').map((n) => n.id), ...area.shortcuts.map((s) => s.lever)];
    expect(beyond.filter((node) => seen.has(node))).toEqual([]);
  });

  it.each(PHIALS.map(({ area, node }) => [node.name, area, node.id, phialAt({ once: [] }, area, node.id)!] as const))('%s has the same clot with a phial in it but for one orb, and it can be cut loose', (_, area, id, phial) => {
    for (let cycle = 1; cycle <= 8; cycle++) {
      for (const deal of cycle === 1 ? Array.from({ length: 100 }, (_, i) => i) : [undefined]) {
        const plain = chamberFor(area, id, cycle, { deal });
        const with_ = chamberFor(area, id, cycle, { deal, phial });
        expect(chamberProblems(with_)).toEqual([]);
        expect(chamberProblems(chamberFor(area, id, cycle, { deal, phial, remnant: 9 }))).toEqual([]);
        const changed = with_.rows.flatMap((row, r) => row.filter((cell, c) => JSON.stringify(cell) !== JSON.stringify(plain.rows[r][c])));
        expect(changed).toEqual([{ kind: 'relic', relic: 'phial', value: 0 }]);
      }
    }
  });
});

/** Stood before a chamber with nothing done in its area. */
const before = ({ area, node }: (typeof PLACES)[number], over: Partial<GameState> = {}): GameState => ({ ...newGame('wretch', 3), area: area.id, at: node.id, lastLantern: area.start, progress: done({ kindled: [area.start] }, area.id), carried: { health: 9, phials: 1, curse: 0 }, ...over });
const fightOf = ({ chamber, loadout, carried, seed }: Entered): BattleState => battle.start(chamber, loadout, carried, seed);
const emptied = (fight: BattleState): BattleState => ({ ...fight, phase: 'won', rows: fight.rows.map((row) => row.map((cell) => (cell?.kind === 'relic' ? null : cell))) });

describe('a phial', () => {
  const [place] = PHIALS;
  const entered = enterChamber(before(place))!;
  const fight = fightOf(entered);

  it('is had by cutting it loose and winning, full, and does not hang there again', () => {
    expect(isHanging(fight, 'phial')).toBe(true);
    const won = finishChamber(entered.state, emptied(fight))!;
    expect(won).toMatchObject({ gains: ['phial'], phialLeft: false });
    expect(won.state.character.phialsMax).toBe(4);
    expect(won.state.carried.phials).toBe(2);
    const again = enterChamber({ ...restAt(won.state, place.area.start).state, at: place.node.id })!;
    expect(isHanging(fightOf(again), 'phial')).toBe(false);
    expect(finishChamber(again.state, emptied(fightOf(again)))).toMatchObject({ gains: [], phialLeft: false, state: { character: { phialsMax: 4 } } });
  });

  it('left hanging hangs there still, and so it does after a death with it in hand', () => {
    const won = finishChamber(entered.state, { ...fight, phase: 'won' })!;
    expect(won).toMatchObject({ gains: [], phialLeft: true, state: { character: { phialsMax: 3, once: [] } } });
    const died = die(entered.state, { ...emptied(fight), phase: 'lost' })!;
    expect(died.state.character).toMatchObject({ phialsMax: 3, once: [] });
    expect(isHanging(fightOf(enterChamber({ ...died.state, at: place.node.id })!), 'phial')).toBe(true);
  });

  it('falls like any relic, and is told of', () => {
    const small: BattleState = { ...structuredClone(fight), enemies: [], goal: { kind: 'clear' } };
    small.rows = [[...Array(3).fill(null), { kind: 'orb', humour: 'tide' }, { kind: 'orb', humour: 'tide' }, ...Array(3).fill(null)], [null, null, null, { kind: 'relic', relic: 'phial', value: 0 }, null, null, null]];
    small.loaded = { kind: 'orb', humour: 'tide' };
    const events = battle.act(small, { kind: 'fire', angle: 0.12 });
    expect(events).toContainEqual({ kind: 'collect', relic: 'phial', value: 0, from: { row: 1, col: 3 } });
    expect(small.loot).toEqual([]);
  });
});

describe('room for a charm', () => {
  it('is left by each of its bosses once, and carries into the next cycle', () => {
    let { character } = newGame('gleaner', 3);
    expect(shutSlots(character)).toHaveLength(2);
    for (const [i, place] of SLOTS.entries()) {
      const entered = enterChamber(before(place, { character }))!;
      const won = finishChamber(entered.state, { ...fightOf(entered), phase: 'won' })!;
      expect(won.gains).toEqual(['slot']);
      expect(won.state.carried.phials).toBe(1);
      character = won.state.character;
      expect([character.charmSlots, shutSlots(character).length]).toEqual([3 + i, 1 - i]);
      if (!place.area.last) continue;
      const turned = turnVigil(won.state)!.state;
      expect(turned.character).toMatchObject({ charmSlots: MAX_CHARM_SLOTS, once: character.once });
      const again = enterChamber(before(place, { character, cycle: 2 }))!;
      expect(finishChamber(again.state, { ...fightOf(again), phase: 'won' })!).toMatchObject({ gains: [], state: { character: { charmSlots: MAX_CHARM_SLOTS } } });
    }
  });

  it('never goes over the most there is, nor do phials', () => {
    const greedy = Array.from({ length: 9 }, (_, i) => String(i)).reduce((c, from) => give(give(c, 'slot', from), 'phial', from), newCharacter('votary'));
    expect([greedy.charmSlots, greedy.phialsMax]).toEqual([MAX_CHARM_SLOTS, 3 + PHIALS_TO_FIND]);
  });
});

describe('the warden of the Deepwell', () => {
  /** Under the last floor before the one with this warden. */
  const above = (floor: number, over: Partial<GameState['character']> = {}): GameState => {
    const fresh = newGame('lampwright', 11);
    const down = enterWell({ ...fresh, character: { ...fresh.character, ...over }, cycle: 2, carried: { health: 40, phials: 1, curse: 0 }, well: { ...fresh.well, lit: 200 } }, floor - 5)!;
    return { ...down, well: { ...down.well, run: { ...down.well.run!, cleared: floor - 1 } } };
  };
  const beat = (state: GameState) => {
    const { warden } = floorOf(state)!;
    const entered = enterFloor(state)!;
    return finishFloor(entered.state, { ...fightOf(entered), phase: 'won', loot: [{ source: 'slain', enemy: warden, roll: 7 }] })!.won;
  };

  it(`leaves a phial from floor ${PHIAL_FROM} down, once`, () => {
    expect(beat(above(PHIAL_FROM - 5)).gains).toEqual([]);
    for (const floor of [PHIAL_FROM, PHIAL_FROM + 35]) {
      const won = beat(above(floor));
      expect(won.gains).toEqual(['phial']);
      expect(won.state.character).toMatchObject({ phialsMax: 5, once: [WELL] });
      // Sat down at the Lantern with all of them full, and up again with one more than was taken down.
      expect(won.state.carried.phials).toBe(5);
      expect(climbOut(won.state)!.carried.phials).toBe(2);
    }
    expect(beat(above(PHIAL_FROM + 5, { once: [WELL] })).gains).toEqual([]);
  });
});
