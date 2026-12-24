import { describe, expect, it } from 'vitest';
import { RepeatGate, VoiceBudget } from './budget';
import { heartbeat } from './heartbeat';
import { DEFAULT_LEVELS, createAudio } from './index';
import { clampLevels, gainOf } from './levels';
import { MODE, glassPitch, inMode, voicing } from './pitch';

describe('pitches', () => {
  it('are in the mode, and rise', () => {
    for (let n = 0; n < 20; n++) {
      expect(inMode(glassPitch(n))).toBe(true);
      expect(glassPitch(n + 1)).toBeGreaterThan(glassPitch(n));
    }
    expect(glassPitch(0)).toBe(69);
    expect(MODE.map((pc) => inMode(pc - 24))).not.toContain(false);
  });

  it('voice a chord from the lowest note up', () => {
    expect(voicing([2, 5, 9], 53)).toEqual([53, 57, 62]);
    expect(voicing([2, 5, 9], 50)).toEqual([50, 53, 57]);
  });
});

describe('levels', () => {
  it('are clamped, and nonsense changes nothing', () => {
    expect(clampLevels({ master: 4, sfx: -1, music: 0.5 }, DEFAULT_LEVELS)).toEqual({ master: 1, sfx: 0, music: 0.5 });
    expect(clampLevels({ master: NaN, sfx: Infinity, music: undefined as never }, DEFAULT_LEVELS)).toEqual(DEFAULT_LEVELS);
    expect([gainOf(0), gainOf(1)]).toEqual([0, 1]);
  });
});

describe('VoiceBudget', () => {
  it('never holds more than its cap', () => {
    const budget = new VoiceBudget(4);
    for (let i = 0; i < 50; i++) {
      budget.admit(i * 0.01, i * 0.01, i * 0.01 + 1, i % 4);
      expect(budget.size).toBeLessThanOrEqual(4);
    }
  });

  it('takes the least important, and of those the one nearest its end', () => {
    const budget = new VoiceBudget(3);
    budget.admit(0, 0, 5, 2);
    const late = budget.admit(0, 0, 4, 1)!;
    const soon = budget.admit(0, 0, 3, 1)!;
    expect(budget.admit(1, 1, 2, 3)!.steal).toBe(soon.id);
    expect(budget.admit(1, 1, 2, 3)!.steal).toBe(late.id);
    expect(budget.admit(1, 1, 2, 0)).toBeNull();
  });

  it('lets a note be heard before its equal takes its place, and frees places as notes end', () => {
    const budget = new VoiceBudget(1);
    budget.admit(0, 0.5, 1, 1);
    expect(budget.admit(0.1, 0.1, 1, 1)).toBeNull();
    expect(budget.admit(0.6, 0.6, 2, 1)!.steal).not.toBeNull();
    expect(budget.admit(2.1, 2.1, 3, 0)).toMatchObject({ steal: null });
  });
});

it('RepeatGate drops only the same sound at the same moment', () => {
  const gate = new RepeatGate(0.03);
  expect([gate.pass('a', 0), gate.pass('a', 0.01), gate.pass('b', 0.01), gate.pass('a', 0.04)]).toEqual([true, false, true, true]);
  expect([gate.pass('perk', 1, 0.4), gate.pass('perk', 1.3, 0.4), gate.pass('perk', 1.5, 0.4)]).toEqual([true, false, true]);
});

it('the heartbeat starts near the line and quickens', () => {
  for (const calm of [0, 0.5, NaN, -1]) expect(heartbeat(calm)).toBeNull();
  const beats = [0.65, 0.75, 0.9, 1].map((d) => heartbeat(d)!.interval);
  expect(beats).toEqual([...beats].sort((a, b) => b - a));
  expect(heartbeat(5)).toEqual(heartbeat(1));
  for (const d of [0.65, 1]) for (const note of heartbeat(d)!.cue.notes) expect(note.at + note.length).toBeLessThan(heartbeat(d)!.interval);
});

it('is safe to call where there is no Web Audio, before and after unlock', () => {
  const audio = createAudio();
  for (let i = 0; i < 2; i++) {
    audio.battle({ kind: 'stagger', enemy: 0 });
    audio.ui('tap');
    audio.ui('reinforce', 5);
    audio.setSling('lob');
    audio.setRites([16, 24]);
    audio.aim(0.4);
    audio.aim(null);
    audio.danger(1);
    audio.music('chapel');
    audio.music('chapel', 'boss');
    audio.setFoes(['guttering']);
    audio.music(null);
    audio.setLevels({ master: 1, sfx: 1, music: 1 });
    audio.suspend();
    audio.resume();
    audio.unlock();
  }
});
