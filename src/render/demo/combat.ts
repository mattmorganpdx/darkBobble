// A dev-only stage for the art of the Gloam and of gear: hand-made chambers, with scripted events or the sim's own.
// `?demo=combat` plays every scene in turn; tap for the next. `&scene=strike` keeps to one, and `&at=0.4` freezes it
// that many seconds in, which is how scripts/shot-combat.mjs takes its pictures.
import { loadAreas } from '../../areas';
import { areasInOrder } from '../../data/areas';
import { ENEMIES } from '../../data/enemies';
import { SLINGS } from '../../data/slings';
import { battle } from '../../sim/battle';
import { riteTargets } from '../../sim/rites';
import { trace } from '../../sim/trace';
import { DEFAULT_LOADOUT, NO_SCALE } from '../../sim/tuning';
import { rowLength, type ActionKind, type BattleEvent, type BattleState, type Cell, type CellRef, type Command, type Enemy, type EnemyAction, type EquippedRite, type Humour, type Loadout, type RiteEffect, type ShotKind, type Trace } from '../../sim/types';
import { emptyHand, type Hand } from '../controls';
import { Renderer } from '../renderer';

const HUMOUR: Record<string, Humour> = { e: 'ember', t: 'tide', m: 'moss', g: 'gilt', d: 'dusk', b: 'bone' };
const SPECIAL: Record<string, Cell> = {
  '#': { kind: 'stone' },
  w: { kind: 'wild' },
  F: { kind: 'orb', humour: 'tide', mod: 'fog' },
  C: { kind: 'orb', humour: 'moss', mod: 'cursed' },
  X: { kind: 'orb', humour: 'gilt', mod: 'chained' },
  E: { kind: 'orb', humour: 'ember', mod: 'ember' },
  R: { kind: 'relic', relic: 'remnant', value: 640 },
  M: { kind: 'relic', relic: 'motes', value: 60 },
  H: { kind: 'relic', relic: 'chest', value: 1 },
  K: { kind: 'relic', relic: 'key', value: 1 },
  L: { kind: 'relic', relic: 'lever', value: 1 },
};
const cellOf = (ch: string): Cell | null => {
  if (HUMOUR[ch]) return { kind: 'orb', humour: HUMOUR[ch] };
  if (/\d/.test(ch)) return { kind: 'enemy', id: Number(ch) };
  return SPECIAL[ch] ? { ...SPECIAL[ch] } : null;
};
const intent = (kind: ActionKind, amount = 2, windup = 3): EnemyAction => ({ kind, amount, windup });

type Cast = Array<{ def: string; intent: EnemyAction; countdown: number } & Partial<Enemy>>;

function stage(map: string[], cast: Cast, over: { player?: Partial<BattleState['player']>; goal?: BattleState['goal'] } = {}): BattleState {
  const rows = map.map((line, row) => Array.from({ length: rowLength(row) }, (_, col) => cellOf(line.replaceAll(' ', '')[col] ?? '.')));
  const enemies = cast.map(({ def, ...rest }, id): Enemy => {
    const cells: CellRef[] = rows.flatMap((cells, row) => cells.flatMap((c, col) => (c?.kind === 'enemy' && c.id === id ? [{ row, col }] : [])));
    const maxHealth = ENEMIES[def]?.health ?? 20;
    return { id, def, cells, health: maxHealth, maxHealth, step: 0, phase: 0, staggered: false, ...rest };
  });
  return {
    chamber: 'demo',
    goal: over.goal ?? { kind: 'slay' },
    phase: 'playing',
    turn: 0,
    rows,
    enemies,
    scroll: Math.max(0, map.length - 8),
    misses: 2,
    missLimit: 5,
    pressed: 0,
    humours: Object.values(HUMOUR),
    loaded: { kind: 'orb', humour: 'tide' },
    queue: [{ kind: 'orb', humour: 'gilt' }],
    player: { health: 86, maxHealth: 100, phials: 3, curse: 0, hollowed: false, motes: 1240, ...over.player },
    loadout: { ...DEFAULT_LOADOUT, guideLength: 14 },
    charge: 0,
    chargeMax: 0,
    boons: { still: 0, ward: 0, mend: 0, pitch: 0 },
    mendAmount: 0,
    items: { pitch: 0, cure: 0, wick: 0 },
    loot: [],
    spent: [],
    scale: { ...NO_SCALE },
    rng: 1,
  };
}

