// What each battle event sounds like, as data. No Web Audio here.

import { COLS, type ActionKind, type BattleEvent, type Cell, type Point, type RelicKind, type RiteEffect, type ShotKind } from '../sim/types';
import { BOONS, ITEMS, RELEASES, RITES } from './gear-cues';
import { HUMOUR_STEP, glassPitch, humourPitch, panOf, panOfX } from './pitch';
import { ARPEGGIO_MAX, ARPEGGIO_STEP, FALL_LANDS, GRAINS_MAX, PERK_GAP, SCATTER_MAX, SHOT_SPEED, TWIN_GAP } from './tuning';
import type { Cue, FoeCues, Note } from './types';

export interface CueContext {
  /** Orb diameters a second. */
  shotSpeed: number;
  /** Ending this chamber is the end of a boss. */
  boss: boolean;
  sling: ShotKind;
  /** What each equipped rite costs. */
  riteCosts: readonly number[];
  /** The event just before this one. */
  after: BattleEvent['kind'] | null;
  /** The rite just used, until the boon it gives has gone by. */
  cast: RiteEffect['kind'] | null;
  /** Seconds until what falls has come down. */
  lands?: number;
  /** The sounds of the enemy it happens to, where it has its own. */
  foe?: FoeCues;
}
const DEFAULT_CONTEXT: CueContext = { shotSpeed: SHOT_SPEED, boss: false, sling: 'plain', riteCosts: [], after: null, cast: null };

/** Charge is kept to the hundredth, and taking one such number from another is not exact. */
const CHARGE_SLACK = 0.001;

const cue = (key: string, priority: Cue['priority'], notes: Note[], duck?: Cue['duck']): Cue => ({ key, priority, notes, duck });

/** Share of the health there was before the blow: how hard it felt, whatever the numbers have grown to. */
const severity = (amount: number, left: number): number => (amount <= 0 ? 0 : Math.min(1, amount / (amount + Math.max(0, left))));

/** Seconds from release to each bounce, and where. `points` also holds the start and the end, which are neither. */
export function bounceTimes(points: readonly Point[], speed: number): Array<{ at: number; x: number }> {
  const out: Array<{ at: number; x: number }> = [];
  let travelled = 0;
  for (let i = 1; i < points.length - 1; i++) {
    travelled += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    out.push({ at: travelled / speed, x: points[i].x });
  }
  return out;
}

/** Tiny bright grains, more of them for more motes. */
export function grains(amount: number, start = 0): Note[] {
  const count = Math.max(1, Math.min(GRAINS_MAX, Math.round(2 + 1.6 * Math.log10(Math.max(1, amount)))));
  return Array.from({ length: count }, (_, i) => ({
    voice: 'mote',
    at: start + i * 0.045 + (i % 3) * 0.012,
    length: 0.16 + 0.03 * (i % 4),
    gain: 0.06,
    midi: glassPitch(8 + ((i * 3) % 6)),
    pan: ((i * 5) % 7) / 10 - 0.3,
    wet: 0.4,
  }));
}

/** High glass carries further than low, so it is struck more softly. */
const glassGain = (midi: number): number => 0.2 * 2 ** ((74 - midi) / 24);

function shot({ shot: held, trace }: Extract<BattleEvent, { kind: 'shot' }>, { shotSpeed, sling, after }: CueContext): Cue {
  const { points } = trace;
  const flight = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0) / shotSpeed;
  // The other half of a twin, a moment behind, so that two are heard.
  const second = after === 'shot';
  const release = RELEASES[sling](flight, held.kind === 'stone' ? 72 : 84);
  return cue(second ? 'shot-second' : 'shot', 2, [
    ...(second ? release.map((note) => ({ ...note, at: note.at + TWIN_GAP })) : release),
    ...bounceTimes(points, shotSpeed)
      .slice(0, 8)
      .map(({ at, x }): Note => ({ voice: 'tick', at, length: 0.07, gain: 0.17, midi: 86, pan: panOfX(x < COLS / 2 ? 0 : COLS), wet: 0.25 })),
  ]);
}

