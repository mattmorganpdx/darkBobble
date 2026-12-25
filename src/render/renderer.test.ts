import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { rngOf } from '../core/rng';
import { CHAPEL } from '../data/areas/chapel';
import { battle } from '../sim/battle';
import { canCast, RITE_RULES, riteTargets } from '../sim/rites';
import { lowestRow } from '../sim/grid';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import { rowLength, SHOT_KINDS, type BattleEvent, type BattleState, type Command, type EquippedRite, type Loadout, type RiteEffect } from '../sim/types';
import { chambersOf, EVERY_AREA, PROVING } from '../testing/areas';
import { chamberFor, hasChamber } from '../world/area';
import * as characters from '../world/character';
import type { AreaDef } from '../world/types';
import { marksIn, type Mark } from '../world/messages';
import type { ActStage } from './acts';
import { chapel } from './areas/chapel';
import { marksFor } from './layout';
import { look } from './look';
import type { Renderer as RendererType } from './renderer';

/** A canvas that takes every call and draws nothing. */
function blankContext(canvas: object): unknown {
  const nothing = (): void => {};
  const gradient = { addColorStop: nothing };
  const known: Record<string | symbol, unknown> = {
    canvas,
    measureText: (text: string) => ({ width: text.length * 7 }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createConicGradient: () => gradient,
    createPattern: () => null,
  };
  return new Proxy(known, { get: (target, key) => (key in target ? target[key] : nothing) });
}
function blankCanvas(): HTMLCanvasElement {
  const canvas: Record<string, unknown> = { width: 0, height: 0 };
  const ctx = blankContext(canvas);
  canvas.getContext = () => ctx;
  return canvas as unknown as HTMLCanvasElement;
}

let Renderer: typeof RendererType;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: blankCanvas, documentElement: {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '0' }));
  vi.stubGlobal('Path2D', class {});
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('devicePixelRatio', 1);
  ({ Renderer } = await import('./renderer'));
});
afterAll(() => vi.unstubAllGlobals());

/** What is on the screen, and what the sim says should be. */
const shown = (r: RendererType) => ({
  rows: trimmed(r['rows']),
  // Nothing is loaded again once it is over.
  sling: r['phase'] === 'playing' && [r['loaded'], ...r['queue']],
  scroll: r['scroll'],
  health: r['health'],
  curse: r['curse'],
  hollowed: r['hud'].hollowed,
  maxHealth: r['hud'].maxHealth,
  phials: r['hud'].phials,
  motes: r['motes'],
  misses: r['hud'].misses,
  charge: r['gear'].charge,
  items: r['gear'].items,
  boons: r['boons'],
  phase: r['phase'],
  foes: r['foes'].list().map(({ id, health, countdown, staggered, phase, cells, shielded }) => ({ id, health, countdown, staggered, phase, cells, shielded })),
});
const truth = (s: BattleState) => ({
  rows: trimmed(s.rows),
  sling: s.phase === 'playing' && [s.loaded, ...s.queue],
  scroll: s.scroll,
  health: s.player.health,
  curse: s.player.curse,
  hollowed: s.player.hollowed,
  maxHealth: s.player.maxHealth,
  phials: s.player.phials,
  motes: s.player.motes,
  misses: s.misses,
  charge: s.charge,
  items: s.items,
  boons: s.boons,
  phase: s.phase,
  foes: s.enemies.filter((e) => e.health > 0).map(({ id, health, countdown, staggered, phase, cells, shielded = false }) => ({ id, health, countdown, staggered, phase, cells, shielded })),
});
/** Rows below the last orb come and go. */
const trimmed = (rows: BattleState['rows']) => rows.slice(0, lowestRow(rows) + 1);

const seen = new Set<string>();
const nodes = CHAPEL.nodes.filter(hasChamber).map((n) => n.id);

/** Any one thing the player could do now, a shot most often. The best of a few, so that something happens. */
function choose(state: BattleState, rng: ReturnType<typeof rngOf>): Command {
  const free: Command[] = [{ kind: 'swap' }, { kind: 'phial' }, { kind: 'item', item: 'pitch' }, { kind: 'item', item: 'cure' }];
  state.loadout.rites.forEach(({ effect }, slot) => {
    if (!canCast(state, slot)) return;
    const cells = riteTargets(state, slot);
    free.push({ kind: 'rite', slot, ...(RITE_RULES[effect.kind].target !== 'none' && { target: rng.pick(cells) }) });
  });
  // The chance to take back the Press does not come often.
  const back = free.find((c) => c.kind === 'rite' && state.loadout.rites[c.slot].effect.kind === 'reprieve');
  if (back) return back;
  if (rng.chance(0.35)) return rng.pick(free);
  const tries = Array.from({ length: 6 }, () => (rng.float() - 0.5) * 2.6).map((angle) => ({
    angle,
    worth: battle.act(structuredClone(state), { kind: 'fire', angle }).reduce((n, e) => n + (e.kind === 'hurt' ? e.amount / 5 : e.kind === 'pop' || e.kind === 'fall' ? e.cells.length : 0), 0),
  }));
  return { kind: 'fire', angle: tries.reduce((a, b) => (b.worth > a.worth ? b : a)).angle };
}