const clot = (over: Partial<Enemy>[] = [], player: Partial<BattleState['player']> = {}): BattleState =>
  stage(
    ['etgmbdet', 'tgemgde', 'm0wCgt1b', 'gmFFeKm', 'bRt3#eXX', '2t33me4', 'gHbtmLEg', 'gd...tb'],
    [
      { def: 'guttering', intent: intent('strike', 8), countdown: 1, ...over[0] },
      { def: 'tallow-leech', intent: intent('grow'), countdown: 3, health: 17, ...over[1] },
      { def: 'pew-mourner', intent: intent('press', 1), countdown: 2, health: 30, ...over[2] },
      { def: 'sexton', intent: intent('petrify'), countdown: 2, health: 110, ...over[3] },
      { def: 'spill', intent: intent('snatch'), countdown: 4, ...over[4] },
    ],
    { player },
  );
const boss = (over: Partial<Enemy> = {}, player: Partial<BattleState['player']> = {}): BattleState =>
  stage(
    ['etgbettg', 'tgebbge', 'gte00etb', 'gb000te', 'ett00bge', 'gbeettg', '.gb..te.', '.e...t.'],
    [{ def: 'chandler', intent: intent('strike', 22), countdown: 3, health: 700, ...over }],
    { goal: { kind: 'boss' }, player },
  );

const at = (row: number, col: number): CellRef => ({ row, col });
const orb = (humour: Humour, mod?: 'fog' | 'cursed' | 'chained' | 'ember'): Cell => ({ kind: 'orb', humour, ...(mod && { mod }) });
const hurt = (enemy: number, amount: number, health: number, over: Partial<Extract<BattleEvent, { kind: 'hurt' }>> = {}): BattleEvent => ({ kind: 'hurt', enemy, amount, health, source: 'free', crit: false, weak: false, ...over });
const act = (enemy: number, action: EnemyAction, cells: Array<[CellRef, Cell]> = []): BattleEvent => ({ kind: 'act', enemy, action, cells: cells.map(([ref, cell]) => ({ at: ref, cell })) });
const next = (enemy: number, kind: ActionKind, countdown: number): BattleEvent => ({ kind: 'intent', enemy, intent: intent(kind), countdown });

// Gear, by hand. The costs are those of src/data/rites.ts, since these scenes are in the README.
const RITES: Record<string, EquippedRite> = Object.fromEntries(
  (
    [
      ['kindle', 28, { kind: 'load', shot: 'ember' }],
      ['accord', 36, { kind: 'load', shot: 'wild' }],
      ['unbind', 48, { kind: 'unbind' }],
      ['stillness', 20, { kind: 'still', phases: 1 }],
      ['lamplight', 14, { kind: 'lamplight', depth: 3 }],
      ['reprieve', 18, { kind: 'reprieve', rows: 2 }],
      ['lance', 18, { kind: 'bolt', power: 4 }],
      ['ward', 34, { kind: 'ward' }],
      ['mending', 34, { kind: 'mend', share: 0.3, turns: 3 }],
      ['absolve', 14, { kind: 'absolve' }],
      ['vespers', 44, { kind: 'still', phases: 3 }],
      ['sentence', 56, { kind: 'bolt', power: 10 }],
    ] as Array<[string, number, RiteEffect]>
  ).map(([id, cost, effect]) => [id, { id, cost, effect }]),
);
const SLING_IDS: Record<ShotKind, string> = { plain: 'censer-sling', shatter: 'bell-hammer', needle: 'shroud-needle', twin: 'twin-thurible', lob: 'long-ladle' };

