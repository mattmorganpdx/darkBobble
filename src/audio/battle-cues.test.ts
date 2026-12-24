import { describe, expect, it } from 'vitest';
import { RITE_RULES } from '../sim/rites';
import { ITEM_KINDS, SHOT_KINDS, type ActionKind, type BattleEvent, type CellRef, type LootRoll, type RelicKind, type RiteEffect } from '../sim/types';
import { battleCue, bounceTimes, grains } from './battle-cues';
import { BattleEar } from './battle-ear';
import { HIGHEST_GLASS, inMode } from './pitch';
import { FOE_CUES } from './tracks';
import { ARPEGGIO_MAX, GRAINS_MAX, SCATTER_MAX } from './tuning';
import { type FoeCues, type Note, UI_CUES } from './types';
import { uiCue } from './ui-cues';

const at: CellRef = { row: 3, col: 2 };
const orb = { kind: 'orb', humour: 'tide' } as const;
const straight = { points: [{ x: 4, y: 11 }, { x: 4, y: 3 }], lands: at };
const act = (kind: ActionKind): BattleEvent => ({ kind: 'act', enemy: 0, action: { kind, amount: 1, windup: 2 }, cells: [] });
const pop = (n: number, humour: 'tide' | 'bone' | null = 'tide'): BattleEvent => ({ kind: 'pop', cells: Array.from({ length: n }, (_, i) => ({ row: i, col: i % 7 })), humour });
const fall = (n: number): BattleEvent => ({ kind: 'fall', cells: Array.from({ length: n }, (_, i) => ({ at: { row: i, col: i % 7 }, cell: orb })) });
const collect = (relic: RelicKind): BattleEvent => ({ kind: 'collect', relic, value: 50, from: at });

const rite = (effect: RiteEffect['kind']): BattleEvent => ({ kind: 'rite', slot: 0, id: effect, effect, cells: [], enemies: [] });
const boon = (name: Extract<BattleEvent, { kind: 'boon' }>['boon'], left: number): BattleEvent => ({ kind: 'boon', boon: name, left });
const loot = (source: LootRoll['source']): BattleEvent => ({ kind: 'loot', loot: { source, roll: 1 }, at });
const charge = (amount: number, now: number): BattleEvent => ({ kind: 'charge', amount, charge: now, max: 60 });

const RITES = Object.keys(RITE_RULES) as Array<RiteEffect['kind']>;
const ACTIONS: ActionKind[] = ['strike', 'press', 'petrify', 'shroud', 'taint', 'grow', 'mend', 'summon', 'snatch', 'recolour'];
const RELICS: RelicKind[] = ['motes', 'chest', 'key', 'lever', 'remnant'];