/** The Bell-hammer goes through an orb: a struck bell, and its glass coming down. */
function shatter(event: Extract<BattleEvent, { kind: 'pop' }>): Cue {
  const pan = panOf(event.cells[0]);
  return cue('shatter', 2, [
    { voice: 'bell', at: 0, length: 1.6, gain: 0.26, midi: humourPitch(event.humour) - 12, pan, wet: 0.4 },
    { voice: 'thud', at: 0, length: 0.2, gain: 0.22, midi: 55, to: 41, pan, wet: 0.15 },
    ...[9, 11, 8, 10, 7, 6].map((step, i): Note => ({
      voice: 'glass',
      at: 0.015 + i * 0.032 + (i % 2) * 0.012,
      length: 0.32,
      gain: glassGain(glassPitch(step)),
      midi: glassPitch(step),
      pan: Math.max(-0.5, Math.min(0.5, pan + (i % 2 ? 0.15 : -0.15))),
      wet: 0.3,
    })),
  ]);
}

function pop(event: Extract<BattleEvent, { kind: 'pop' }>): Cue {
  const n = event.cells.length;
  const count = Math.min(n, ARPEGGIO_MAX);
  const from = event.humour ? HUMOUR_STEP[event.humour] : HUMOUR_STEP.ember;
  const size = 1 + 0.35 * Math.min(1, (n - 3) / 9);
  const notes: Note[] = [];
  for (let i = 0; i < count; i++) {
    const midi = glassPitch(from + i);
    const last = i === count - 1;
    notes.push({
      voice: 'glass',
      at: i * ARPEGGIO_STEP,
      length: last ? 1.3 : 0.7,
      gain: size * glassGain(midi) * (last ? 1.1 : 0.75 + (0.25 * i) / count),
      midi,
      pan: panOf(event.cells[i]),
      wet: 0.35,
    });
  }
  // Past the end of the run, the first note rings again an octave down under it.
  if (n > ARPEGGIO_MAX) {
    notes.push({ voice: 'bell', at: count * ARPEGGIO_STEP, length: 1.8, gain: 0.11, midi: humourPitch(event.humour) - 12, wet: 0.5 });
  }
  return cue(`pop-${event.humour}`, 2, notes);
}

function fall(event: Extract<BattleEvent, { kind: 'fall' }>, lands = FALL_LANDS): Cue | null {
  const n = event.cells.length;
  if (n === 0) return null;
  const count = Math.min(n, SCATTER_MAX);
  const notes: Note[] = [];
  // The glass is still on its way down until the boom.
  const step = Math.min(0.07, (lands - 0.08) / count);
  for (let i = 0; i < count; i++) {
    const { at } = event.cells[Math.floor((i * n) / count)];
    // Down the scale, with every other one knocked out of line so that it scatters instead of running.
    const midi = glassPitch(Math.max(0, 9 - i + (i % 2 ? 2 : 0)));
    notes.push({ voice: 'glass', at: 0.04 + i * step + (i % 3) * step * 0.25, length: 0.4, gain: glassGain(midi) * 0.6, midi, pan: panOf(at), wet: 0.3 });
  }
  const weight = Math.min(1, Math.log2(1 + n) / Math.log2(25));
  notes.push({ voice: 'thud', at: lands, length: 0.45 + 0.7 * weight, gain: 0.14 + 0.42 * weight, midi: 48 - 5 * weight, to: 29, wet: 0.35 });
  return cue('fall', 2, notes);
}

function hurt(event: Extract<BattleEvent, { kind: 'hurt' }>, own?: Note[]): Cue {
  const hard = severity(event.amount, event.health);
  const notes: Note[] = own ? [...own] : [
    { voice: 'thud', at: 0, length: 0.2, gain: 0.2 + 0.14 * hard, midi: event.source === 'drop' ? 50 : 57, to: 40, wet: 0.12 },
    { voice: 'whoosh', at: 0, length: 0.09, gain: 0.12, midi: 84, to: 72, wet: 0.1 },
  ];
  if (event.weak) {
    notes.push(
      { voice: 'glass', at: 0.02, length: 0.6, gain: 0.13, midi: 69, wet: 0.35 },
      { voice: 'glass', at: 0.05, length: 0.8, gain: 0.13, midi: 76, wet: 0.35 },
    );
  }
  if (event.crit) {
    notes.push(
      { voice: 'tick', at: 0, length: 0.08, gain: 0.24, midi: 93, wet: 0.2 },
      { voice: 'bell', at: 0.015, length: 0.9, gain: 0.17, midi: 81, wet: 0.35 },
    );
  }
  const from = HURT_BY[event.source];
  if (from) notes.push(...from);
  return cue(`hurt${from ? `-${event.source}` : ''}${event.crit ? '-crit' : ''}${event.weak ? '-weak' : ''}`, from || event.crit || event.weak ? 2 : 1, notes);
}

