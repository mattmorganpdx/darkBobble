import { describe, expect, it } from 'vitest';
import { battle } from '../sim/battle';
import type { BattleState } from '../sim/types';
import { chamberProblems } from './chamber';
import { levelCost, loadoutOf } from './character';
import { canTravel, die, enterChamber, finishChamber, newGame, raise, rest, travel } from './run';
import { progressIn } from './progress';
import type { Entered, GameState } from './types';

const remnantIn = (rows: BattleState['rows']): number[] =>
  rows.flat().flatMap((c) => (c?.kind === 'relic' && c.relic === 'remnant' ? [c.value] : []));

/** A battle as the sim would leave it. `collect` takes the remnant out of the clot and into the motes, as a drop does. */
function battleAfter(entered: Entered, phase: Exclude<BattleState['phase'], 'playing'>, motes: number, options: { collect?: boolean; player?: Partial<BattleState['player']> } = {}): BattleState {
  const { chamber, loadout, carried, seed } = entered;
  const taken = options.collect ? remnantIn(chamber.rows)[0] : 0;
  return {
    ...battle.start(chamber, loadout, carried, seed),
    phase,
    turn: 9,
    rows: options.collect ? chamber.rows.map((row) => row.map((c) => (c?.kind === 'relic' && c.relic === 'remnant' ? null : c))) : chamber.rows,
    enemies: [],
    player: { health: carried.health, phials: carried.phials, curse: carried.curse, maxHealth: loadout.maxHealth, hollowed: false, motes: motes + taken, ...options.player },
  };
}

const go = (state: GameState, ...path: string[]): GameState => path.reduce((s, node) => travel(s, node)!.state, state);
function win(state: GameState, motes = 100, options: Parameters<typeof battleAfter>[3] = {}) {
  const entered = enterChamber(state)!;
  return finishChamber(entered.state, battleAfter(entered, 'won', motes, options))!;
}
function lose(state: GameState, motes = 100, options: Parameters<typeof battleAfter>[3] = {}) {
  const entered = enterChamber(state)!;
  return die(entered.state, battleAfter(entered, 'lost', motes, options))!;
}
/** Travels and wins each node in turn, walking straight through Lanterns. */
const clear = (state: GameState, ...path: string[]): GameState =>
  path.reduce((s, node) => (node.endsWith('lantern') ? go(s, node) : win(go(s, node), 100).state), state);

const start = newGame('lampwright', 42);

describe('travel', () => {
  it('goes only along edges, and not past a chamber that is not cleared', () => {
    expect(canTravel(start, 'narthex')).toBe(true);
    expect(canTravel(start, 'nave')).toBe(false);
    expect(canTravel(start, 'chandlers-door')).toBe(false);
    const at = go(start, 'narthex');
    expect(canTravel(at, 'nave')).toBe(false);
    expect(canTravel(at, 'door-lantern')).toBe(true);
    expect(canTravel(win(at).state, 'nave')).toBe(true);
  });
  it('lets a player back out only the way they came', () => {
    const at = go(clear(start, 'narthex', 'nave'), 'choir-stair');
    expect(canTravel(at, 'nave')).toBe(true);
    expect(canTravel(at, 'choir-lantern')).toBe(false);
  });
  it('waits for the battle', () => {
    const entered = enterChamber(go(start, 'narthex'))!;
    const fighting = { ...entered.state, battle: battleAfter(entered, 'won', 0) };
    expect(travel(fighting, 'door-lantern')).toBeNull();
    expect(enterChamber(fighting)).toBeNull();
  });
});

