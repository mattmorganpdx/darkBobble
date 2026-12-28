import { describe, expect, it } from 'vitest';
import { battle } from '../sim/battle';
import { ASIDE_KEY, BACKUP_MOST, exportSave, readBackup, replaceSave, setAside } from './backup';
import V1 from './fixtures/save-v1.json';
import V3 from './fixtures/save-v3.json';
import V4 from './fixtures/save-v4.json';
import V5 from './fixtures/save-v5.json';
import V6 from './fixtures/save-v6.json';
import V7 from './fixtures/save-v7.json';
import { enterChamber, newGame, travel } from './run';
import { load, migrate, SAVE_KEY, SAVE_VERSION, type StorageLike } from './save';
import type { GameState } from './types';

/** `room` is how many characters it holds in all. */
function fakeStorage(room = Infinity): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem(k, v) {
      const others = Object.entries(data).reduce((sum, [key, value]) => sum + (key === k ? 0 : value.length), 0);
      if (others + v.length > room) throw new Error('QuotaExceededError');
      data[k] = v;
    },
  };
}

/** In the middle of a battle. */
function fighting(): GameState {
  const entered = enterChamber(travel(newGame('votary', -99), 'narthex')!.state)!;
  const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
  battle.act(fight, { kind: 'fire', angle: 0.3 });
  return { ...entered.state, battle: fight };
}
const wrapped = (json: unknown): string => exportSave(json as GameState);

describe('a backup', () => {
  it('comes back as it went out, battle and all', () => {
    const state = fighting();
    expect(readBackup(exportSave(state))).toEqual({ state });
  });

  it('keeps letters that are not plain ones', () => {
    const state = { ...newGame('wretch', 1), read: ['žal—“✝”'] };
    expect(readBackup(exportSave(state))).toEqual({ state });
  });

  it('outlives what mail and chat do to it: broken lines, and space and marks around it', () => {
    const state = fighting();
    const text = exportSave(state);
    const [head, body] = [text.slice(0, text.lastIndexOf(' ')), text.slice(text.lastIndexOf(' ') + 1)];
    expect(readBackup(`\uFEFF\r\n  ${head}\r\n${body.replace(/.{76}/g, '$&\r\n')}\n\n`)).toEqual({ state });
  });

  it('may be the bare JSON of a save', () => {
    const state = fighting();
    expect(readBackup(JSON.stringify(state, null, 2))).toEqual({ state });
  });

  it.each([['1', V1], ['3', V3], ['4', V4], ['5', V5], ['6', V6], ['7', V7]])('from version %s is brought up to this one', (_, old) => {
    for (const text of [wrapped(old), JSON.stringify(old)]) {
      const read = readBackup(text);
      expect(read).toEqual({ state: migrate(old) });
      expect(read).toHaveProperty('state.version', SAVE_VERSION);
    }
  });

  it.each([
    ['nothing', '  \n ', 'empty'],
    ['a letter to somebody', 'Dear Osk, the pews are open.', 'foreign'],
    ['a picture', '\u0089PNG\r\n\u001a\n\u0000\u0000', 'foreign'],
    ['JSON of something else', '{"levels":{"music":1}}', 'foreign'],
    ['more than any save could be', `ashen-vigil 1 00000000 ${'A'.repeat(BACKUP_MOST)}`, 'foreign'],
    ['JSON that stops short', '{"version":6,"seed":', 'damaged'],
    ['a head without a body', 'ashen-vigil', 'damaged'],
    ['a later wrapping', 'ashen-vigil 2 whatever it may be', 'newer'],
  ])('that is %s is refused', (_, text, why) => {
    expect(readBackup(text)).toEqual({ why });
  });

  it('cut short anywhere, or with any letter changed, is refused', () => {
    const text = exportSave(newGame('lampwright', 5));
    for (let at = 1; at < text.length; at += 7) {
      expect(readBackup(text.slice(0, at)), `cut at ${at}`).toHaveProperty('why');
      const other = text[at] === 'A' ? 'B' : 'A';
      expect(readBackup(text.slice(0, at) + other + text.slice(at + 1)), `changed at ${at}`).toHaveProperty('why');
    }
  });

  it('from a later version of the game says so', () => {
    expect(readBackup(wrapped({ ...newGame('lampwright', 5), version: SAVE_VERSION + 1 }))).toEqual({ why: 'newer' });
  });

  it.each([
    ['no character', { character: null }],
    ['an area there is not', { area: 'attic' }],
    ['a place there is not', { at: 'attic' }],
    ['motes that are no number', { character: { ...newGame('lampwright', 5).character, motes: 'many' } }],
    ['a battle that is none', { battle: 7 }],
    ['a negative version', { version: -1 }],
  ])('whole, but with %s, is unusable', (_, change) => {
    expect(readBackup(wrapped({ ...newGame('lampwright', 5), ...change }))).toEqual({ why: 'unusable' });
  });
});

describe('replaceSave', () => {
  const mine = fighting();
  const other = newGame('gleaner', 3);

  it('sets the present one aside, from where it can be put back', () => {
    const storage = fakeStorage();
    storage.setItem(SAVE_KEY, JSON.stringify(mine));
    expect(setAside(storage)).toBeNull();
    expect(replaceSave(other, mine, storage)).toBe(true);
    expect([load(storage), setAside(storage)]).toEqual([other, mine]);
    expect(replaceSave(setAside(storage)!, load(storage), storage)).toBe(true);
    expect([load(storage), setAside(storage)]).toEqual([mine, other]);
  });

  it('sets aside the text of one that could not be read', () => {
    const storage = fakeStorage();
    storage.setItem(SAVE_KEY, 'not a save');
    expect(replaceSave(other, null, storage)).toBe(true);
    expect(storage.data[ASIDE_KEY]).toBe('not a save');
    expect(setAside(storage)).toBeNull();
  });

  it('changes nothing if there is no room for both', () => {
    const text = JSON.stringify(mine);
    for (const room of [text.length + 10, text.length * 2, text.length * 2 + 10]) {
      const storage = fakeStorage(room);
      storage.setItem(SAVE_KEY, text);
      const bigger = { ...mine, read: ['x'.repeat(100)] };
      expect(replaceSave(bigger, mine, storage)).toBe(false);
      expect(load(storage)).toEqual(mine);
    }
  });
});