/** What is heard of the harm that does not come from the shot or from what it freed. */
const HURT_BY: Partial<Record<Extract<BattleEvent, { kind: 'hurt' }>['source'], Note[]>> = {
  burst: [{ voice: 'flame', at: 0, length: 0.45, gain: 0.45, midi: 86, to: 70, wet: 0.2 }],
  rite: [
    { voice: 'bell', at: 0, length: 1, gain: 0.18, midi: 74, wet: 0.35 },
    { voice: 'whoosh', at: 0, length: 0.25, gain: 0.16, midi: 93, to: 76, wet: 0.25 },
  ],
  perk: [
    { voice: 'tick', at: 0.01, length: 0.08, gain: 0.16, midi: 86, wet: 0.2 },
    { voice: 'glass', at: 0.03, length: 0.5, gain: 0.1, midi: 79, wet: 0.35 },
  ],
};

/** The Gloam, one sound for each thing they do. They are told apart by texture first: this plays under everything else. */
const ACTS: Record<ActionKind, Note[]> = {
  strike: [
    { voice: 'whoosh', at: 0, length: 0.22, gain: 0.26, midi: 66, to: 86, wet: 0.15 },
    { voice: 'thud', at: 0.16, length: 0.25, gain: 0.24, midi: 53, to: 38, wet: 0.15 },
  ],
  // The stone itself is heard when the view moves.
  press: [{ voice: 'choir', at: 0, length: 0.9, gain: 0.13, midi: 45, to: 43, wet: 0.4 }],
  petrify: [
    { voice: 'grind', at: 0, length: 0.4, gain: 0.26, midi: 64, to: 55, wet: 0.2 },
    { voice: 'tick', at: 0.3, length: 0.06, gain: 0.2, midi: 62, wet: 0.2 },
    { voice: 'tick', at: 0.37, length: 0.06, gain: 0.16, midi: 57, wet: 0.2 },
  ],
  shroud: [{ voice: 'whoosh', at: 0, length: 0.9, gain: 0.2, midi: 76, to: 62, wet: 0.5 }],
  taint: [
    { voice: 'choir', at: 0, length: 0.8, gain: 0.075, midi: 64, to: 62, wet: 0.4 },
    { voice: 'choir', at: 0.04, length: 0.8, gain: 0.075, midi: 70, to: 69, wet: 0.4 },
  ],
  grow: [
    { voice: 'bubble', at: 0, length: 0.14, gain: 0.12, midi: 53, to: 62, wet: 0.2 },
    { voice: 'bubble', at: 0.11, length: 0.14, gain: 0.12, midi: 57, to: 67, wet: 0.2 },
    { voice: 'bubble', at: 0.21, length: 0.18, gain: 0.12, midi: 60, to: 72, wet: 0.2 },
  ],
  mend: [
    { voice: 'warm', at: 0, length: 0.7, gain: 0.13, midi: 58, wet: 0.35 },
    { voice: 'warm', at: 0.14, length: 0.9, gain: 0.13, midi: 65, wet: 0.35 },
  ],
  summon: [
    { voice: 'thud', at: 0, length: 0.4, gain: 0.24, midi: 43, to: 31, wet: 0.4 },
    { voice: 'choir', at: 0.05, length: 1.2, gain: 0.12, midi: 52, wet: 0.5 },
    { voice: 'choir', at: 0.05, length: 1.2, gain: 0.1, midi: 58, wet: 0.5 },
  ],
  snatch: [
    { voice: 'whoosh', at: 0, length: 0.2, gain: 0.24, midi: 62, to: 88, wet: 0.1 },
    { voice: 'tick', at: 0.19, length: 0.09, gain: 0.28, midi: 57, wet: 0.2 },
  ],
  recolour: [2, 5, 1, 4].map((step, i) => ({ voice: 'glass', at: i * 0.07, length: 0.35, gain: 0.11, midi: glassPitch(step), wet: 0.4 })),
};

