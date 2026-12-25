import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../core/options';
import { AREAS } from '../data/areas';
import { battle } from '../sim/battle';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import { chamberFor } from '../world/area';
import { newCharacter } from '../world/character';
import { newGame } from '../world/run';
import { done } from '../world/test-kit';
import type { GameState } from '../world/types';
import { routeTo } from './route';
import { loadOptions, OPTIONS_KEY, saveOptions } from './storage';
import { counter, nextLevel, nextPoint, relicsTaken } from './words';

const game = (over: Partial<GameState> = {}): GameState => ({ ...newGame('lampwright', 1), ...over });
const path = (state: GameState, to: string): string[] | undefined => routeTo(state, to)?.map((step) => step.to.id);

describe('routeTo', () => {
  it('walks through cleared chambers and stops at the first that is not', () => {
    const state = game({ progress: done({ cleared: ['narthex', 'nave'] }) });
    expect(path(state, 'choir-stair')).toEqual(['narthex', 'nave', 'choir-stair']);
    expect(path(state, 'choir-lantern')).toBeUndefined();
  });

  it('takes an opened shortcut, and leaves the state at the target', () => {
    const steps = routeTo(game({ progress: done({ shortcuts: ['chapel-lift'] }) }), 'chandlers-door')!;
    expect(steps.map((s) => s.to.id)).toEqual(['chandlers-door']);
    expect(steps[0].state.at).toBe('chandlers-door');
  });

  it('only leads back out of a chamber not yet cleared', () => {
    const state = game({ at: 'nave', from: 'narthex', progress: done({ cleared: ['narthex'] }) });
    expect(path(state, 'choir-stair')).toBeUndefined();
    expect(path(state, 'door-lantern')).toEqual(['narthex', 'door-lantern']);
    expect(path(state, 'nave')).toEqual([]);
  });
});

describe('words', () => {
  it('counts the score in nine digits', () => {
    expect(counter(12345)).toBe('000 012 345');
    expect(counter(999_999_999)).toBe('999 999 999');
  });

  it('says what a point does, whatever the motes carried', () => {
    const character = newCharacter('lampwright');
    expect(nextPoint(character, 'vigor')).toContainEqual({ label: 'Health', from: '100', to: '106' });
    expect(nextPoint({ ...character, stats: { ...character.stats, insight: 19 } }, 'insight')).toContainEqual({ label: 'Bounces shown', from: '1', to: '2' });
    expect(nextPoint(character, 'attunement')).toEqual([{ label: 'Charge per orb', from: '1', to: '1.04' }]);
    expect(nextPoint({ ...character, stats: { ...character.stats, attunement: 15 } }, 'attunement')).toContainEqual({ label: 'Rite slots', from: '1', to: '2' });
  });

  it('says apart from that what a level does by itself, once it does anything', () => {
    const character = newCharacter('lampwright');
    expect(nextLevel(character)).toEqual([]);
    const later = { ...character, level: 30 };
    expect(nextLevel(later).map((c) => c.label)).toEqual(expect.arrayContaining(['Health', 'Freeing harm']));
    expect(nextPoint(later, 'attunement').map((c) => c.label)).toEqual(['Charge per orb']);
    // All of it, for a stat that adds to the same number.
    expect(nextPoint(later, 'might')).toEqual([{ label: 'Freeing harm', from: '17', to: '19' }]);
  });

  it('counts relics cut loose, without the remnant', () => {
    const chamber = chamberFor(AREAS.chapel, 'almonry', 1, { remnant: 50 });
    const state = battle.start(chamber, DEFAULT_LOADOUT, { health: 1, phials: 0, curse: 0 }, 1);
    expect(relicsTaken(chamber, state)).toEqual({});
    state.rows = state.rows.map((row) => row.map((cell) => (cell?.kind === 'relic' ? null : cell)));
    expect(relicsTaken(chamber, state)).toEqual({ chest: 1, motes: 2 });
  });
});

describe('options', () => {
  const storageOf = (text: string | null) => {
    let kept = text;
    return { getItem: () => kept, setItem: (_: string, value: string) => void (kept = value) };
  };

  it('come back as saved', () => {
    const storage = storageOf(null);
    expect(loadOptions(storage)).toEqual(DEFAULT_OPTIONS);
    const changed = { ...DEFAULT_OPTIONS, levels: { master: 0.1, sfx: 0, music: 1 }, leftHanded: true };
    saveOptions(changed, storage);
    expect(JSON.parse(storage.getItem()!)).toHaveProperty('levels');
    expect(loadOptions(storage)).toEqual(changed);
    expect(OPTIONS_KEY.startsWith('ashen-vigil:')).toBe(true);
  });

  it.each(['not json', 'null', '{"levels":{"master":"loud","sfx":7,"music":null}}'])('fall back to the defaults for %s', (text) => {
    expect(loadOptions(storageOf(text))).toEqual(DEFAULT_OPTIONS);
  });
});
