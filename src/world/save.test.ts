import { describe, expect, it } from 'vitest';
import { battle } from '../sim/battle';
import V1 from './fixtures/save-v1.json';
import { newCharacter } from './character';
import { enterChamber, newGame, travel } from './run';
import { BACKUP_KEY, load, migrate, save, SAVE_KEY, SAVE_VERSION, type StorageLike } from './save';

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

const VERSION_0 = {
  version: 0,
  character: {
    origin: 'lampwright',
    stats: { vigor: 14, might: 12, finesse: 10, insight: 10, attunement: 10, fortune: 11 },
    level: 8,
    motes: 312,
    lifetimeMotes: 9120,
    phialsMax: 4,
  },
  cycle: 1,
  area: 'chapel',
  at: 'choir-lantern',
  lastLantern: 'choir-lantern',
  cleared: ['narthex'],
  shortcuts: [],
  bossesSlain: [],
  carried: { health: 88, phials: 2, curse: 10 },
  remnant: { area: 'chapel', node: 'font', motes: 450 },
  battle: null,
};

describe('saves', () => {
  it('come back as they went in', () => {
    const storage = fakeStorage();
    const state = enterChamber(travel(newGame('lampwright', -99), 'narthex')!.state)!.state;
    expect(save(state, storage)).toBe(true);
    expect(load(storage)).toEqual(state);
  });

  it('are null when there is none, with nothing backed up', () => {
    const storage = fakeStorage();
    expect(load(storage)).toBeNull();
    expect(storage.data).toEqual({});
  });

  it('are brought up from version 0 with the character and remnant intact', () => {
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(VERSION_0) }))!;
    expect(state).toMatchObject({ ...VERSION_0, version: SAVE_VERSION, seed: 0, attempts: 0, from: null, kindled: ['choir-lantern'] });
    expect(travel(state, 'font')).not.toBeNull();
  });

  // Written by the build before there was gear, one turn into the Listing Nave.
  it('are brought up from version 1 in the middle of a battle, with bare hands, and play on', () => {
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(V1) }))!;
    expect(state).toMatchObject({ ...V1, version: SAVE_VERSION });
    expect(state.character).toEqual({ ...newCharacter('lampwright'), motes: V1.character.motes, lifetimeMotes: V1.character.lifetimeMotes });
    const entered = enterChamber({ ...state, battle: null })!;
    const fresh = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    expect(Object.keys(state.battle!).sort()).toEqual(Object.keys(fresh).sort());
    // A battle keeps the numbers it was begun with.
    const { guideLength, guideBounces } = V1.battle.loadout;
    expect(state.battle!.loadout).toEqual({ ...fresh.loadout, guideLength, guideBounces });
    expect(battle.act(state.battle!, { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
  });

  it('from version 2 start counting deaths and turns, and get the hints', () => {
    const { tally: _, hints: __, ...old } = { ...newGame('lampwright', 1), version: 2 };
    expect(migrate(old)).toEqual(newGame('lampwright', 1));
  });

  const good = newGame('lampwright', 1);
  it.each([
    ['cut short', JSON.stringify(good).slice(0, 80)],
    ['not an object', '7'],
    ['from a later version', JSON.stringify({ ...good, version: SAVE_VERSION + 1 })],
    ['missing its character', JSON.stringify({ ...good, character: undefined })],
    ['holding a stat that is not a number', JSON.stringify({ ...good, character: { ...good.character, stats: { vigor: 'x' } } })],
    ['holding gear nobody made', JSON.stringify({ ...good, character: { ...good.character, sling: { id: 'spoon', plus: 0 } } })],
    ['with a tally that is not a count', JSON.stringify({ ...good, tally: { deaths: -1, turns: 0 } })],
    ['at a node that does not exist', JSON.stringify({ ...good, at: 'nowhere' })],
    ['in an area named like an object method', JSON.stringify({ ...good, area: 'toString' })],
  ])('are refused but kept aside when %s', (_, text) => {
    const storage = fakeStorage({ [SAVE_KEY]: text });
    expect(load(storage)).toBeNull();
    expect(storage.data[BACKUP_KEY]).toBe(text);
  });

  it('survive storage that throws', () => {
    const blocked: StorageLike = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('full'); },
    };
    expect(load(blocked)).toBeNull();
    expect(save(good, blocked)).toBe(false);
  });

  it('do not migrate a version nobody wrote', () => {
    expect(migrate({ ...VERSION_0, version: -1 })).toBeNull();
  });
});