describe('a chamber', () => {
  it('is entered with what is carried, and a new battle seed each attempt', () => {
    const at = { ...go(start, 'narthex'), carried: { health: 41, phials: 1, curse: 20 } };
    const first = enterChamber(at)!;
    const second = enterChamber(first.state)!;
    expect(first.carried).toEqual({ health: 41, phials: 1, curse: 20, items: { pitch: 0, cure: 0, wick: 0 } });
    expect(first.loadout).toEqual(loadoutOf(at.character));
    expect(second.chamber).toEqual(first.chamber);
    expect(second.seed).not.toBe(first.seed);
  });
  it('cannot be entered at a Lantern or once cleared', () => {
    expect(enterChamber(start)).toBeNull();
    expect(enterChamber(clear(start, 'narthex'))).toBeNull();
  });
  it('banks motes and carries health, phials and curse on', () => {
    const done = win(go(start, 'narthex'), 130, { player: { health: 55, phials: 2, curse: 30 } });
    expect(done).toMatchObject({ motes: 130, reclaimed: 0, opened: null, slain: null });
    expect(done.state.character).toMatchObject({ motes: 130, lifetimeMotes: 130 });
    expect(done.state.carried).toEqual({ health: 55, phials: 2, curse: 30 });
    expect(progressIn(done.state).cleared).toEqual(['narthex']);
  });
  it('carries hollowing as a full curse', () => {
    expect(win(go(start, 'narthex'), 0, { player: { hollowed: true, curse: 0 } }).state.carried.curse).toBe(100);
  });
  it('is not finished by a battle that was not won', () => {
    const entered = enterChamber(go(start, 'narthex'))!;
    expect(finishChamber(entered.state, battleAfter(entered, 'lost', 10))).toBeNull();
  });
});

describe('death and the remnant', () => {
  const dead = lose(go(clear(start, 'narthex'), 'nave'), 40);

  it('leaves every carried mote where the player fell and wakes them rested', () => {
    expect(dead.remnant).toEqual({ area: 'chapel', node: 'nave', motes: 140 });
    expect(dead).toMatchObject({ lost: 0, wokeAt: 'door-lantern' });
    expect(dead.state).toMatchObject({ at: 'door-lantern', progress: { chapel: { cleared: [] } }, battle: null, remnant: dead.remnant });
    expect(dead.state.character).toMatchObject({ motes: 0, lifetimeMotes: 140 });
    expect(dead.state.carried).toEqual({ health: 100, phials: 4, curse: 0 });
  });

  it('lodges the remnant in that chamber and no other', () => {
    const narthex = go(dead.state, 'narthex');
    expect(remnantIn(enterChamber(narthex)!.chamber.rows)).toEqual([]);
    const nave = enterChamber(go(win(narthex).state, 'nave'))!;
    expect(remnantIn(nave.chamber.rows)).toEqual([140]);
    expect(chamberProblems(nave.chamber)).toEqual([]);
  });

  it('gives the motes back once, without scoring them twice', () => {
    const back = win(go(clear(dead.state, 'narthex'), 'nave'), 60, { collect: true });
    expect(back).toMatchObject({ motes: 200, reclaimed: 140 });
    expect(back.state.remnant).toBeNull();
    expect(back.state.character).toMatchObject({ motes: 300, lifetimeMotes: 300 });
  });

  it('gives back a remnant left hanging when the chamber is won', () => {
    const back = win(go(clear(dead.state, 'narthex'), 'nave'), 60);
    expect(back).toMatchObject({ motes: 200, reclaimed: 140 });
    expect(back.state.remnant).toBeNull();
    expect(back.state.character).toMatchObject({ motes: 300, lifetimeMotes: 300 });
  });

  it('counts deaths, and turns whichever way the battle went', () => {
    expect(dead.state.tally).toEqual({ deaths: 1, turns: 18 });
    expect(rest(dead.state)!.state.tally).toEqual(dead.state.tally);
  });

  it('is lost for good by dying again before reaching it', () => {
    const again = lose(go(dead.state, 'narthex'), 15);
    expect(again.lost).toBe(140);
    expect(again.remnant).toEqual({ area: 'chapel', node: 'narthex', motes: 15 });
    const empty = lose(go(dead.state, 'narthex'), 0);
    expect(empty).toMatchObject({ lost: 140, remnant: null });
    expect(empty.state.remnant).toBeNull();
  });

  it('is dropped again, not lost, by dying after collecting it', () => {
    const again = lose(go(clear(dead.state, 'narthex'), 'nave'), 10, { collect: true });
    expect(again).toMatchObject({ lost: 0, remnant: { node: 'nave', motes: 250 } });
    expect(again.state.character.lifetimeMotes).toBe(250);
  });
});

