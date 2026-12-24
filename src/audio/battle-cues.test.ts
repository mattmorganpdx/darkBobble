import { describe, expect, it } from 'vitest';
import type { ActionKind, BattleEvent, CellRef, RelicKind } from '../sim/types';
import { battleCue, bounceTimes, grains } from './battle-cues';
import { HIGHEST_GLASS, inMode } from './pitch';
import { ARPEGGIO_MAX, GRAINS_MAX, SCATTER_MAX } from './tuning';
import { type Note, UI_CUES } from './types';
import { uiCue } from './ui-cues';

const at: CellRef = { row: 3, col: 2 };
const orb = { kind: 'orb', humour: 'tide' } as const;
const straight = { points: [{ x: 4, y: 11 }, { x: 4, y: 3 }], lands: at };
const act = (kind: ActionKind): BattleEvent => ({ kind: 'act', enemy: 0, action: { kind, amount: 1, windup: 2 }, cells: [] });
const pop = (n: number, humour: 'tide' | 'bone' | null = 'tide'): BattleEvent => ({ kind: 'pop', cells: Array.from({ length: n }, (_, i) => ({ row: i, col: i % 7 })), humour });
const fall = (n: number): BattleEvent => ({ kind: 'fall', cells: Array.from({ length: n }, (_, i) => ({ at: { row: i, col: i % 7 }, cell: orb })) });
const collect = (relic: RelicKind): BattleEvent => ({ kind: 'collect', relic, value: 50, from: at });

const ACTIONS: ActionKind[] = ['strike', 'press', 'petrify', 'shroud', 'taint', 'grow', 'mend', 'summon', 'snatch', 'recolour'];
const RELICS: RelicKind[] = ['motes', 'chest', 'key', 'lever', 'remnant'];

/** One of every kind that is heard. The type makes this fail to compile when a kind is added and not decided on. */
const HEARD: Record<Exclude<BattleEvent['kind'], 'queue' | 'charge' | 'rite' | 'perk' | 'boon' | 'item' | 'loot'>, BattleEvent[]> = {
  shot: [{ kind: 'shot', shot: orb, trace: straight }, { kind: 'shot', shot: { kind: 'stone' }, trace: straight }],
  attach: [{ kind: 'attach', at, cell: orb }, { kind: 'attach', at, cell: { kind: 'stone' } }, { kind: 'attach', at, cell: { kind: 'wild' } }],
  reveal: [{ kind: 'reveal', at, cell: orb }],
  pop: [pop(3), pop(20), pop(4, null), pop(40, 'bone')],
  fall: [fall(1), fall(60)],
  collect: RELICS.map(collect),
  hurt: [false, true].flatMap((crit) => [false, true].map((weak): BattleEvent => ({ kind: 'hurt', enemy: 0, amount: 5, source: 'free', crit, weak, health: 0 }))),
  stagger: [{ kind: 'stagger', enemy: 0 }],
  phase: [{ kind: 'phase', enemy: 0, phase: 1 }],
  slain: [{ kind: 'slain', enemy: 0, cells: [at], motes: 10 }],
  intent: [{ kind: 'intent', enemy: 0, intent: { kind: 'strike', amount: 1, windup: 2 }, countdown: 1 }],
  act: ACTIONS.map(act),
  wound: [{ kind: 'wound', amount: 0, health: 0, from: null }, { kind: 'wound', amount: 900, health: 1, from: 0 }],
  curse: [{ kind: 'curse', amount: 5, curse: 40, hollowed: false }, { kind: 'curse', amount: 5, curse: 100, hollowed: true }],
  heal: [{ kind: 'heal', amount: 30, health: 80, phials: 2, source: 'phial' }],
  motes: [{ kind: 'motes', amount: 5, total: 5 }, { kind: 'motes', amount: 999_999_999, total: 999_999_999 }],
  miss: [{ kind: 'miss', misses: 1, limit: 5 }, { kind: 'miss', misses: 5, limit: 5 }],
  scroll: [{ kind: 'scroll', by: 1, scroll: 3, reason: 'press' }, { kind: 'scroll', by: -1, scroll: 3, reason: 'pushback' }],
  end: [{ kind: 'end', phase: 'won', cause: 'goal' }, { kind: 'end', phase: 'lost', cause: 'vigil' }],
};

function expectPlayable(notes: Note[]): void {
  expect(notes.length).toBeGreaterThan(0);
  for (const note of notes) {
    for (const value of Object.values(note)) if (typeof value === 'number') expect(value).toSatisfy(Number.isFinite);
    expect(note.at).toBeGreaterThanOrEqual(0);
    expect(note.length).toBeGreaterThan(0);
    expect(note.gain).toBeGreaterThan(0);
    expect(note.gain).toBeLessThanOrEqual(0.6);
    expect(note.midi).toBeGreaterThanOrEqual(28);
    expect(note.midi).toBeLessThanOrEqual(110);
    expect(Math.abs(note.pan ?? 0)).toBeLessThanOrEqual(0.5);
  }
}

