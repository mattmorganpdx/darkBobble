// Turns an area's paintings of the Gloam into portraits: each is painted once per screen size and phase, then stamped.
import { rngOf, seedFrom } from '../core/rng';
import { ENEMIES } from '../data/enemies';
import { cellCentre, type Point } from '../sim/types';
import { artOf } from './areas';
import { linear, radial, TAU, type Ctx } from './canvas';
import type { Foe } from './foes';
import { along, glowing, mass, oval, type Painter, type Wick } from './portrait-kit';
import type { LightName } from './sprites';

export interface Portrait {
  /** Width and height of the layers, in orb diameters. */
  width: number;
  height: number;
  body: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  /** The body in plain white, to flash with. */
  flash: HTMLCanvasElement;
  /** A gold line around its cells, or around those `PortraitArt.outline` names: it can be parried. */
  ring: HTMLCanvasElement;
  wicks: Wick[];
}

/** Room around the cells for flames, hoods and drips. */
const MARGIN = 0.75;

/** Anything without a portrait: soot with too many eyes. */
const stray: Painter = (s) => {
  const { body, cells } = s;
  const rng = rngOf({ rng: 9 + cells.length });
  body.fillStyle = '#2b2233';
  for (const c of cells) {
    body.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      const r = i % 2 ? 0.36 + rng.float() * 0.05 : 0.47 + rng.float() * 0.07;
      body.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    }
    body.closePath();
    body.fill();
  }
  body.strokeStyle = linear(body, 0, -s.reach.y, 0, s.reach.y, [
    [0, '#9a86a4'],
    [0.4, '#4a3c58'],
    [1, '#1a1322'],
  ]);
  mass(body, cells, 0.38);
  for (const c of cells) {
    body.fillStyle = radial(body, c.x - 0.1, c.y - 0.2, 0.42, [
      [0, 'rgba(190,170,200,0.3)'],
      [1, 'rgba(190,170,200,0)'],
    ]);
    oval(body, c.x, c.y, 0.4, 0.4);
    body.fill();
  }
  const eyes = cells.length === 1 ? [[-0.13, -0.05, 0.13], [0.16, 0, 0.09], [0.02, -0.23, 0.05]] : cells.map((c) => [c.x + (rng.float() - 0.5) * 0.24, c.y + (rng.float() - 0.5) * 0.2, 0.1 + rng.float() * 0.07]);
  for (const [x, y, r] of eyes) {
    oval(body, x, y, r * 1.25, r * 1.1);
    body.fillStyle = '#050307';
    body.fill();
    glowing(s, '#ffe9a8', 0.1, (ctx) => {
      oval(ctx, x, y, r * 0.82, r * 0.74);
      ctx.fill();
    });
    s.lit.fillStyle = '#1c0c0c';
    oval(s.lit, x, y + r * 0.05, r * 0.2, r * 0.6);
    s.lit.fill();
  }
  along(body, [[-0.2, 0.18], [-0.12, 0.25], [-0.05, 0.19], [0.03, 0.27], [0.1, 0.19], [0.2, 0.22], [0.08, 0.33], [-0.1, 0.32]]);
  body.fillStyle = '#050307';
  body.fill();
};

export const auraOf = (def: string): LightName => artOf(def)?.aura ?? 'violet';

function layer(width: number, height: number, px: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * px);
  canvas.height = Math.ceil(height * px);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(px, px);
  return [canvas, ctx];
}

/** `cells` are centres relative to the middle of them all. */
export function paintPortrait(def: string, cells: Point[], reach: Point, phase: number, px: number): Portrait {
  const width = (reach.x + MARGIN) * 2;
  const height = (reach.y + MARGIN) * 2;
  const [body, bodyCtx] = layer(width, height, px);
  const [lit, litCtx] = layer(width, height, px);
  const known = artOf(def);
  const wicks: Wick[] = [];
  const stretch = known ? { x: reach.x / known.reach.x, y: reach.y / known.reach.y } : { x: 1, y: 1 };
  for (const ctx of [bodyCtx, litCtx]) ctx.scale(stretch.x, stretch.y);
  (known?.paint ?? stray)({ body: bodyCtx, lit: litCtx, px, cells: cells.map((c) => ({ x: c.x / stretch.x, y: c.y / stretch.y })), reach, phase, wicks });

  const [flash, flashCtx] = layer(width, height, px);
  flashCtx.drawImage(body, -width / 2, -height / 2, width, height);
  flashCtx.globalCompositeOperation = 'source-in';
  flashCtx.fillStyle = '#fff';
  flashCtx.fillRect(-width / 2, -height / 2, width, height);

  const [ring, ringCtx] = layer(width, height, px);
  const outlined = known?.outline ? cells.filter((_, i) => known.outline!.includes(i)) : cells;
  ringCtx.strokeStyle = '#ffd878';
  mass(ringCtx, outlined, 0.58);
  ringCtx.globalCompositeOperation = 'destination-out';
  mass(ringCtx, outlined, 0.52);

  return { width, height, body, lit, flash, ring, wicks: wicks.map((w) => ({ x: w.x * stretch.x, y: w.y * stretch.y, size: w.size })) };
}

/** Paints each portrait the first time it is asked for. */
export class Gallery {
  private readonly hung = new Map<string, Portrait>();
  private readonly byFoe = new WeakMap<Foe, { phase: number; portrait: Portrait }>();
  constructor(private readonly px: number) {}

  of(def: string, cells: Point[], reach: Point, phase: number): Portrait {
    const key = `${def}|${phase}|${cells.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}`;
    let portrait = this.hung.get(key);
    if (!portrait) this.hung.set(key, (portrait = paintPortrait(def, cells, reach, phase, this.px)));
    return portrait;
  }

  for(f: Foe, phase = f.phase): Portrait {
    const last = this.byFoe.get(f);
    if (last?.phase === phase) return last.portrait;
    const cells = f.cells.map((c) => {
      const p = cellCentre(c.row, c.col);
      return { x: p.x - f.middle.x, y: p.y - f.middle.y };
    });
    const portrait = this.of(f.def, cells, f.reach, phase);
    this.byFoe.set(f, { phase, portrait });
    return portrait;
  }

  /** Paints every phase now, so that none is painted in the middle of a fight. */
  prepare(f: Foe): void {
    for (let phase = f.phase; phase <= (ENEMIES[f.def]?.phases?.length ?? 0); phase++) this.for(f, phase);
  }
}

/** So that two of a kind do not breathe and blink together. */
export const offsetOf = (id: number): number => ((seedFrom(`foe${id}`) >>> 0) % 1000) / 100;