function geared(state: BattleState, rites: string[], over: Partial<Pick<BattleState, 'charge' | 'boons' | 'items' | 'pressed' | 'scroll' | 'loaded' | 'queue'>> & { shot?: ShotKind; loadout?: Partial<Loadout> } = {}): BattleState {
  const { shot = 'plain', loadout, ...rest } = over;
  return {
    ...state,
    chargeMax: rites.length > 0 ? 60 : 0,
    charge: 60,
    ...rest,
    loadout: { ...state.loadout, rites: rites.map((r) => RITES[r]), sling: { id: SLING_IDS[shot], shot, pressWeight: 1 }, ...loadout },
  };
}
const FULL = ['kindle', 'unbind', 'stillness', 'lance'];
const HELD = { pitch: 2, cure: 1, wick: 1 };
/** Low and open in the middle, for shots to be thrown at. */
const targets = (): BattleState =>
  stage(
    ['etgmbdet', 'tgemgde', 'mmt0gbtg', 'ebFdFtb', 'gttmebtd', '.tegte.', '...m....'],
    [{ def: 'pew-mourner', intent: intent('strike', 14), countdown: 2 }],
  );

/** What the sim makes of a command. */
function played(state: BattleState, ...commands: Command[]): Scene {
  const after = structuredClone(state);
  return { state, events: commands.flatMap((c) => battle.act(after, c)), after };
}
const spoken = (rite: string, state: BattleState, target?: CellRef | Humour): Scene => played(geared(state, [rite, ...FULL.filter((r) => r !== rite)].slice(0, 4)), { kind: 'rite', slot: 0, ...(target && { target }) });
/** With a hand on the controls. */
const handled = (state: BattleState, hand: Partial<Hand>): Scene => ({ state, hand: { ...emptyHand(), ...hand } });
const choosing = (rite: string, state: BattleState, humours: Humour[], focus: CellRef | Humour | null): Scene => {
  const ready = geared(state, [rite, 'kindle', 'stillness', 'ward'], { items: HELD });
  return handled(ready, { choice: { slot: 0, cells: riteTargets(ready, 0), humours, focus } });
};
function angleWhere(state: BattleState, near: number, test: (t: Trace) => boolean): number {
  for (let off = 0; off < 1; off += 0.01) for (const angle of [near + off, near - off]) if (test(trace(state, angle))) return angle;
  return near;
}
/** The angle nearest to this at which the sling does what only it does. */
function telling(state: BattleState, near: number): number {
  return angleWhere(state, near, (t) => t.through !== undefined);
}
const OPEN = ['etgmbdet', 'tgemgde', 'mm.tg.tg', 'eb..g.b', 'gt.te.td', '.t..te.'];
const thrown = (shot: ShotKind, angle: number): Scene => played(geared(targets(), ['kindle', 'stillness'], { shot, charge: 20 }), { kind: 'fire', angle });
const aimed = (shot: ShotKind, aim: number, state = targets()): Scene => ({ state: geared(state, ['kindle', 'stillness'], { shot, charge: 20, loadout: { guideBounces: 1 } }), aim });

interface Scene {
  state: BattleState;
  /** What the events led to. */
  after?: BattleState;
  hand?: Hand;
  events?: BattleEvent[];
  /** Where the sling points, with the guide shown. */
  aim?: number;
}

