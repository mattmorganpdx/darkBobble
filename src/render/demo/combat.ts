// A dev-only stage for the art of the Gloam: hand-made chambers and scripted events, no sim behind them.
// `?demo=combat` plays every scene in turn; tap for the next. `&scene=strike` keeps to one, and `&at=0.4` freezes it
// that many seconds in, which is how scripts/shot-combat.mjs takes its pictures.
import { ENEMIES } from '../../data/enemies';
import { trace } from '../../sim/trace';
import { DEFAULT_LOADOUT } from '../../sim/tuning';
import { rowLength, type ActionKind, type BattleEvent, type BattleState, type Cell, type CellRef, type Enemy, type EnemyAction, type Humour } from '../../sim/types';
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

interface Scene {
  state: BattleState;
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

const STEP = 1 / 60;
/** Long enough for the intro and the title to be over. */
const SETTLE = 4;
/** Seconds each scene is given when they play in turn. */
const LINGER = 3.4;

/** Takes over the page. Never resolves, so whatever would have started the game waits for good. */
export function run(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<never> {
  const renderer = new Renderer(canvas);
  const names = Object.keys(SCENES);
  const query = new URLSearchParams(location.search);
  const note = document.createElement('div');
  note.style.cssText = 'position:absolute;bottom:6px;left:0;right:0;text-align:center;font-size:13px;opacity:.7';
  ui.append(note);

  const show = (name: string): void => {
    const { state, events = [], aim } = SCENES[name]();
    renderer.load(state, 'The Gloam');
    renderer.frame(SETTLE);
    renderer.setAim(aim ?? null, aim === undefined ? null : trace(state, aim));
    renderer.play(events);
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