describe('battleCue', () => {
  it.each(Object.entries(HEARD))('plays %s', (_, events) => {
    for (const event of events) {
      const cue = battleCue(event);
      expect(cue).not.toBeNull();
      expectPlayable(cue!.notes);
    }
  });

  it('is silent on purpose when nothing happened to the player', () => {
    const silent: BattleEvent[] = [
      { kind: 'queue', loaded: orb, queue: [orb] },
      { kind: 'intent', enemy: 0, intent: { kind: 'strike', amount: 1, windup: 2 }, countdown: 2 },
      { kind: 'scroll', by: -1, scroll: 3, reason: 'settle' },
      { kind: 'scroll', by: 0, scroll: 3, reason: 'press' },
      { kind: 'miss', misses: 0, limit: 5 },
      { kind: 'motes', amount: 0, total: 9 },
      { kind: 'fall', cells: [] },
      pop(0),
    ];
    for (const event of silent) expect(battleCue(event), event.kind).toBeNull();
  });

  it('rises through a pop, one note an orb, and stops growing', () => {
    for (const n of [3, 5, ARPEGGIO_MAX, 20, 64]) {
      const run = battleCue(pop(n))!.notes.filter((note) => note.voice === 'glass');
      expect(run).toHaveLength(Math.min(n, ARPEGGIO_MAX));
      for (let i = 1; i < run.length; i++) {
        expect(run[i].midi).toBeGreaterThan(run[i - 1].midi);
        expect(run[i].at).toBeGreaterThan(run[i - 1].at);
      }
      for (const note of run) {
        expect(inMode(note.midi)).toBe(true);
        expect(note.midi).toBeLessThanOrEqual(HIGHEST_GLASS);
      }
    }
  });

  it('starts each humour on its own pitch', () => {
    const humours = ['ember', 'tide', 'moss', 'gilt', 'dusk', 'bone'] as const;
    const firsts = humours.map((humour) => battleCue({ kind: 'pop', cells: [at, at, at], humour })!.notes[0].midi);
    expect(new Set(firsts).size).toBe(humours.length);
  });

  it('ends a fall in a boom that is heavier for more orbs', () => {
    const booms = [1, 4, 12, 24].map((n) => {
      const { notes } = battleCue(fall(n))!;
      expect(notes.length).toBeLessThanOrEqual(SCATTER_MAX + 1);
      const boom = notes[notes.length - 1];
      expect(boom.voice).toBe('thud');
      expect(boom.at).toBe(Math.max(...notes.map((note) => note.at)));
      return boom.gain;
    });
    expect(booms).toEqual([...booms].sort((a, b) => a - b));
    expect(new Set(booms).size).toBe(booms.length);
  });

  it('ticks at each wall, on its side, when the shot gets there', () => {
    const points = [{ x: 4, y: 11 }, { x: 7.5, y: 8 }, { x: 0.5, y: 2 }, { x: 2, y: 1 }];
    const [first, second] = bounceTimes(points, 10);
    expect(first.at).toBeCloseTo(Math.hypot(3.5, 3) / 10);
    expect(second.at).toBeCloseTo((Math.hypot(3.5, 3) + Math.hypot(7, 6)) / 10);
    const ticks = battleCue({ kind: 'shot', shot: orb, trace: { points, lands: at } }, { shotSpeed: 10 })!.notes.filter((note) => note.voice === 'tick');
    expect(ticks.map((tick) => tick.at)).toEqual([first.at, second.at]);
    expect(ticks[0].pan).toBeGreaterThan(0);
    expect(ticks[1].pan).toBeLessThan(0);
    expect(battleCue({ kind: 'shot', shot: orb, trace: straight })!.notes.some((note) => note.voice === 'tick')).toBe(false);
  });

  it('keeps the grains of any number of motes few', () => {
    for (const amount of [0, 1, 10, 1e4, 1e9]) expect(grains(amount).length).toBeLessThanOrEqual(GRAINS_MAX);
    expect(grains(1000).length).toBeGreaterThan(grains(5).length);
  });

  it('keeps the long ending for a boss, and hushes everything when the light fails', () => {
    const won: BattleEvent = { kind: 'end', phase: 'won', cause: 'goal' };
    const last = (notes: Note[]) => Math.max(...notes.map((note) => note.at + note.length));
    expect(last(battleCue(won, { boss: true })!.notes)).toBeGreaterThan(2 * last(battleCue(won)!.notes));
    expect(battleCue({ kind: 'end', phase: 'lost', cause: 'health' })!.duck!.depth).toBeLessThan(0.2);
  });
});

describe('uiCue', () => {
  it.each(UI_CUES)('plays %s', (name) => expectPlayable(uiCue(name).notes));
});