const SCENES: Record<string, () => Scene> = {
  cast: () => ({ state: clot() }),
  intents: () => ({
    state: stage(
      ['etgmbdet', 't0e1g2d', 'mmtegbtg', 'e3b4d5g', 'gtmmebtd', 'd6t7e8t', 'bgtm9etg', 'gd...tb'],
      (['strike', 'press', 'petrify', 'shroud', 'taint', 'grow', 'mend', 'summon', 'snatch', 'recolour'] as const).map((kind, i) => ({
        def: ['guttering', 'tallow-leech', 'pew-mourner', 'some-stray'][i % 4],
        intent: intent(kind),
        countdown: (i % 4) + 1,
      })),
    ),
  }),
  parry: () => ({
    state: stage(
      ['etgmbdet', 'tgemgde', 'mmtegbtg', 'eb0dgtb', 'gttmebtd', '.t1gte.', '.....eg.'],
      [
        { def: 'pew-mourner', intent: intent('strike', 14), countdown: 3 },
        { def: 'guttering', intent: intent('strike', 8), countdown: 1, health: 13 },
      ],
    ),
    aim: -0.235,
  }),
  boss: () => ({ state: boss() }),
  'boss-worn': () => ({ state: boss({ health: 190, phase: 2, countdown: 1 }) }),
  hurt: () => ({ state: clot(), events: [hurt(1, 8, 9), hurt(3, 40, 70, { crit: true, source: 'strike' }), hurt(2, 20, 10, { weak: true })] }),
  stagger: () => ({ state: clot(), events: [hurt(0, 12, 38), { kind: 'stagger', enemy: 0 }, next(0, 'strike', 3)] }),
  shed: () => ({
    state: boss({ countdown: 1 }),
    events: [
      hurt(0, 60, 640, { weak: true }),
      { kind: 'stagger', enemy: 0 },
      next(0, 'grow', 2),
      { kind: 'pop', cells: [at(1, 2), at(1, 3), at(1, 4), at(2, 2), at(2, 5), at(3, 1), at(3, 5), at(4, 2), at(4, 5), at(5, 2), at(5, 3), at(5, 4)], humour: null },
    ],
  }),
  phase: () => ({ state: boss({ health: 540 }), events: [hurt(0, 30, 510, { weak: true }), { kind: 'phase', enemy: 0, phase: 1 }, next(0, 'grow', 2)] }),
  slain: () => ({ state: clot([{}, {}, {}, { health: 12 }]), events: [hurt(3, 12, 0), { kind: 'slain', enemy: 3, cells: [at(4, 3), at(5, 2), at(5, 3)], motes: 300 }, { kind: 'motes', amount: 300, total: 1540 }] }),
  drop: () => ({
    state: clot(),
    events: [
      { kind: 'fall', cells: [{ at: at(5, 6), cell: { kind: 'enemy', id: 4 } }, { at: at(6, 6), cell: orb('ember', 'ember') }, { at: at(6, 7), cell: orb('gilt') }, { at: at(7, 5), cell: orb('tide') }, { at: at(7, 6), cell: orb('bone') }] },
      hurt(4, 20, 0, { source: 'drop' }),
      { kind: 'slain', enemy: 4, cells: [at(5, 6)], motes: 30 },
      { kind: 'motes', amount: 30, total: 1270 },
    ],
  }),
  strike: () => ({ state: clot(), events: [act(0, intent('strike', 18)), { kind: 'wound', amount: 18, health: 68, from: 0 }, next(0, 'strike', 3)] }),
  'boss-strike': () => ({ state: boss({}, { health: 60 }), events: [act(0, intent('strike', 34)), { kind: 'wound', amount: 34, health: 26, from: 0 }, next(0, 'grow', 3)] }),
  press: () => ({ state: clot(), events: [act(2, intent('press', 1)), { kind: 'scroll', by: 1, scroll: -1, reason: 'press' }, next(2, 'strike', 4)] }),
  petrify: () => ({ state: clot(), events: [act(3, intent('petrify', 3), [[at(4, 2), { kind: 'stone' }], [at(5, 1), { kind: 'stone' }], [at(5, 4), { kind: 'stone' }]]), next(3, 'strike', 3)] }),
  shroud: () => ({ state: clot(), events: [act(3, intent('shroud', 4), [[at(4, 2), orb('tide', 'fog')], [at(5, 1), orb('moss', 'fog')], [at(5, 4), orb('ember', 'fog')], [at(6, 2), orb('ember', 'fog')]]), next(3, 'strike', 3)] }),
  taint: () => ({ state: clot(), events: [act(3, intent('taint', 3), [[at(4, 2), orb('tide', 'cursed')], [at(5, 1), orb('moss', 'cursed')], [at(5, 4), orb('ember', 'cursed')]]), next(3, 'strike', 3)] }),
  grow: () => ({ state: boss(), events: [act(0, intent('grow', 5), [[at(6, 3), orb('tide')], [at(6, 4), orb('gilt')], [at(7, 2), orb('bone')], [at(7, 3), orb('ember')], [at(6, 0), orb('tide')]]), next(0, 'strike', 3)] }),
  mend: () => ({ state: clot(), events: [{ kind: 'act', enemy: 3, action: intent('mend', 40), cells: [], mended: { enemy: 2, amount: 40, health: 70 } }, next(3, 'strike', 3)] }),
  summon: () => ({ state: clot(), events: [act(0, { ...intent('summon', 1), summons: 'spill' }, [[at(7, 2), { kind: 'enemy', id: 9 }]]), next(9, 'strike', 2), next(0, 'strike', 3)] }),
  snatch: () => ({ state: clot(), events: [act(4, intent('snatch')), next(4, 'strike', 2), { kind: 'queue', loaded: { kind: 'stone' }, queue: [{ kind: 'orb', humour: 'moss' }] }] }),
  recolour: () => ({ state: clot(), events: [act(3, intent('recolour', 4), [[at(4, 2), orb('gilt')], [at(5, 1), orb('dusk')], [at(5, 4), orb('bone')], [at(6, 2), orb('moss')]]), next(3, 'strike', 3)] }),
  curse: () => ({ state: clot([], { curse: 30 }), events: [{ kind: 'pop', cells: [at(2, 3), at(3, 1), at(1, 3)], humour: 'moss' }, { kind: 'curse', amount: 25, curse: 55, hollowed: false }] }),
  hollow: () => ({ state: clot([], { curse: 80, health: 72 }), events: [{ kind: 'curse', amount: 25, curse: 100, hollowed: true }] }),
  heal: () => ({ state: clot([], { health: 31 }), events: [{ kind: 'heal', amount: 40, health: 71, phials: 2, source: 'phial' }] }),
  wounded: () => ({ state: clot([], { health: 22 }) }),
  reveal: () => ({ state: clot(), events: [{ kind: 'reveal', at: at(3, 2), cell: orb('tide') }, { kind: 'reveal', at: at(4, 6), cell: orb('gilt') }, { kind: 'reveal', at: at(4, 7), cell: orb('gilt') }] }),
  ember: () => ({ state: clot(), events: [{ kind: 'pop', cells: [at(6, 6), at(5, 5), at(6, 7), at(7, 5), at(7, 6)], humour: 'ember' }] }),
  remnant: () => ({ state: clot(), events: [{ kind: 'fall', cells: [{ at: at(4, 1), cell: { kind: 'relic', relic: 'remnant', value: 640 } }] }, { kind: 'collect', relic: 'remnant', value: 640, from: at(4, 1) }, { kind: 'motes', amount: 640, total: 1880 }] }),
};