/** One of every kind that is heard by itself. The type makes this fail to compile when a kind is added and not decided on. */
const HEARD: Record<Exclude<BattleEvent['kind'], 'queue' | 'charge'>, BattleEvent[]> = {
  shot: [{ kind: 'shot', shot: orb, trace: straight }, { kind: 'shot', shot: { kind: 'stone' }, trace: straight }],
  attach: [{ kind: 'attach', at, cell: orb }, { kind: 'attach', at, cell: { kind: 'stone' } }, { kind: 'attach', at, cell: { kind: 'wild' } }],
  reveal: [{ kind: 'reveal', at, cell: orb }],
  pop: [pop(3), pop(20), pop(4, null), pop(40, 'bone')],
  fall: [fall(1), fall(60)],
  collect: RELICS.map(collect),
  hurt: (['free', 'strike', 'drop', 'burst', 'rite', 'perk'] as const).flatMap((source) =>
    [false, true].flatMap((crit) => [false, true].map((weak): BattleEvent => ({ kind: 'hurt', enemy: 0, amount: 5, source, crit, weak, health: 0 }))),
  ),
  stagger: [{ kind: 'stagger', enemy: 0 }],
  phase: [{ kind: 'phase', enemy: 0, phase: 1 }],
  shield: [{ kind: 'shield', enemy: 0, up: true }, { kind: 'shield', enemy: 0, up: false }],
  blocked: [{ kind: 'blocked', enemy: 0, by: 'shield' }, { kind: 'blocked', enemy: 0, by: 'hiding' }],
  move: [{ kind: 'move', enemy: 0, from: at, to: { row: 3, col: 6 }, cell: orb }],
  blast: [{ kind: 'blast', enemy: 0, cells: [at] }],
  trait: [{ kind: 'trait', enemy: 0, trait: 'shed', cells: [] }],
  slain: [{ kind: 'slain', enemy: 0, cells: [at], motes: 10 }],
  intent: [{ kind: 'intent', enemy: 0, intent: { kind: 'strike', amount: 1, windup: 2 }, countdown: 1 }],
  act: ACTIONS.map(act),
  wound: [{ kind: 'wound', amount: 0, health: 0, from: null }, { kind: 'wound', amount: 900, health: 1, from: 0 }],
  curse: [{ kind: 'curse', amount: 5, curse: 40, hollowed: false }, { kind: 'curse', amount: 5, curse: 100, hollowed: true }, { kind: 'curse', amount: -30, curse: 10, hollowed: false }],
  heal: [{ kind: 'heal', amount: 30, health: 80, phials: 2, source: 'phial' }, { kind: 'heal', amount: 15, health: 80, phials: 2, source: 'perk' }],
  motes: [{ kind: 'motes', amount: 5, total: 5 }, { kind: 'motes', amount: 999_999_999, total: 999_999_999 }],
  miss: [{ kind: 'miss', misses: 1, limit: 5 }, { kind: 'miss', misses: 5, limit: 5 }],
  scroll: [{ kind: 'scroll', by: 1, scroll: 3, reason: 'press' }, { kind: 'scroll', by: -1, scroll: 3, reason: 'pushback' }],
  end: [{ kind: 'end', phase: 'won', cause: 'goal' }, { kind: 'end', phase: 'lost', cause: 'vigil' }, { kind: 'end', phase: 'retreated', cause: 'retreat' }],
  rite: RITES.map(rite),
  perk: [{ kind: 'perk', index: 0, from: 'tithe-bell' }],
  boon: [boon('ward', 1), boon('ward', 0), boon('mend', 2), boon('mend', 0), boon('still', 0), boon('pitch', 0)],
  item: ITEM_KINDS.map((item) => ({ kind: 'item', item, left: 0 })),
  loot: [loot('chest'), loot('key')],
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
      { kind: 'curse', amount: 0, curse: 20, hollowed: false },
      // The boon of the same turn is what is heard.
      { kind: 'heal', amount: 5, health: 50, phials: 1, source: 'rite' },
      // Used, and about to be heard going up.
      boon('pitch', 1),
      boon('still', 1),
      // It may well be nothing.
      loot('slain'),
      charge(10, 20),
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

  it('puts the boom where the orbs come down, and every other note of the fall before it', () => {
    for (const lands of [0.25, 0.5, 0.8]) for (const n of [1, 3, 40]) {
      const { notes } = battleCue(fall(n), { lands })!;
      expect(notes.at(-1)!.at).toBe(lands);
      for (const note of notes.slice(0, -1)) expect(note.at).toBeLessThan(lands);
    }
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

describe('gear', () => {
  const heard = (events: BattleEvent[], sling: (typeof SHOT_KINDS)[number] = 'plain', costs: number[] = []) => {
    const ear = new BattleEar();
    ear.sling = sling;
    ear.riteCosts = costs;
    return events.map((event) => ear.hear(event, { shotSpeed: 30, boss: false }));
  };
  const shot = HEARD.shot[0];
  const voices = (notes: Note[]) => notes.map((note) => note.voice);

  it('gives each rite its own cue, sung or rung, in the mode', () => {
    const cues = RITES.map((effect) => battleCue(rite(effect))!);
    expect(new Set(cues.map((cue) => JSON.stringify(cue.notes))).size).toBe(RITES.length);
    for (const { key, notes } of cues) {
      expect(voices(notes).some((voice) => voice === 'choir' || voice === 'bell' || voice === 'glass'), key).toBe(true);
      for (const note of notes) {
        if (['whoosh', 'flame', 'thud', 'tick'].includes(note.voice)) continue;
        expect(inMode(note.midi) && inMode(note.to ?? note.midi), `${key} ${note.voice} ${note.midi}`).toBe(true);
      }
    }
  });

  it('gives each sling its own release, and a lob the longest', () => {
    const releases = SHOT_KINDS.map((kind) => heard([shot], kind)[0]!.notes);
    releases.forEach(expectPlayable);
    expect(new Set(releases.map((notes) => JSON.stringify(notes))).size).toBe(SHOT_KINDS.length);
    const ends = Object.fromEntries(SHOT_KINDS.map((kind, i) => [kind, Math.max(...releases[i].filter((note) => note.voice === 'whoosh').map((note) => note.at + note.length))]));
    expect(ends.lob).toBeGreaterThan(ends.plain);
    expect(ends.needle).toBeLessThan(ends.plain);
  });

  it('hears both shots of a twin, the second a moment behind', () => {
    const [first, second] = heard([shot, shot], 'twin');
    expect(second!.key).not.toBe(first!.key);
    expect(second!.notes[0].at).toBeGreaterThan(first!.notes[0].at);
  });

  it('breaks glass for the orb a shatter goes through, and only that one', () => {
    const attach = HEARD.attach[0];
    const [, broken, , matched] = heard([shot, pop(1), attach, pop(3)], 'shatter');
    expect(broken!.key).toBe('shatter');
    expect(voices(broken!.notes)).toContain('bell');
    expect(matched!.key).toBe('pop-tide');
    const [, chain, , fog] = heard([shot, HEARD.reveal[0], attach, HEARD.reveal[0]], 'shatter');
    expect([chain!.key, fog!.key]).toEqual(['chain', 'reveal']);
  });

  it('ticks as charge first reaches the cost of a rite, higher for each one in reach', () => {
    const costs = [16, 24, 48];
    const cues = heard([charge(10, 10), charge(5.99, 15.99), charge(0.01, 16), charge(4, 20), charge(10, 30), charge(-24, 6), charge(54, 60), charge(-16, 44)], 'plain', costs);
    expect(cues.map((cue) => cue !== null)).toEqual([false, false, true, false, true, false, true, false]);
    const pitches = cues.flatMap((cue) => (cue ? [cue.notes[0].midi] : []));
    expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
    for (const cue of cues) if (cue) expectPlayable(cue.notes);
  });

  it('lets a rite speak for the boon it gives, and then hears the boon used', () => {
    const cost = charge(-20, 0);
    expect(heard([rite('mend'), cost, boon('mend', 3), boon('mend', 2), boon('mend', 0)]).map((cue) => cue?.key)).toEqual(['rite-mend', undefined, undefined, 'boon-mend', 'boon-mend']);
    expect(heard([rite('still'), cost, boon('still', 1), boon('still', 0)]).map((cue) => cue?.key)).toEqual(['rite-still', undefined, undefined, 'boon-still']);
    expect(heard([rite('ward'), cost, boon('ward', 1), boon('ward', 0), boon('ward', 1)]).map((cue) => cue?.key)).toEqual(['rite-ward', undefined, undefined, 'boon-ward', 'boon-ward']);
  });
});

/** Every list of notes an enemy has of its own. */
const listsOf = ({ acts = {}, ...rest }: FoeCues): Note[][] => [...Object.values(acts), ...Object.values(rest)];

describe('the sounds of one enemy', () => {
  const own: FoeCues = { acts: { strike: [{ voice: 'anvil', at: 0, length: 1, gain: 0.2, midi: 62 }] }, slain: [{ voice: 'bell', at: 0, length: 1, gain: 0.2, midi: 50 }] };

  it('take the place of the usual ones, for it alone and for what it calls', () => {
    FOE_CUES['test-foe'] = own;
    const ear = new BattleEar();
    ear.foes = new Map(['guttering', 'test-foe'].entries());
    const notesOf = (event: BattleEvent) => ear.hear(event, { shotSpeed: 30, boss: false })!.notes;
    const strike = act('strike');
    expect(notesOf({ ...strike, enemy: 1 } as BattleEvent)).toEqual(own.acts!.strike);
    expect(notesOf(strike)).toEqual(battleCue(strike)!.notes);
    expect(notesOf({ ...act('press'), enemy: 1 } as BattleEvent)).toEqual(battleCue(act('press'))!.notes);
    notesOf({ kind: 'act', enemy: 0, action: { kind: 'summon', amount: 1, windup: 1, summons: 'test-foe' }, cells: [{ at, cell: { kind: 'enemy', id: 7 } }] });
    expect(notesOf({ kind: 'slain', enemy: 7, cells: [at], motes: 1 })).toEqual(own.slain);
    delete FOE_CUES['test-foe'];
  });

  it('can be played, and are in the mode, in every area', () => {
    for (const [def, cues] of Object.entries(FOE_CUES)) {
      for (const notes of listsOf(cues)) {
        expectPlayable(notes);
        for (const note of notes) if (!['whoosh', 'flame', 'thud', 'tick', 'grind', 'bubble', 'creak'].includes(note.voice)) expect(inMode(note.midi), `${def} ${note.voice} ${note.midi}`).toBe(true);
      }
    }
  });
});

describe('uiCue', () => {
  it.each(UI_CUES)('plays %s', (name) => expectPlayable(uiCue(name).notes));

  it('makes more of a reinforcement at +5, and most at +10', () => {
    const [plain, five, nine, ten] = [1, 5, 9, 10].map((plus) => uiCue('reinforce', plus));
    for (const { notes } of [plain, five, nine, ten]) expectPlayable(notes);
    expect(five.notes.length).toBeGreaterThan(nine.notes.length);
    expect(ten.notes.length).toBeGreaterThan(five.notes.length);
    expect(nine.notes[nine.notes.length - 1].midi).toBeGreaterThan(plain.notes[plain.notes.length - 1].midi);
    expect([undefined, NaN, 0].map((plus) => uiCue('reinforce', plus))).toEqual([plain, plain, plain]);
    expect(uiCue('reinforce', 99)).toEqual(ten);
  });
});