const latch: Note[] = [
  { voice: 'tick', at: 0, length: 0.07, gain: 0.22, midi: 69, wet: 0.2 },
  { voice: 'tick', at: 0.09, length: 0.09, gain: 0.24, midi: 62, wet: 0.2 },
];
/** A small thing with a catch to it, and glass: a key, and a phial. */
const clasp: Note[] = [...latch, { voice: 'glass', at: 0.18, length: 0.9, gain: 0.12, midi: 86, wet: 0.4 }];
const COLLECTS: Record<RelicKind, (value: number) => Note[]> = {
  motes: (value) => [{ voice: 'glass', at: 0, length: 0.8, gain: 0.12, midi: 81, wet: 0.4 }, ...grains(value, 0.05)],
  remnant: (value) => [
    { voice: 'warm', at: 0, length: 1.6, gain: 0.14, midi: 62, wet: 0.4 },
    { voice: 'warm', at: 0.1, length: 1.7, gain: 0.12, midi: 69, wet: 0.4 },
    ...grains(value, 0.1),
  ],
  chest: () => [...latch, { voice: 'glass', at: 0.2, length: 0.9, gain: 0.13, midi: 74, wet: 0.4 }, { voice: 'glass', at: 0.28, length: 1, gain: 0.13, midi: 81, wet: 0.4 }],
  key: () => clasp,
  phial: () => clasp,
  lever: () => [...latch, { voice: 'grind', at: 0.15, length: 0.8, gain: 0.28, midi: 52, to: 57, wet: 0.35 }, { voice: 'thud', at: 0.85, length: 0.5, gain: 0.3, midi: 45, to: 33, wet: 0.4 }],
};

const isStone = (cell: Cell): boolean => cell.kind === 'stone' || cell.kind === 'relic';

function end(event: Extract<BattleEvent, { kind: 'end' }>, boss: boolean): Cue {
  if (event.phase === 'retreated') {
    // Drawn away, and the lantern's chord at the other end.
    return cue(
      'end',
      3,
      [
        { voice: 'whoosh', at: 0, length: 1, gain: 0.18, midi: 84, to: 60, wet: 0.5 },
        ...[53, 60, 65].map((midi, i): Note => ({ voice: 'warm', at: 0.35 + i * 0.12, length: 2, gain: 0.1, midi, wet: 0.45 })),
        { voice: 'bell', at: 0.6, length: 2.2, gain: 0.1, midi: 69, wet: 0.55 },
      ],
      { depth: 0.5, hold: 1, release: 1.5 },
    );
  }
  if (event.phase === 'lost') {
    // THE LIGHT FAILS
    return cue(
      'end',
      3,
      [
        { voice: 'bell', at: 0.05, length: 6, gain: 0.5, midi: 38, wet: 0.6 },
        { voice: 'bell', at: 0.05, length: 4.5, gain: 0.2, midi: 50, wet: 0.6 },
        { voice: 'thud', at: 0.05, length: 1.2, gain: 0.35, midi: 41, to: 28, wet: 0.4 },
        { voice: 'choir', at: 0.6, length: 4.5, gain: 0.1, midi: 53, to: 50, wet: 0.6 },
      ],
      { depth: 0.12, hold: 3, release: 3 },
    );
  }
  // VIGIL KEPT. An ordinary chamber gets a short one, so that it stays worth hearing.
  const length = boss ? 5.5 : 2.4;
  const chord = boss ? [50, 57, 62, 69, 74] : [57, 62, 69];
  return cue(
    'end',
    3,
    [
      ...chord.map((midi, i): Note => ({ voice: 'choir', at: i * (boss ? 0.28 : 0.1), length: length - i * 0.1, gain: boss ? 0.13 : 0.11, midi, pan: (i % 2 ? 1 : -1) * 0.15, wet: 0.55 })),
      { voice: 'bell', at: boss ? 0.9 : 0.3, length: boss ? 4 : 2, gain: boss ? 0.2 : 0.12, midi: 62, wet: 0.5 },
    ],
    boss ? { depth: 0.3, hold: 3.5, release: 2 } : undefined,
  );
}