function plays(loadout: Loadout, node: string, seed: number, area: AreaDef = CHAPEL): void {
  // Half of them begin hollowed, for a cure to undo.
  const items = { pitch: 3, cure: 2, wick: 1 };
  const state = battle.start(chamberFor(area, node, 1), loadout, { health: loadout.maxHealth, phials: 3, curse: seed % 2 ? 100 : 40, items }, seed);
  const renderer = new Renderer(blankCanvas());
  renderer.load(state, node, { theme: area.theme, marks: marksIn(area.id, node, seed), read: [`${area.id}/one`] });
  const heard: BattleEvent[] = [];
  renderer.onEvent = (e) => heard.push(e);
  const rng = rngOf({ rng: seed * 31 });
  const settle = (): void => {
    for (let i = 0; i < 400 && renderer.busy; i++) renderer.frame(0.15);
    expect(renderer.busy).toBe(false);
    // In steps this long the last thing begun may be a step behind the clock.
    renderer.frame(0.3);
  };
  settle();
  for (let step = 0; step < 36 && state.phase === 'playing'; step++) {
    const command: Command = step === 35 ? { kind: 'item', item: 'wick' } : choose(state, rng);
    if (command.kind === 'fire') renderer.setAim(command.angle, battle.trace(state, command.angle));
    renderer.frame(0.02);
    // Without the state they led to, so that nothing puts the screen right behind the test's back.
    const events = battle.act(state, command);
    heard.length = 0;
    renderer.play(events);
    settle();
    for (const e of events) seen.add(e.kind === 'boon' ? `boon ${e.boon}` : e.kind === 'rite' ? `rite ${e.effect}` : e.kind);
    expect(heard).toEqual(events);
    expect(shown(renderer), `${node}, seed ${seed}, step ${step}: ${JSON.stringify(command)}`).toEqual(truth(state));
  }
}

const { BUILDS, characterOf } = (await import(/* @vite-ignore */ new URL('../../scripts/balance/builds.mjs', import.meta.url).href)) as {
  BUILDS: Record<string, object>;
  characterOf(sim: typeof characters, build: object): Parameters<typeof characters.loadoutOf>[0];
};