Object.assign(SCENES, {
  gear: () => ({ state: geared(clot(), FULL, { charge: 30, items: HELD }), aim: 0.1 }),
  'gear-full': () => ({ state: geared(clot(), ['accord', 'lamplight', 'reprieve', 'absolve'], { items: HELD, boons: { still: 1, ward: 1, mend: 3, pitch: 1 } }) }),
  'gear-more': () => ({ state: geared(clot(), ['ward', 'mending', 'kindle'], { charge: 23, items: { pitch: 1, cure: 0, wick: 1 } }) }),
  'gear-one': () => ({ state: geared(clot(), ['kindle'], { charge: 9 }) }),
  tip: () => handled(geared(clot(), FULL, { charge: 50, items: HELD }), { pressed: { kind: 'rite', slot: 1 }, tip: { of: { kind: 'rite', slot: 1 } } }),
  refused: () => handled(geared(clot(), FULL, { charge: 13, items: HELD }), { tip: { of: { kind: 'rite', slot: 2 }, why: '13 of 20 charge. Free more souls.' } }),
  leaving: () => handled(geared(clot(), FULL, { charge: 50, items: HELD }), { leaving: true }),
  'choose-humour': () => choosing('unbind', clot(), ['ember', 'tide', 'moss', 'gilt', 'dusk', 'bone'], null),
  'choose-tide': () => choosing('unbind', clot(), ['ember', 'tide', 'moss', 'gilt', 'dusk', 'bone'], 'tide'),
  'choose-foe': () => choosing('lance', clot(), [], at(5, 0)),
  'choose-blight': () => choosing('absolve', clot(), [], null),
  kindle: () => spoken('kindle', clot()),
  accord: () => spoken('accord', clot()),
  unbind: () => spoken('unbind', clot(), 'tide'),
  stillness: () => spoken('stillness', clot()),
  lamplight: () => spoken('lamplight', stage(['etgmbdet', 'tFFmFde', 'mmFFgFtg', 'eFFdFtb', 'gFtmFbtd', '.tFFte.'], [])),
  reprieve: () => played(geared(clot(), ['reprieve'], { pressed: 2, scroll: -2 }), { kind: 'rite', slot: 0 }),
  lance: () => spoken('lance', clot(), at(5, 2)),
  ward: () => spoken('ward', clot()),
  mending: () => spoken('mending', clot([], { health: 40 })),
  absolve: () => spoken('absolve', stage(['etgmbdet', 'tgemgde', 'mm##gbtg', 'eb#CCtb', 'gttmebtd', '.tegte.'], []), at(3, 2)),
  'ward-broken': () => played(geared(clot(), ['ward'], { charge: 4, boons: { still: 0, ward: 1, mend: 2, pitch: 0 } }), { kind: 'fire', angle: 0 }),
  'aim-shatter': () => aimed('shatter', 0.32),
  'aim-needle': () => aimed('needle', 0, stage(['etgmbdet', 'tgemgde', 'mm.tgbtg', 'eb..Ftb', 'gt...btd', '.t.F.e.'], [])),
  'aim-driven': () => {
    const { state } = aimed('needle', 0.12, stage(['etgmbdet', 'tgemgde', 'mmtegbtg', 'ebtdgtb', 'gtt0ebtd'], [{ def: 'pew-mourner', intent: intent('strike', 14), countdown: 2 }]));
    state.loadout.critChance = 1;
    return { state, aim: angleWhere(state, 0.12, (t) => t.drives !== undefined) };
  },
  'aim-ember': () => ({ state: geared(targets(), ['kindle'], { loaded: { kind: 'ember' } }), aim: 0.32 }),
  'aim-twin': () => aimed('twin', 0.24),
  'aim-lob': () => {
    const scene = aimed('lob', 0, stage(OPEN, []));
    return { ...scene, aim: telling(scene.state, 0.4) };
  },
  'aim-pitch': () => ({ state: geared(targets(), ['kindle'], { items: HELD, boons: { still: 0, ward: 0, mend: 0, pitch: 1 } }), aim: 0.2 }),
  // Every sling at rest, turned a little.
  ...Object.fromEntries(Object.values(SLINGS).map(({ id, shot, pressWeight }): [string, () => Scene] => [`sling-${id}`, () => ({ state: geared(targets(), ['vespers', 'sentence', 'stillness', 'lance'], { loadout: { sling: { id, shot, pressWeight } } }), aim: 0.2 })])),
  shatter: () => thrown('shatter', 0.32),
  needle: () => played(geared(stage(['etgmbdet', 'tgemgde', 'mm.tgbtg', 'eb..Ftb', 'gt...btd', '.t.F.e.'], []), [], { shot: 'needle' }), { kind: 'fire', angle: 0 }),
  twin: () => thrown('twin', 0.24),
  lob: () => {
    const state = geared(stage(OPEN, []), [], { shot: 'lob' });
    return played(state, { kind: 'fire', angle: telling(state, 0.4) });
  },
  pitch: () => played(geared(targets(), ['kindle'], { items: HELD }), { kind: 'item', item: 'pitch' }),
  burst: () => played(geared(targets(), ['kindle'], { charge: 6, boons: { still: 0, ward: 0, mend: 0, pitch: 1 } }), { kind: 'fire', angle: 0.2 }),
  cure: () => played(geared(clot([], { curse: 100, hollowed: true, maxHealth: 50, health: 30 }), ['kindle'], { items: HELD }), { kind: 'item', item: 'cure' }),
  wick: () => played(geared(clot(), ['kindle'], { items: HELD }), { kind: 'item', item: 'wick' }),
  charm: () => ({ state: geared(clot(), FULL, { charge: 14 }), events: [{ kind: 'pop', cells: [at(6, 0), at(7, 0)], humour: 'gilt' }, { kind: 'perk', index: 0, from: 'oil-soaked-rag' }, { kind: 'heal', amount: 14, health: 100, phials: 3, source: 'perk' }, { kind: 'charge', amount: 12, charge: 26, max: 60 }] }),
  loot: () => ({ state: clot(), events: [{ kind: 'fall', cells: [{ at: at(6, 1), cell: { kind: 'relic', relic: 'chest', value: 1 } }] }, { kind: 'collect', relic: 'chest', value: 1, from: at(6, 1) }, { kind: 'loot', loot: { source: 'chest', roll: 1 }, at: at(6, 1) }] }),
} satisfies Record<string, () => Scene>);

