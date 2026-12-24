import { afterEach, describe, expect, it } from 'vitest';
import { areaBelow, AREAS } from '../data/areas';
import { battle } from '../sim/battle';
import { onlyTheChapelAndProving, PROVING } from '../testing/areas';
import { chamberFor, nodeOf } from './area';
import { progressIn } from './progress';
import { die, enterChamber, finishChamber, newGame, rest, travel } from './run';
import { done } from './test-kit';
import { crossTo, descend, litLanterns, wayDown } from './travel';
import type { GameState } from './types';

onlyTheChapelAndProving();

/** At the Chandler's door, with the Chandler dead. */
const atTheDoor: GameState = {
  ...newGame('lampwright', 42),
  at: 'chandlers-door',
  from: 'bell-rope',
  carried: { health: 12, phials: 0, curse: 40 },
  progress: done({ kindled: ['door-lantern', 'choir-lantern'], cleared: ['narthex', 'chandlers-door'], slain: ['chandler'], shortcuts: ['chapel-lift'] }),
};
const door = nodeOf(AREAS.chapel, 'chandlers-door');
const below = PROVING;

describe('the way down', () => {
  afterEach(() => void (AREAS[PROVING.id] = PROVING));

  it('goes to the next area there is, and is not open while there is none', () => {
    expect(wayDown(atTheDoor, door)).toBe(below);
    expect(wayDown({ ...atTheDoor, progress: done({ cleared: ['narthex'] }) }, door)).toBeNull();
    expect(wayDown(atTheDoor, nodeOf(AREAS.chapel, 'narthex'))).toBeNull();
    delete AREAS[PROVING.id];
    expect([wayDown(atTheDoor, door), descend(atTheDoor)]).toEqual([null, null]);
    AREAS['far-below'] = { ...PROVING, id: 'far-below', depth: 5 };
    expect(areaBelow('chapel')?.id).toBe('far-below');
    expect(areaBelow('far-below')).toBeNull();
    delete AREAS['far-below'];
  });

  it('ends at a Lantern that takes light, and is a rest', () => {
    const down = descend(atTheDoor)!;
    expect(down).toMatchObject({ area: below, lantern: below.start, isNew: true });
    expect(down.state).toMatchObject({ area: below.id, at: below.start, from: null, lastLantern: below.start, carried: { health: 100, phials: 4, curse: 0 } });
    expect(progressIn(down.state)).toMatchObject({ kindled: [below.start], cleared: [] });
    expect(progressIn(down.state, 'chapel')).toEqual(atTheDoor.progress.chapel);
    expect(descend({ ...down.state, at: atTheDoor.at, area: 'chapel' })!.isNew).toBe(false);
  });

  it('is only taken from the door, and not in the middle of a battle', () => {
    expect(descend({ ...atTheDoor, at: 'door-lantern' })).toBeNull();
    const fight = battle.start(chamberFor(AREAS.chapel, 'narthex', 1), enterChamber({ ...newGame('lampwright', 1), at: 'narthex' })!.loadout, { health: 1, phials: 0, curse: 0 }, 1);
    expect(descend({ ...atTheDoor, battle: fight })).toBeNull();
  });
});

describe('from Lantern to Lantern', () => {
  const deep = descend(atTheDoor)!.state;

  it('lists those that are lit, by area', () => {
    expect(litLanterns(deep).map(({ area, lanterns }) => [area.id, lanterns.map((n) => n.id)])).toEqual([['chapel', ['door-lantern', 'choir-lantern']], [below.id, [below.start]]]);
    expect(litLanterns(newGame('lampwright', 1))).toEqual([]);
  });

  it('goes to any other, in any area, and wakes there from then on', () => {
    const hurt = { ...deep, carried: { health: 30, phials: 1, curse: 5 } };
    const back = crossTo(hurt, 'chapel', 'choir-lantern')!;
    expect(back.state).toMatchObject({ area: 'chapel', at: 'choir-lantern', from: null, lastLantern: 'choir-lantern', carried: hurt.carried });
    expect(back.state.progress).toEqual(hurt.progress);
    expect(crossTo(back.state, below.id, below.start)!.state).toEqual(hurt);
    expect(crossTo(back.state, 'chapel', 'door-lantern')!.state.at).toBe('door-lantern');

    const entered = enterChamber(travel(back.state, 'font')!.state)!;
    const died = die(entered.state, { ...battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed), phase: 'lost' })!;
    expect(died.wokeAt).toBe('choir-lantern');
  });

  it('needs both to be lit, and the player to be sitting at one', () => {
    const cold = { ...deep, progress: { ...deep.progress, ...done({ kindled: ['door-lantern'] }) } };
    expect(crossTo(cold, 'chapel', 'choir-lantern')).toBeNull();
    expect(crossTo(deep, below.id, below.start)).toBeNull();
    expect(crossTo(deep, 'chapel', 'narthex')).toBeNull();
    expect(crossTo(deep, 'nowhere', 'door-lantern')).toBeNull();
    expect(crossTo(atTheDoor, 'chapel', 'door-lantern')).toBeNull();
    expect(crossTo({ ...cold, area: 'chapel', at: 'choir-lantern' }, 'chapel', 'door-lantern')).toBeNull();
  });
});

describe('two areas at once', () => {
  const deep = descend(atTheDoor)!.state;
  const first = PROVING.nodes[1].id;
  const enter = (state: GameState) => enterChamber(state)!;
  const at = travel(deep, first)!.state;

  it('keeps what is done in each apart: resting in one fills no chamber of the other', () => {
    const entered = enter(at);
    const won = finishChamber(entered.state, { ...battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed), phase: 'won' })!.state;
    expect(progressIn(won).cleared).toEqual([first]);
    expect(progressIn(won, 'chapel').cleared).toEqual(['narthex', 'chandlers-door']);
    const up = crossTo(travel(won, below.start)!.state, 'chapel', 'door-lantern')!.state;
    const rested = rest(up)!;
    expect(rested.reset).toEqual(['narthex']);
    expect(progressIn(rested.state).cleared).toEqual(['chandlers-door']);
    expect(progressIn(rested.state, below.id).cleared).toEqual([first]);
  });

  it('leaves the remnant in the area it fell in', () => {
    const entered = enter({ ...at, character: { ...at.character, motes: 90 } });
    const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    const dead = die(entered.state, { ...fight, phase: 'lost' })!;
    expect(dead.remnant).toEqual({ area: below.id, node: first, motes: 90 });
    const up = crossTo(dead.state, 'chapel', 'door-lantern')!.state;
    expect(up.remnant).toEqual(dead.remnant);
    const remnants = (state: GameState): number => enter(state).chamber.rows.flat().filter((c) => c?.kind === 'relic' && c.relic === 'remnant').length;
    expect(remnants(travel(rest(up)!.state, 'narthex')!.state)).toBe(0);
    expect(remnants(travel(dead.state, first)!.state)).toBe(1);
  });
});