describe('Renderer', () => {
  // Each in a few of the chambers, and between them in all of them.
  it.each(Object.keys(BUILDS).map((name, i) => [name, i] as const))('keeps up with the sim from its events alone, as a %s', { timeout: 60_000 }, (name, turn) => {
    const loadout = characters.loadoutOf(characterOf(characters, BUILDS[name]));
    for (const k of [0, 1, 2]) plays({ ...loadout, maxHealth: loadout.maxHealth * 3 }, nodes[(turn + k * 3) % nodes.length], turn * 3 + k + 1);
  });

  const effects: RiteEffect[] = [
    { kind: 'load', shot: 'ember' },
    { kind: 'load', shot: 'wild' },
    { kind: 'unbind' },
    { kind: 'still', phases: 2 },
    { kind: 'lamplight', depth: 3 },
    { kind: 'reprieve', rows: 2 },
    { kind: 'bolt', power: 4 },
    { kind: 'ward' },
    { kind: 'mend', share: 0.3, turns: 3 },
    { kind: 'absolve' },
  ];
  let dealt = 0;
  const perks: Loadout['perks'] = [
    { kind: 'trigger', when: { on: 'pop', least: 4 }, gift: { give: 'ward' }, from: 'tithe-bell' },
    // So that the Press gains, and can be taken back.
    { kind: 'missLimit', by: -3, from: 'tithe-bell' },
  ];
  // What no build has yet, with every rite in turn.
  it.each(SHOT_KINDS)('keeps up with a %s sling and any rite', { timeout: 60_000 }, (shot) => {
    nodes.forEach((node, i) => {
      if (i % 2 !== SHOT_KINDS.indexOf(shot) % 2) return;
      const rites: EquippedRite[] = [0, 1, 2, 3].map(() => effects[dealt++ % effects.length]).map((effect, k) => ({ id: `rite-${k}`, cost: 6 + k * 4, effect }));
      const loadout: Loadout = { ...DEFAULT_LOADOUT, maxHealth: 400, critChance: 0.5, chargeRate: 2, sling: { id: `a-${shot}`, shot, pressWeight: 1 }, rites, perks };
      plays(loadout, node, i + 50);
    });
  });

  // The registered areas with their own looks, and the proving ground with none, where every kind of enemy is.
  it.each(chambersOf(EVERY_AREA))('keeps up in %s', { timeout: 60_000 }, (_, area, node) => {
    for (const seed of [1, 2, 3]) plays({ ...DEFAULT_LOADOUT, maxHealth: 5000, power: 14 }, node, seed, area);
  });

  it('was shown everything an enemy can be', () => {
    expect(['shield', 'blocked', 'move', 'blast', 'phase', 'stagger'].filter((kind) => !seen.has(kind))).toEqual([]);
  });

  it('plays a trait nobody has drawn, and one its area has', () => {
    const chamber = chamberFor(PROVING, 'proving-door', 1);
    const state = battle.start(chamber, DEFAULT_LOADOUT, { health: 100, phials: 0, curse: 0 }, 1);
    const at = { row: 0, col: 0 };
    const event: BattleEvent = { kind: 'trait', enemy: 0, trait: 'shed', cells: [{ at, cell: { kind: 'stone' } }] };
    const show = (): RendererType => {
      const renderer = new Renderer(blankCanvas());
      renderer.load(state, 'here', { theme: 'chapel' });
      renderer.play([event]);
      for (let i = 0; i < 40 && renderer.busy; i++) renderer.frame(0.1);
      return renderer;
    };
    expect(show()['rows'][0][0]).toEqual({ kind: 'stone' });
    const own = vi.fn((it: Extract<BattleEvent, { kind: 'trait' }>, stage: ActStage) => (stage.change(it.cells[0].at, it.cells[0].cell), 0.2));
    chapel.traits = { shed: own };
    expect(show()['rows'][0][0]).toEqual({ kind: 'stone' });
    expect(own).toHaveBeenCalledOnce();
    delete chapel.traits;
  });

  it('plays the same events back sooner when that is asked for, and waits for the player no faster', () => {
    const show = (pace: number) => {
      look.pace = pace;
      const state = battle.start(chamberFor(CHAPEL, 'nave', 1), DEFAULT_LOADOUT, { health: 100, phials: 0, curse: 0 }, 3);
      const renderer = new Renderer(blankCanvas());
      renderer.load(state, 'here');
      let frames = 0;
      for (let turn = 0; turn < 4; turn++) {
        renderer.play(battle.act(state, { kind: 'fire', angle: 0.3 * turn - 0.4 }));
        for (; renderer.busy; frames++) renderer.frame(1 / 120);
      }
      renderer.frame(0.3);
      const before = renderer['clock'];
      renderer.frame(0.5);
      look.pace = 1;
      return { frames, waited: renderer['clock'] - before, screen: shown(renderer) };
    };
    const [usual, quick] = [show(1), show(1.6)];
    expect(usual.frames / quick.frames).toBeCloseTo(1.6, 1);
    expect(quick.waited).toBeCloseTo(0.5);
    expect(quick.screen).toEqual(usual.screen);
  });

  it('is calm when that is asked for: nothing slides in, and a flash is soon over', () => {
    const show = (calm: boolean) => {
      look.calm = calm;
      const state = battle.start(chamberFor(CHAPEL, 'narthex', 1), DEFAULT_LOADOUT, { health: 100, phials: 0, curse: 0 }, 3);
      const renderer = new Renderer(blankCanvas());
      renderer.load(state, 'here');
      renderer.frame(0.02);
      const slid = Math.abs(renderer['scroll'] - state.scroll);
      renderer['flash'] = 1;
      for (let i = 0; i < 10; i++) renderer.frame(0.03);
      look.calm = false;
      return { slid, flash: renderer['flash'] };
    };
    const [usual, calm] = [show(false), show(true)];
    expect(usual.slid).toBeGreaterThan(1);
    expect(calm.slid).toBe(0);
    expect(calm.flash).toBeLessThan(usual.flash / 5);
  });

  it('finds the message under a finger, unless something hangs before it', () => {
    const mark: Mark = { id: 'chapel/neck-first', text: 'The neck first.', side: 'left', height: 0.5 };
    const renderer = new Renderer(blankCanvas());
    const chamber = chamberFor(CHAPEL, 'narthex', 1);
    renderer.load(battle.start(chamber, DEFAULT_LOADOUT, { health: 100, phials: 0, curse: 0 }, 1), 'here', { marks: [mark] });
    for (let i = 0; i < 20; i++) renderer.frame(0.1);
    const [{ x, y, w, h }] = marksFor(renderer.layout, [mark]);
    expect(renderer.markAt(x + w / 2, y + h / 2)).toBe(mark);
    expect(renderer.markAt(x + w * 3, y)).toBeNull();
    renderer['rows'] = Array.from({ length: 14 }, (_, row) => Array.from({ length: rowLength(row) }, () => ({ kind: 'stone' as const })));
    expect(renderer.markAt(x + w / 2, y + h / 2)).toBeNull();
  });

  it('was shown everything gear can do', () => {
    const wanted = [...effects.map((e) => `rite ${e.kind}`), 'boon still', 'boon ward', 'boon mend', 'boon pitch', 'charge', 'perk', 'loot', 'item', 'heal', 'curse', 'reveal'];
    expect(wanted.filter((w) => !seen.has(w))).toEqual([]);
  });
});