const STEP = 1 / 60;
/** Long enough for the intro and the title to be over. */
const SETTLE = 4;
/** Seconds each scene is given when they play in turn. */
const LINGER = 3.4;

/** Takes over the page. Never resolves, so whatever would have started the game waits for good. */
export async function run(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<never> {
  await loadAreas(areasInOrder().map(({ id }) => id));
  const renderer = new Renderer(canvas);
  const names = Object.keys(SCENES);
  const query = new URLSearchParams(location.search);
  const note = document.createElement('div');
  note.style.cssText = 'position:absolute;bottom:6px;left:0;right:0;text-align:center;font-size:13px;opacity:.7';
  ui.append(note);

  const show = (name: string): void => {
    const { state, events = [], aim, after, hand } = SCENES[name]();
    renderer.load(state, 'The Gloam');
    renderer.frame(SETTLE);
    renderer.setAim(aim ?? null, aim === undefined ? null : trace(state, aim));
    if (hand) renderer.hand = hand;
    renderer.play(events, after);
  };

  const only = query.get('scene');
  if (only && !SCENES[only]) throw new Error(`No scene ${only}. There are: ${names.join(', ')}`);
  const frozen = query.get('at');
  if (only && frozen !== null) {
    show(only);
    for (let t = 0; t < Number(frozen); t += STEP) renderer.frame(STEP);
    renderer.frame(0);
    ui.dataset.phase = 'playing';
    ui.dataset.busy = 'false';
    return new Promise(() => {});
  }

  let index = only ? names.indexOf(only) : 0;
  let left = 0;
  const turn = (): void => {
    note.textContent = names[index];
    show(names[index]);
    if (!only) index = (index + 1) % names.length;
    left = LINGER;
  };
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if ((left -= dt) <= 0) turn();
    renderer.frame(dt);
    requestAnimationFrame(frame);
  };
  canvas.addEventListener('pointerdown', () => (left = 0));
  addEventListener('resize', () => renderer.resize());
  requestAnimationFrame(frame);
  return new Promise(() => {});
}
