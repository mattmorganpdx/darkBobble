import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, readOptions, type Options } from './options';

/** Every option other than as it is at first. */
const CHANGED: Options = {
  levels: { master: 0.1, sfx: 0, music: 1 },
  vibration: false,
  motion: 'less',
  quality: 'low',
  quick: true,
  fineAim: true,
  turnSpeed: 1.5,
  confirmFire: true,
  leftHanded: true,
  boldOrbs: true,
  bigSigils: true,
  largeText: true,
  keepAwake: false,
  keysShown: true,
};

describe('readOptions', () => {
  it('gives back every option as it was stored', () => {
    for (const key of Object.keys(DEFAULT_OPTIONS) as Array<keyof Options>) expect(CHANGED[key]).not.toEqual(DEFAULT_OPTIONS[key]);
    expect(readOptions(JSON.parse(JSON.stringify(CHANGED)))).toEqual(CHANGED);
  });

  it('keeps the levels stored by builds that had nothing else', () => {
    expect(readOptions({ levels: { master: 0.3, sfx: 0.2, music: 0 } })).toEqual({ ...DEFAULT_OPTIONS, levels: { master: 0.3, sfx: 0.2, music: 0 } });
  });

  it.each([[null], ['text'], [[]], [{ levels: 'loud', motion: 'some', quality: 'best', turnSpeed: 90, quick: 'yes', fineAim: 1 }], [{ levels: { master: 7, sfx: null, music: '1' }, turnSpeed: null }]])('falls back for %j', (raw) => {
    expect(readOptions(raw)).toEqual(DEFAULT_OPTIONS);
  });

  it('never hands out the defaults themselves, for options are changed in place', () => {
    const options = readOptions(null);
    options.levels.music = 0;
    expect(readOptions(null).levels.music).toBe(DEFAULT_OPTIONS.levels.music);
  });
});
