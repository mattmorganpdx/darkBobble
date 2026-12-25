// What must be true of the looks and the sounds of every registered area. docs/AREAS.md points here.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { trackOf } from '../../audio/tracks';
import { rngOf } from '../../core/rng';
import { ENEMIES } from '../../data/enemies';
import { REGISTERED } from '../../testing/areas';
import { shapeCells } from '../../sim/grid';
import { cellCentre } from '../../sim/types';
import { artOf, figureOf, themeOf } from './index';
import { markOf } from '../intents';

/** Counts what is drawn, and draws nothing. */
let drawn = 0;
function blankCanvas(): object {
  const canvas: Record<string, unknown> = { width: 0, height: 0 };
  const gradient = { addColorStop: () => {} };
  const known: Record<string | symbol, unknown> = { canvas, createLinearGradient: () => gradient, createRadialGradient: () => gradient, createConicGradient: () => gradient, createPattern: () => null, measureText: () => ({ width: 7 }) };
  const ctx = new Proxy(known, {
    get: (target, key) => (key in target ? target[key] : (...args: unknown[]) => {
      drawn++;
      for (const n of args) if (typeof n === 'number' && !Number.isFinite(n)) throw new Error(`${String(key)}(${args.join(', ')})`);
    }),
  });
  canvas.getContext = () => ctx;
  return canvas;
}
beforeAll(() => vi.stubGlobal('document', { createElement: blankCanvas }));
afterAll(() => vi.unstubAllGlobals());

const HEX = /^#[0-9a-f]{6}$/i;

it('an area nobody has painted looks like the Chapel, and an enemy or a person like nobody', () => {
  expect(themeOf('nowhere')).toBe(themeOf('chapel'));
  expect(themeOf('toString')).toBe(themeOf('chapel'));
  expect([artOf('nobody'), figureOf('Nobody')]).toEqual([undefined, undefined]);
});

it('marks what only one of them does with a mark of its own, and the rest by kind', () => {
  const [sorts, scrambles] = [{ kind: 'recolour', amount: 0 }, { kind: 'recolour', amount: 4 }] as const;
  expect([markOf('indexer', sorts), markOf('reader', sorts), markOf('ink-leech', scrambles), markOf('reader', { kind: 'grow', amount: 5 }), markOf('nobody', sorts)]).toEqual(['refile', 'rewrite', 'recolour', 'grow', 'recolour']);
});

it('draws the gold line of a parry round the clapper of the Bell, and nothing else of it', () => {
  expect(artOf('bell-that-eats')!.outline).toEqual([ENEMIES['bell-that-eats'].shape.length]);
});

describe.each(REGISTERED.map((area) => [area.id, area] as const))('%s', (id, area) => {
  it('has a theme and music of its own', () => {
    // One without has the Chapel's.
    expect(themeOf(area.theme) === themeOf('chapel')).toBe(area.theme === 'chapel');
    expect(trackOf(area.theme, 'explore')).toBe(area.theme);
  });

  it('has a portrait for every enemy in it, in every phase, and for every keeper', async () => {
    const { Gallery } = await import('../portraits');
    const gallery = new Gallery(48);
    const found = new Set(area.nodes.flatMap((n) => ('chamber' in n ? n.chamber.enemies.map((e) => e.def) : [])));
    for (const def of found) for (const action of [ENEMIES[def].pattern, ...(ENEMIES[def].phases ?? []).map((p) => p.pattern)].flat()) if (action.summons) found.add(action.summons);
    for (const def of found) {
      const art = artOf(def);
      expect(art, def).toBeDefined();
      const at = shapeCells({ row: 3, col: 3 }, ENEMIES[def].shape).map((c) => cellCentre(c.row, c.col));
      const spread = (of: number[]): number => (Math.max(...of) - Math.min(...of)) / 2 + 0.5;
      // Another reach would be stretched, which is for shapes nobody painted.
      expect(art!.reach.x, def).toBeCloseTo(spread(at.map((p) => p.x)), 1);
      expect(art!.reach.y, def).toBeCloseTo(spread(at.map((p) => p.y)), 1);
      for (let phase = 0; phase <= (ENEMIES[def].phases?.length ?? 0); phase++) {
        drawn = 0;
        gallery.of(def, at, art!.reach, phase);
        expect(drawn, `${def}, phase ${phase}`).toBeGreaterThan(20);
      }
    }
    for (const node of area.nodes) if ('who' in node) expect(figureOf(node.who), node.who).toBeDefined();
  });

  it('paints its walls and its map at any size, with ids of its own', async () => {
    const [{ paintBackdrop }, { layoutFor }] = await Promise.all([import('../backdrop-kit'), import('../layout')]);
    const theme = themeOf(area.theme);
    for (const [w, h] of [[360, 640], [390, 844], [1440, 900]]) {
      const { candles, ceilingHeight } = paintBackdrop(theme.scene, layoutFor(w, h, { top: 0, right: 0, bottom: 0, left: 0 }), 1);
      expect(ceilingHeight).toBeGreaterThan(0);
      for (const { x, y, size } of candles) expect(x >= 0 && x <= w && y >= 0 && y <= h && size > 0).toBe(true);
      const ground = theme.ground({ w, h: h - 300, door: { x: w / 3, y: h / 2 }, isSealed: true, rng: rngOf({ rng: 1 }) }).trim();
      expect(ground.startsWith('<g') && ground.endsWith('</g>')).toBe(true);
      expect(ground).not.toMatch(/NaN|undefined/);
      for (const [, name] of ground.matchAll(/\bid="([^"]*)"/g)) expect(name.startsWith(`${id}-`), name).toBe(true);
    }
    const { air: _, ...colours } = theme.accents;
    for (const colour of Object.values(colours)) expect(colour).toMatch(HEX);
  });
});

