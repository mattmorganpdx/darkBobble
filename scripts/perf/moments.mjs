// The heavy moments `pnpm perf` measures, each from a saved state, so that every version of the game is asked the same.
import { makeSaves } from '../lib/game.mjs';

const orb = (humour, mod) => ({ kind: 'orb', humour, ...(mod && { mod }) });
const count = (events, kind) => events.filter((e) => e.kind === kind).reduce((sum, e) => sum + (e.cells?.length ?? 1), 0);

/**
 * `save` is where the page starts and `on` the screen that Continue leads to. In a chamber the sling is held at an aim, and
 * then, if there is a `worth`, the shot that scores best by it is let go. `tap` is done on a screen of buttons instead.
 * @typedef {{ save: object, on: string, worth?: (after: object, events: object[]) => number, steps?: Array<(p: import('../lib/game.mjs').Player) => Promise<void>>, tap?: string }} Moment
 * @returns {Record<string, Moment>}
 */
export function moments(game) {
  const saves = makeSaves(game);
  const { at: taught, begin, withMotes, kitted } = saves;
  const quiet = { hints: { on: false, seen: [] } };
  const at = (node, from, over) => taught(node, from, { ...quiet, ...over });
  const all = game.AREAS.chapel.nodes.filter((n) => game.hasChamber(n)).map((n) => n.id);
  const change = (state, over) => (Object.assign(state.battle, over), state);
  /** So that no blow ends it. */
  const hale = (state) => (Object.assign(state.battle.player, { health: 9999, maxHealth: 9999 }), Object.assign(state.battle.loadout, { maxHealth: 9999 }), state);

  /** Four full rows, and twenty orbs hanging from them by two. */
  const laden = () => {
    const mix = ['tide', 'moss', 'dusk', 'bone', 'ember'];
    const row = (r, from, to) => Array.from({ length: game.rowLength(r) }, (_, c) => (c >= from && c <= to ? orb(mix[(c * 2 + r * 3) % mix.length]) : null));
    const rows = [row(0, 0, 7), row(1, 0, 6), row(2, 0, 7), row(3, 0, 6), row(4, 9, 9), row(5, 2, 6), row(6, 3, 7), row(7, 3, 6), row(8, 4, 7), row(9, 5, 6)];
    rows[4][1] = rows[4][2] = orb('gilt');
    return rows;
  };
  const drop = change(begin(at('narthex', 'door-lantern')), { goal: { kind: 'clear' }, rows: laden(), enemies: [], scroll: 2, pressed: 0, loaded: orb('gilt') });

  const door = hale(begin(at('chandlers-door', 'bell-rope', { cleared: all.filter((id) => id !== 'chandlers-door') })));
  const [chandler] = door.battle.enemies;
  chandler.health = Math.ceil(chandler.maxHealth * 0.66) + 1;

  const modded = (state, mod, share = 1) => {
    let n = 0;
    for (const cells of state.battle.rows) cells.forEach((cell, c) => cell?.kind === 'orb' && (n = (n * 7 + 3) % 10) < share * 10 && (cells[c] = orb(cell.humour, mod)));
    return state;
  };
  const inArchive = saves.inArea('archive', 'stacks');
  const fog = modded(begin(inArchive), 'fog');
  const embers = modded(hale(begin(at('nave', 'narthex', { cleared: ['narthex'] }))), 'ember');

  /** She calls one at a time: play on until three are out. */
  const brood = () => {
    const state = hale(begin(saves.inArea('gardens', game.AREAS.gardens.nodes.find((n) => n.kind === 'boss').id)));
    const alive = () => state.battle.enemies.filter((e) => e.health > 0).length;
    for (let turn = 0; turn < 24 && alive() < 4; turn++) {
      const after = structuredClone(state.battle);
      game.battle.act(after, { kind: 'fire', angle: ((turn * 37) % 120 - 60) / 57 });
      if (after.phase === 'playing') state.battle = after;
    }
    if (alive() < 4) throw new Error('the Mother of Moths has no brood');
    return state;
  };

  const grown = { level: 11, stats: { vigor: 15, might: 15, finesse: 10, insight: 12, attunement: 10, fortune: 11 }, inventory: { pitch: 1 } };
  const outside = { ...kitted(withMotes(saves.pastTheChandler({ lit: 150 }), 2310, 412_906), grown), ...quiet };
  /** The first floor so deep down with three turns in force. */
  const below = () => {
    for (let floor = 152; floor < 400; floor++) {
      const state = saves.inWell(outside, floor, 150);
      if (game.turnsAt(state.well.run.seed, floor + 1).length >= 3 && !game.floorOf(state).isBoss) return hale(begin(state));
    }
    throw new Error('no floor has three turns');
  };

  const living = (state) => state.battle.enemies.length;
  const orbs = (state) => state.battle.rows.flat().filter(Boolean).length;
  /** The most crowded of these: Gloam first, then glass. */
  const fullest = (states) => states.reduce((a, b) => (living(b) - living(a) || orbs(b) - orbs(a)) > 0 ? b : a);
  /** From the fifth cycle on there is one more Gloam to a chamber. */
  const late = () => fullest(game.AREAS.foundry.nodes.filter((n) => game.hasChamber(n) && n.kind !== 'boss').map((n) => hale(begin(saves.inArea('foundry', n.id, { cycle: 5 })))));
  const bottom = () => fullest([...Array(10).keys()].map((i) => hale(begin(saves.inWell({ ...outside, well: { ...outside.well, lit: 1500 } }, 1500 + i, 1500)))));

  const deep = { cleared: ['narthex', 'nave', 'almonry', 'choir-stair'], kindled: ['door-lantern', 'choir-lantern'] };
  const hoard = kitted(withMotes(at('choir-lantern', 'choir-stair', deep), 1240, 18_020), {
    stats: { vigor: 14, might: 12, finesse: 13, insight: 11, attunement: 34, fortune: 12 },
    slings: Object.keys(game.SLINGS).slice(1).map((id) => ({ id, plus: 0 })),
    rites: Object.keys(game.RITES),
    charms: Object.keys(game.CHARMS),
    equippedRites: ['vespers', 'sentence', 'stillness', 'rebuke'],
  });
  const toLantern = async (p) => {
    await p.tap('choir-lantern');
    await p.tap('go');
    await p.on('lantern');
  };

  return {
    'drop of 20': { save: drop, on: 'chamber', worth: (_, events) => count(events, 'fall') },
    'phase change': { save: door, on: 'chamber', worth: (_, events) => count(events, 'phase') },
    'fog bank': { save: fog, on: 'chamber' },
    'ember bursts': { save: embers, on: 'chamber', worth: (_, events) => count(events, 'pop') + count(events, 'fall') },
    'moths and brood': { save: brood(), on: 'chamber' },
    'three turns': { save: below(), on: 'chamber' },
    'fifth cycle': { save: late(), on: 'chamber', worth: (_, events) => count(events, 'pop') + count(events, 'fall') },
    'floor 1500': { save: bottom(), on: 'chamber' },
    map: { save: hoard, on: 'map', tap: 'poor-box' },
    'gear screen': { save: hoard, on: 'map', steps: [toLantern], tap: 'equipment' },
    'gear list': { save: hoard, on: 'map', steps: [toLantern, async (p) => (await p.tap('equipment'), await p.on('equipment'))], tap: 'charm-1' },
  };
}