/** What to play for an event. Null is silence on purpose. */
export function battleCue(event: BattleEvent, context: Partial<CueContext> = {}): Cue | null {
  const known: CueContext = { ...DEFAULT_CONTEXT, ...context };
  const own = known.foe;
  switch (event.kind) {
    case 'shot':
      return shot(event, known);
    case 'attach': {
      const pan = panOf(event.at);
      return cue(
        'attach',
        1,
        isStone(event.cell)
          ? [{ voice: 'thud', at: 0, length: 0.16, gain: 0.3, midi: 60, to: 48, pan, wet: 0.2 }]
          : [
              { voice: 'tick', at: 0, length: 0.09, gain: 0.2, midi: event.cell.kind === 'orb' ? humourPitch(event.cell.humour) : 74, pan, wet: 0.2 },
              { voice: 'thud', at: 0, length: 0.09, gain: 0.13, midi: 64, to: 55, pan, wet: 0.1 },
            ],
      );
    }
    case 'reveal':
      if (known.after === 'shot') {
        // A `shatter` met a chain, and only the chain broke.
        const pan = panOf(event.at);
        return cue('chain', 2, [
          { voice: 'bell', at: 0, length: 1.2, gain: 0.2, midi: 62, pan, wet: 0.4 },
          { voice: 'anvil', at: 0, length: 0.4, gain: 0.16, midi: 69, pan, wet: 0.25 },
        ]);
      }
      return cue('reveal', 0, [{ voice: 'whoosh', at: 0, length: 0.35, gain: 0.12, midi: 72, to: 90, pan: panOf(event.at), wet: 0.4 }]);
    case 'pop':
      if (event.cells.length === 0) return null;
      // Only a `shatter` frees anything before the shot has come to rest.
      return known.after === 'shot' ? shatter(event) : pop(event);
    case 'fall':
      return fall(event, known.lands);
    case 'collect':
      return cue(`collect-${event.relic}`, 2, COLLECTS[event.relic](event.value));
    case 'hurt':
      return hurt(event, own?.hurt);
    case 'stagger':
      return cue('stagger', 3, own?.stagger ?? [
        { voice: 'cracked', at: 0, length: 1.3, gain: 0.32, midi: 62, wet: 0.35 },
        { voice: 'thud', at: 0, length: 0.3, gain: 0.26, midi: 50, to: 36, wet: 0.2 },
      ]);
    case 'phase':
      return cue(
        'phase',
        3,
        own?.phase ?? [
          { voice: 'bell', at: 0, length: 3, gain: 0.3, midi: 45, wet: 0.5 },
          { voice: 'choir', at: 0.05, length: 2.2, gain: 0.14, midi: 52, wet: 0.5 },
          { voice: 'choir', at: 0.05, length: 2.2, gain: 0.12, midi: 58, wet: 0.5 },
        ],
        { depth: 0.5, hold: 0.8, release: 1.5 },
      );
    case 'slain':
      return cue('slain', 3, own?.slain ?? [
        { voice: 'choir', at: 0, length: 1.1, gain: 0.16, midi: 57, to: 50, wet: 0.5 },
        { voice: 'grind', at: 0, length: 0.45, gain: 0.2, midi: 72, to: 60, wet: 0.3 },
        { voice: 'bell', at: 0.08, length: 1.8, gain: 0.22, midi: 50, wet: 0.45 },
      ]);
    case 'intent':
      // Only the turn on which it can be parried is worth a sound.
      return event.countdown === 1 ? cue('intent', 0, [{ voice: 'bell', at: 0, length: 0.5, gain: 0.07, midi: 76, wet: 0.3 }, { voice: 'bell', at: 0.11, length: 0.6, gain: 0.07, midi: 70, wet: 0.3 }]) : null;
    case 'shield':
      // The glass of it, all at once; or closing again.
      return event.up
        ? cue('shield-up', 2, [69, 74, 81].map((midi, i): Note => ({ voice: 'glass', at: i * 0.07, length: 0.9, gain: 0.11, midi, wet: 0.45 })))
        : cue('shield-broken', 3, [
            { voice: 'cracked', at: 0, length: 0.9, gain: 0.24, midi: 74, wet: 0.35 },
            ...[11, 9, 10, 7, 8, 5].map((step, i): Note => ({ voice: 'glass', at: 0.02 + i * 0.035, length: 0.4, gain: glassGain(glassPitch(step)), midi: glassPitch(step), pan: (i % 2 ? 1 : -1) * 0.2, wet: 0.35 })),
          ]);
    case 'blocked':
      return cue(`blocked-${event.by}`, 2, event.by === 'shield'
        ? [{ voice: 'anvil', at: 0, length: 0.5, gain: 0.2, midi: 74, wet: 0.3 }, { voice: 'tick', at: 0, length: 0.06, gain: 0.2, midi: 81, wet: 0.2 }]
        : [{ voice: 'whoosh', at: 0, length: 0.3, gain: 0.24, midi: 69, to: 57, wet: 0.4 }]);
    case 'move':
      return cue('move', 1, [
        { voice: 'grind', at: 0, length: 0.2, gain: 0.22, midi: 67, to: 62, pan: panOf(event.to), wet: 0.25 },
        { voice: 'tick', at: 0.17, length: 0.07, gain: 0.17, midi: 69, pan: panOf(event.to), wet: 0.2 },
      ]);
    case 'blast':
      return cue('blast', 3, [
        { voice: 'flame', at: 0, length: 0.6, gain: 0.5, midi: 86, to: 65, wet: 0.25 },
        { voice: 'thud', at: 0, length: 0.6, gain: 0.42, midi: 50, to: 29, wet: 0.3 },
        { voice: 'anvil', at: 0.02, length: 0.6, gain: 0.12, midi: 62, wet: 0.4 },
      ]);
    case 'trait':
      return cue(`trait-${event.trait}`, 2, own?.trait ?? [
        { voice: 'choir', at: 0, length: 0.9, gain: 0.13, midi: 57, to: 58, wet: 0.45 },
        { voice: 'bell', at: 0.04, length: 0.9, gain: 0.11, midi: 70, wet: 0.4 },
      ]);
    case 'act':
      return cue(`act-${event.action.kind}`, 2, own?.acts?.[event.action.kind] ?? ACTS[event.action.kind]);
    case 'wound': {
      const hard = severity(event.amount, event.health);
      return cue('wound', 3, [
        { voice: 'thud', at: 0, length: 0.5, gain: 0.36 + 0.2 * hard, midi: 48, to: 30, wet: 0.2 },
        { voice: 'bell', at: 0.02, length: 0.9 + 0.8 * hard, gain: 0.1 + 0.1 * hard, midi: 57, wet: 0.5 },
      ], { depth: 0.6 - 0.25 * hard, hold: 0.15, release: 0.9 });
    }
    case 'curse': {
      if (event.hollowed) {
        return cue('hollowed', 3, [
          { voice: 'cracked', at: 0, length: 2, gain: 0.26, midi: 50, wet: 0.5 },
          { voice: 'choir', at: 0, length: 2.4, gain: 0.14, midi: 58, to: 50, wet: 0.5 },
          { voice: 'choir', at: 0.1, length: 2.4, gain: 0.12, midi: 64, to: 53, wet: 0.5 },
        ], { depth: 0.4, hold: 0.8, release: 1.5 });
      }
      if (event.amount === 0) return null;
      if (event.amount < 0) {
        // Lifted: the same sour pair, come right.
        return cue('curse-lifted', 1, [
          { voice: 'choir', at: 0, length: 1, gain: 0.09, midi: 64, to: 65, wet: 0.45 },
          { voice: 'choir', at: 0, length: 1, gain: 0.09, midi: 70, to: 69, wet: 0.45 },
        ]);
      }
      const midi = 50 + Math.round((12 * Math.min(100, Math.max(0, event.curse))) / 100);
      return cue('curse', 1, [
        { voice: 'choir', at: 0, length: 0.7, gain: 0.12, midi, to: midi + 1, wet: 0.4 },
        { voice: 'choir', at: 0, length: 0.7, gain: 0.09, midi: midi + 6, to: midi + 7, wet: 0.4 },
      ]);
    }
    case 'heal':
      // A mending rite sends its boon with each turn of it, and that is what is heard.
      if (event.source === 'rite') return null;
      if (event.source === 'perk') return cue('heal-perk', 1, [65, 69].map((midi, i): Note => ({ voice: 'warm', at: i * 0.09, length: 0.9, gain: 0.11, midi, wet: 0.4 })));
      return cue('heal', 2, [
        { voice: 'bubble', at: 0, length: 0.11, gain: 0.24, midi: 57, to: 66, wet: 0.08 },
        { voice: 'bubble', at: 0.14, length: 0.11, gain: 0.24, midi: 55, to: 64, wet: 0.08 },
        { voice: 'bubble', at: 0.29, length: 0.14, gain: 0.22, midi: 53, to: 60, wet: 0.08 },
        ...[53, 60, 65, 69].map((midi, i): Note => ({ voice: 'warm', at: 0.36 + i * 0.05, length: 1.5, gain: 0.1, midi, wet: 0.4 })),
      ]);
    case 'motes':
      return event.amount > 0 ? cue('motes', 0, grains(event.amount)) : null;
    case 'miss': {
      // Lower as the Press comes nearer.
      const left = Math.max(0, event.limit - event.misses);
      return event.misses > 0 ? cue('miss', 1, [{ voice: 'tick', at: 0, length: 0.12, gain: 0.26, midi: 62 + Math.min(4, left) * 3, wet: 0.15 }]) : null;
    }
    case 'scroll':
      if (event.reason === 'settle' || event.by === 0) return null;
      return event.reason === 'press'
        ? cue('press', 3, [
            { voice: 'grind', at: 0, length: 0.75, gain: 0.42, midi: 55, to: 50, wet: 0.3 },
            { voice: 'thud', at: 0.6, length: 0.6, gain: 0.4, midi: 45, to: 29, wet: 0.35 },
          ])
        : cue('pushback', 2, [
            { voice: 'grind', at: 0, length: 0.5, gain: 0.2, midi: 55, to: 64, wet: 0.3 },
            { voice: 'warm', at: 0.1, length: 0.9, gain: 0.1, midi: 62, wet: 0.4 },
            { voice: 'warm', at: 0.18, length: 0.9, gain: 0.1, midi: 69, wet: 0.4 },
          ]);
    case 'queue':
      return null;
    case 'charge': {
      // Silent until it is enough for a rite it was not enough for before. The more rites it is enough for, the higher.
      const before = event.charge - event.amount;
      const within = (charge: number): number => known.riteCosts.filter((cost) => cost <= charge + CHARGE_SLACK).length;
      const ready = within(event.charge);
      if (ready <= within(before)) return null;
      return cue('charge', 1, [
        { voice: 'tick', at: 0, length: 0.07, gain: 0.12, midi: glassPitch(1 + ready), wet: 0.25 },
        { voice: 'glass', at: 0.08, length: 0.6, gain: 0.08, midi: glassPitch(3 + ready), wet: 0.4 },
      ]);
    }
    case 'rite':
      return cue(`rite-${event.effect}`, 3, RITES[event.effect].notes, RITES[event.effect].duck);
    case 'perk':
      return {
        ...cue('perk', 1, [
          { voice: 'glass', at: 0, length: 0.4, gain: 0.07, midi: 86, wet: 0.4 },
          { voice: 'glass', at: 0.06, length: 0.5, gain: 0.06, midi: 89, wet: 0.4 },
        ]),
        gap: PERK_GAP,
      };
    case 'boon': {
      const sound = event.boon === known.cast ? null : BOONS[event.boon](event.left);
      return sound && cue(`boon-${event.boon}`, 2, sound.notes, sound.duck);
    }
    case 'item':
      return cue(`item-${event.item}`, 2, ITEMS[event.item]);
    case 'loot':
      // Every one of the slain sends this, and most turn out to have had nothing. A chest or a key seldom does.
      if (event.loot.source === 'slain') return null;
      return cue('loot', 1, [
        ...[65, 69].map((midi, i): Note => ({ voice: 'warm', at: 0.1 + i * 0.08, length: 1.1, gain: 0.08, midi, wet: 0.4 })),
        { voice: 'glass', at: 0.3, length: 1, gain: 0.08, midi: 86, wet: 0.45 },
      ]);
    case 'end':
      return end(event, known.boss);
  }
}