describe('the whole of the Chapel', () => {
  const sidePath = go(clear(start, 'narthex', 'nave', 'almonry'), 'nave');
  const second = rest(go(clear(sidePath, 'choir-stair'), 'choir-lantern'))!;

  it('kindles a Lantern once and wakes the player there from then on', () => {
    expect(second).toMatchObject({ kindled: true, lantern: 'choir-lantern' });
    expect(second.reset).toEqual(['narthex', 'nave', 'almonry', 'choir-stair']);
    expect(rest(second.state)!.kindled).toBe(false);
    expect(lose(go(second.state, 'font')).wokeAt).toBe('choir-lantern');
  });

  const beforeLever = go(clear(second.state, 'font', 'sextons-walk'), 'bell-rope');
  const lever = win(beforeLever);

  it('opens the lift with the lever, once, and keeps it through rest and death', () => {
    expect(lever.opened?.id).toBe('chapel-lift');
    const woken = lose(go(lever.state, 'chandlers-door')).state;
    expect(woken).toMatchObject({ at: 'choir-lantern', progress: { chapel: { shortcuts: ['chapel-lift'], cleared: [] } } });
    const upstairs = go(woken, 'door-lantern');
    expect(canTravel(upstairs, 'chandlers-door')).toBe(true);
    expect(win(go(clear(woken, 'font', 'sextons-walk'), 'bell-rope')).opened).toBeNull();
  });

  it('remembers a slain boss through rest, and lets the player walk through its chamber', () => {
    const slain = win(go(lever.state, 'chandlers-door'), 1500);
    expect(slain).toMatchObject({ slain: 'chandler' });
    const rested = rest(go(slain.state, 'door-lantern'))!;
    expect(rested.state).toMatchObject({ progress: { chapel: { slain: ['chandler'], cleared: ['chandlers-door'], shortcuts: ['chapel-lift'] } } });
    expect(rested.reset).not.toContain('chandlers-door');
    expect(enterChamber(go(rested.state, 'chandlers-door'))).toBeNull();
  });
});

describe('at a Lantern', () => {
  it('rests to full and reports what that mended', () => {
    const hurt = { ...start, carried: { health: 30, phials: 1, curse: 100 } };
    expect(rest(hurt)).toMatchObject({ healed: 70, phials: 3, curseLifted: 100, state: { carried: { health: 100, phials: 4, curse: 0 } } });
  });
  it('sells levels there and nowhere else', () => {
    const rich = { ...start, character: { ...start.character, motes: 1000 } };
    const raised = raise(rich, 'vigor')!;
    expect(raised.cost).toBe(levelCost(1));
    expect(raised.state.character).toMatchObject({ level: 2, motes: 1000 - levelCost(1) });
    expect(raised.state.carried.health).toBe(loadoutOf(raised.state.character).maxHealth);
    expect(raise(go(rich, 'narthex'), 'vigor')).toBeNull();
    expect(raise(start, 'vigor')).toBeNull();
  });
});

it('never changes the state it is given', () => {
  const freeze = <T>(v: T): T => {
    if (typeof v === 'object' && v !== null) Object.values(Object.freeze(v)).forEach(freeze);
    return v;
  };
  const rich = freeze({ ...newGame('lampwright', 7), character: { ...newGame('lampwright', 7).character, motes: 5000 } });
  const at = freeze(go(freeze(raise(rich, 'might')!.state), 'narthex'));
  const dead = freeze(lose(at).state);
  const back = freeze(win(freeze(go(dead, 'narthex'))).state);
  expect(rest(freeze(go(back, 'door-lantern')))!.state.progress.chapel.cleared).toEqual([]);
});
