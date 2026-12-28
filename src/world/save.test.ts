import { describe, expect, it } from 'vitest';
import { CHARMS } from '../data/charms';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { battle } from '../sim/battle';
import V1 from './fixtures/save-v1.json';
import V3 from './fixtures/save-v3.json';
import V4 from './fixtures/save-v4.json';
import V5 from './fixtures/save-v5.json';
import V6 from './fixtures/save-v6.json';
import V7 from './fixtures/save-v7.json';
import { newCharacter } from './character';
import { enterWell } from './deepwell';
import { NO_WELL } from './place';
import { handedOn, NO_RECORDS } from './records';
import { enterChamber, finishChamber, newGame, travel } from './run';
import { NO_DEEDS, swear } from './oaths';
import { BACKUP_KEY, load, migrate, save, SAVE_KEY, SAVE_VERSION, VISITS_KEY, type StorageLike } from './save';
import { done } from './test-kit';
import type { GameState } from './types';
import { callOn } from './wanderers';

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
    const { cleared, shortcuts, bossesSlain, ...kept } = VERSION_0;
    expect(state).toMatchObject({ ...kept, version: SAVE_VERSION, seed: 0, attempts: 0, from: null, progress: done({ kindled: ['choir-lantern'], cleared, shortcuts, slain: bossesSlain }) });
    expect(travel(state, 'font')).not.toBeNull();
  });

  // Written by the build before there was gear, one turn into the Listing Nave.
  it('are brought up from version 1 in the middle of a battle, with bare hands, and play on', () => {
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(V1) }))!;
    const { kindled, cleared, shortcuts, bossesSlain, ...kept } = V1;
    expect(state).toMatchObject({ ...kept, version: SAVE_VERSION, progress: done({ kindled, cleared, shortcuts, slain: bossesSlain }) });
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
    const { tally: _, hints: __, progress: ___, met: ____, read: _____, well: ______, records: _______, ...old } = { ...newGame('lampwright', 1), version: 2, kindled: [], cleared: [], shortcuts: [], bossesSlain: [], opened: [] };
    expect(migrate(old)).toEqual({ ...newGame('lampwright', 1), progress: done({}) });
  });

  // Written by the build before there was more than one area: the Chandler dead, the lift open, a remnant in the Font, and
  // three turns into the Nave again. Osk had been called on twice and Marl once, which was kept beside it.
  describe('from version 3', () => {
    const VISITS = { seed: V3.seed, times: { 'Osk the Pew-Opener': 2, 'Marl, Who Mends': 1 } };
    const stored = (visits: unknown = VISITS) => fakeStorage({ [SAVE_KEY]: JSON.stringify(V3), [VISITS_KEY]: typeof visits === 'string' ? visits : JSON.stringify(visits) });
    const state = load(stored())!;

    it('keep everything, by area', () => {
      const { kindled, cleared, shortcuts, bossesSlain, opened, version, battle: fight, ...kept } = V3;
      expect(version).toBe(3);
      expect(opened).toEqual(['chapel/almonry/1:chest']);
      const { progress, met, read, battle: now, version: is, well, records, ...rest } = state;
      expect(rest).toEqual({ ...kept, character: { ...kept.character, inventory: { ...kept.character.inventory, lees: 0 }, oath: null, oaths: {}, once: [] }, deeds: NO_DEEDS });
      expect([well, records]).toEqual([NO_WELL, NO_RECORDS]);
      expect(is).toBe(SAVE_VERSION);
      expect(progress).toEqual({ chapel: { kindled, cleared, shortcuts, slain: bossesSlain, opened: ['almonry:chest'] } });
      expect(read).toEqual([]);
      expect(now).toEqual({ ...fight, scale: { health: 1, harm: 1, guard: 1, motes: 1 } });
      expect(met).toEqual({ 'Osk the Pew-Opener': { visits: 2, stage: 0, here: 0, given: false }, 'Marl, Who Mends': { visits: 1, stage: 0, here: 0, given: false } });
      expect(callOn(state, 'Osk the Pew-Opener').visits).toBe(3);
      expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
    });

    it('play on as they would have', () => {
      const entered = enterChamber({ ...state, battle: null })!;
      expect(entered.chamber.id).toBe(state.battle!.chamber);
      const fresh = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
      expect(Object.keys(state.battle!).sort()).toEqual(Object.keys(fresh).sort());
      const fight = structuredClone(state.battle!);
      expect(battle.act(fight, { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
      // The chest was had before.
      const chest = { ...state, at: 'almonry', from: 'nave', battle: null };
      expect(finishChamber(chest, { ...fight, phase: 'won', loot: [{ source: 'chest', roll: 1 }] })!.found).toEqual([]);
    });

    it.each([['of another Vigil', { ...VISITS, seed: 1 }], ['that make no sense', { seed: V3.seed, times: { Osk: -2, Marl: 'x' } }], ['that cannot be read', '{'], ['that are not there', null]])('forget visits %s', (_, visits) => {
      expect(load(stored(visits))).toEqual({ ...state, met: {} });
    });
  });

  // Written by the build before there was a Deepwell: a Votary at level 14, once dead, three turns into the Row Shelved Twice.
  describe('from version 4', () => {
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(V4) }))!;

    it('keep everything, with a well nobody has been down and no records', () => {
      expect(V4.version).toBe(4);
      expect(state).toEqual({ ...V4, version: SAVE_VERSION, character: { ...V4.character, inventory: { ...V4.character.inventory, lees: 0 }, oath: null, oaths: {}, once: [] }, deeds: NO_DEEDS, well: NO_WELL, records: NO_RECORDS });
      expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
    });

    it('play on, and may go down it, the Chandler being dead', () => {
      expect(battle.act(structuredClone(state.battle!), { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
      expect(enterWell(state, 0)).toBeNull();
      const down = enterWell({ ...state, battle: null }, 0)!;
      expect(load(fakeStorage({ [SAVE_KEY]: JSON.stringify(down) }))).toEqual(down);
      expect(handedOn(state).before).toEqual({ vigils: 1, motes: V4.character.lifetimeMotes, deaths: 1, cycles: 0 });
    });
  });

  // Written by the build before there were oaths: a Votary at level 9, two turns into the seventh floor of the Deepwell.
  it('from version 5 have sworn to nothing, and may', () => {
    expect(V5.version).toBe(5);
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(V5) }))!;
    expect(state).toEqual({ ...V5, version: SAVE_VERSION, character: { ...V5.character, inventory: { ...V5.character.inventory, lees: 0 }, oath: null, oaths: {}, once: [] }, deeds: NO_DEEDS });
    expect(battle.act(structuredClone(state.battle!), { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
    const out = { ...state, battle: null, well: { ...state.well, run: null }, area: 'chapel', at: 'unclaimed-stalls', from: null, lastLantern: 'door-lantern' };
    const sworn = swear(out, 'wick-trimmers')!.state;
    expect(load(fakeStorage({ [SAVE_KEY]: JSON.stringify(sworn) }))).toEqual(sworn);
  });

  // Written by the build before there were lees, or any change in a cycle but its numbers: a Lampwright in the second, sworn, two
  // turns into the Listing Nave.
  it('from version 6 have no lees, finish the battle they were in as it began, and find the next changed', () => {
    expect(V6.version).toBe(6);
    const state = load(fakeStorage({ [SAVE_KEY]: JSON.stringify(V6) }))!;
    // And all that there is to be given once, having been to the bottom and past floor 25 of the well.
    const once = ['catacombs/bearers-turning', 'archive/readers-door', 'gardens/hedge', 'throne/seat', 'deepwell'];
    expect(state).toEqual({ ...V6, version: SAVE_VERSION, character: { ...V6.character, inventory: { ...V6.character.inventory, lees: 0 }, charmSlots: 4, phialsMax: 7, once }, carried: { ...V6.carried, phials: 7 } });
    const entered = enterChamber({ ...state, battle: null })!;
    // So that the game knows it for the chamber the player is in.
    expect(entered.chamber.id).toBe(state.battle!.chamber);
    expect(battle.act(structuredClone(state.battle!), { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
    expect(state.battle!.scale.health).toBe(8.7);
    expect([entered.chamber.sunk, entered.chamber.scale!.health]).toEqual([1, 8.2]);
  });

  // Written by the build before anything was given once: a Lampwright at level 26 with the Reader dead, 2 of 5 phials drunk since the
  // last rest, two turns into the Hedge, where a phial hangs from now on.
  describe('from version 7', () => {
    type Old = typeof V7;
    const read = (old: object): GameState => load(fakeStorage({ [SAVE_KEY]: JSON.stringify(old) }))!;
    const { battle: _, ...resting } = V7;
    const at = (over: Partial<Record<keyof Old, unknown>>): GameState => read({ ...resting, battle: null, ...over });
    const { chapel, catacombs, archive, gardens } = V7.progress;
    const given = ({ character: { once, charmSlots, phialsMax }, carried }: GameState) => ({ once, charmSlots, phialsMax, phials: carried.phials });
    const [bearers, reader, hedge, seat] = ['catacombs/bearers-turning', 'archive/readers-door', 'gardens/hedge', 'throne/seat'];

    it('keep everything, have what they are past, and no more', () => {
      expect(V7.version).toBe(7);
      const state = read(V7);
      expect(state).toEqual({ ...V7, version: SAVE_VERSION, character: { ...V7.character, charmSlots: 3, phialsMax: 5, once: [bearers, reader] }, carried: { ...V7.carried, phials: 4 } });
      expect(read(state)).toEqual(state);
    });

    it('play on in the battle they were in, and have its phial for winning it, there being none in the clot', () => {
      const state = read(V7);
      const fight = structuredClone(state.battle!);
      expect(fight).toEqual(V7.battle);
      expect(enterChamber({ ...state, battle: null })!.chamber.id).toBe(fight.chamber);
      expect(battle.act(fight, { kind: 'fire', angle: 0.2 }).at(-1)?.kind).toBe('queue');
      const won = finishChamber(state, { ...fight, phase: 'won' })!;
      expect(won).toMatchObject({ gains: ['phial'], phialLeft: false });
      expect(given(won.state)).toEqual({ once: [bearers, reader, hedge], charmSlots: 3, phialsMax: 6, phials: fight.player.phials + 1 });
    });

    it.each([
      ['that has been nowhere yet', { progress: { chapel }, area: 'chapel', at: 'door-lantern', from: null, lastLantern: 'door-lantern' }, [], 2, 4, 3],
      ['in the Catacombs, short of the Bearers', { progress: { chapel, catacombs: { ...catacombs, cleared: ['curtained-walk'], shortcuts: [], slain: [] } } }, [], 2, 4, 3],
      ['with the Bearers slain since the last rest', { progress: { chapel, catacombs: { ...catacombs, cleared: ['curtained-walk', 'bearers-turning'], shortcuts: [], slain: [] } } }, [bearers], 2, 5, 4],
      ['with the hoist down, and rested since', { progress: { chapel, catacombs: { ...catacombs, cleared: [], slain: [] } } }, [bearers], 2, 5, 4],
      ['in the Archive, its boss alive', { progress: { chapel, catacombs, archive: { ...archive, cleared: ['book-lift'], slain: [] } } }, [bearers], 2, 5, 4],
      ['with the barrow gate open', { progress: { chapel, catacombs, archive, gardens: { ...gardens, shortcuts: ['gardens-gate'] } } }, [bearers, reader, hedge], 3, 6, 5],
      ['with the last boss dead', { progress: { chapel, catacombs, archive, gardens: { ...gardens, slain: ['mother-of-moths'] }, throne: { ...gardens, kindled: ['stair-lantern'], cleared: ['seat'], slain: ['first-lampwright'] } } }, [bearers, reader, hedge, seat], 4, 6, 5],
      ['in the second cycle, having done nothing in it', { cycle: 2, progress: {}, area: 'chapel', at: 'door-lantern', from: null, lastLantern: 'door-lantern' }, [bearers, reader, hedge, seat], 4, 6, 5],
      ['with the Lantern under floor 25 lit', { well: { ...V7.well, lit: 25 } }, [bearers, reader, 'deepwell'], 3, 6, 5],
      ['with floor 25 died on, and its warden alive', { well: { ...V7.well, lit: 20 }, records: { ...V7.records, deepest: { lampwright: { floor: 25, began: 0 } } } }, [bearers, reader], 3, 5, 4],
      ['with a record from the Vigil before', { well: { ...V7.well, lit: 0 }, records: { ...V7.records, deepest: { lampwright: { floor: 80, began: 0 } } } }, [bearers, reader], 3, 5, 4],
    ])('%s', (_, over, once, charmSlots, phialsMax, phials) => {
      expect(given(at(over))).toEqual({ once, charmSlots, phialsMax, phials });
    });

    it('down the well come out with what they went in with, and the phials they had earned', () => {
      const run = { seed: 5, level: 26, began: 25, cleared: 27, turns: 40, outside: { health: 90, phials: 2, curse: 0 } };
      const state = at({ well: { dug: 3, lit: 25, run } });
      expect(state.well.run).toEqual({ ...run, outside: { ...run.outside, phials: 4 } });
      expect(state.carried.phials).toBe(5);
    });
  });

  it('keep what has been worked into a sling, and gear of the far end that is not loaded', () => {
    const { character, ...rest } = newGame('lampwright', 1);
    const state = { ...rest, character: { ...character, sling: { id: 'windlass', plus: 10, infused: 'heavy' }, charms: ['ballast'], rites: ['long-watch'], inventory: { ...character.inventory, lees: 4 } } };
    const gone = { SLINGS: SLINGS.windlass, CHARMS: CHARMS.ballast, RITES: RITES['long-watch'] };
    delete SLINGS.windlass;
    delete CHARMS.ballast;
    delete RITES['long-watch'];
    expect(load(fakeStorage({ [SAVE_KEY]: JSON.stringify(state) }))).toEqual(state);
    Object.assign(SLINGS, { windlass: gone.SLINGS });
    Object.assign(CHARMS, { ballast: gone.CHARMS });
    Object.assign(RITES, { 'long-watch': gone.RITES });
  });

  it('may have been in an area this build does not have', () => {
    const state = { ...newGame('lampwright', 1), progress: { ...done({ kindled: ['door-lantern'] }), ...done({ cleared: ['a-room'] }, 'drained-sea') } };
    expect(load(fakeStorage({ [SAVE_KEY]: JSON.stringify(state) }))).toEqual(state);
  });

  const good = newGame('lampwright', 1);
  it.each([
    ['cut short', JSON.stringify(good).slice(0, 80)],
    ['not an object', '7'],
    ['from a later version', JSON.stringify({ ...good, version: SAVE_VERSION + 1 })],
    ['missing its character', JSON.stringify({ ...good, character: undefined })],
    ['holding a stat that is not a number', JSON.stringify({ ...good, character: { ...good.character, stats: { vigor: 'x' } } })],
    ['holding gear nobody made', JSON.stringify({ ...good, character: { ...good.character, sling: { id: 'spoon', plus: 0 } } })],
    ['with something in the sling that nobody makes', JSON.stringify({ ...good, character: { ...good.character, sling: { id: 'censer-sling', plus: 10, infused: 'gravel' } } })],
    ['sworn to nobody there is', JSON.stringify({ ...good, character: { ...good.character, oath: 'tinkers', oaths: { tinkers: { rank: 0, counts: {} } } } })],
    ['sworn with nothing kept of it', JSON.stringify({ ...good, character: { ...good.character, oath: 'gilders' } })],
    ['of a rank there is not', JSON.stringify({ ...good, character: { ...good.character, oath: 'gilders', oaths: { gilders: { rank: 6, counts: {} } } } })],
    ['with no account of what was given once', JSON.stringify({ ...good, character: { ...good.character, once: undefined } })],
    ['with a tally that is not a count', JSON.stringify({ ...good, tally: { deaths: -1, turns: 0 } })],
    ['with progress that is not a list', JSON.stringify({ ...good, progress: { chapel: { kindled: 'all' } } })],
    ['with a chamber cleared that does not exist', JSON.stringify({ ...good, progress: done({ cleared: ['nowhere'] }) })],
    ['with a run that is not one', JSON.stringify({ ...good, well: { dug: 1, lit: 0, run: { cleared: 'far' } } })],
    ['with a record as nobody', JSON.stringify({ ...good, records: { ...NO_RECORDS, deepest: { sexton: { floor: 3, began: 0 } } } })],
    ['with somebody met who is no one', JSON.stringify({ ...good, met: { ibbot: 3 } })],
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
