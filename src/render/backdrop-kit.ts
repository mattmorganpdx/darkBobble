// The still parts of the scene behind the field, painted once per screen size. What is common to every area is here: an
// area paints its own `Scene`.
import { rngOf } from '../core/rng';
import { COLS } from '../sim/types';
import { linear, radial, type Ctx } from './canvas';
import { WALL, type Layout } from './layout';
import { INK } from './palette';

export interface Candle {
  x: number;
  y: number;
  size: number;
  /** The outer flame and the inner, if it does not burn as a candle does. */
  colours?: [outer: string, inner: string];
}

export interface Backdrop {
  image: HTMLCanvasElement;
  /** The carved ceiling. Its bottom edge is row 0's top. */
  ceiling: HTMLCanvasElement;
  ceilingHeight: number;
  fog: HTMLCanvasElement;
  /** Wicks, for the renderer to put flames on. */
  candles: Candle[];
}

/** Where an area paints: the shaft from `left` to `right`, and the height of the ledge the sling stands on. In CSS pixels. */
export interface Room {
  ctx: Ctx;
  l: Layout;
  left: number;
  right: number;
  ledge: number;
}

/** An area's own part of it, painted in this order. */
export interface Scene {
  /** From the top of the screen to the ledge. It is dimmed afterwards, most at the top. */
  wall(room: Room): void;
  /** From the ledge down. The stand the sling turns on is painted over it. */
  altar(room: Room): void;
  /** Whatever burns. Gives back where, and the renderer puts the flames on. */
  lights(room: Room): Candle[];
  /** What the clot hangs from: `unit` pixels to an orb, `width` from `left`, and its bottom edge at `height`. */
  ceiling(ctx: Ctx, unit: number, left: number, width: number, height: number): void;
}

function surface(width: number, height: number, dpr: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return [canvas, ctx];
}

/** Courses of rough stone. `tint` is its colour, 0 to 255, darker and lighter by the block. */
export function masonry(ctx: Ctx, x: number, y: number, w: number, h: number, course: number, tint: [number, number, number], seed: number): void {
  const rng = rngOf({ rng: seed });
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let row = 0; row * course < h; row++) {
    let at = x - rng.float() * course * 2;
    while (at < x + w) {
      const wide = course * (1.3 + rng.float() * 1.4);
      const top = y + row * course;
      const k = 0.65 + rng.float() * 0.6;
      const [r, g, b] = tint.map((c) => Math.round(c * k));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(at + 1, top + 1, wide - 2, course - 2);
      ctx.fillStyle = 'rgba(255,240,215,0.045)';
      ctx.fillRect(at + 1, top + 1, wide - 2, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(at + 1, top + course - 3, wide - 2, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.16)' : 'rgba(255,240,215,0.025)';
        ctx.fillRect(at + rng.float() * wide, top + rng.float() * course, 2 + rng.float() * wide * 0.3, 1 + rng.float() * 2);
      }
      if (rng.chance(0.12)) {
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        let cx = at + wide * rng.float();
        ctx.moveTo(cx, top);
        for (let j = 1; j <= 4; j++) ctx.lineTo((cx += (rng.float() - 0.5) * 9), top + (course * j) / 4);
        ctx.stroke();
      }
      at += wide;
    }
  }
  ctx.restore();
}

/** A pointed arch standing on `base`, `half` wide either side of `x`, springing at `spring`. */
export function archPath(ctx: Ctx, x: number, base: number, spring: number, half: number): void {
  ctx.moveTo(x - half, base);
  ctx.lineTo(x - half, spring);
  ctx.quadraticCurveTo(x - half, spring - half * 1.05, x, spring - half * 1.65);
  ctx.quadraticCurveTo(x + half, spring - half * 1.05, x + half, spring);
  ctx.lineTo(x + half, base);
}

/** The stand the sling turns on. */
function paintStand({ ctx, l, ledge }: Room): void {
  const u = l.unit;
  const mid = l.sling.x;
  ctx.beginPath();
  ctx.moveTo(mid - u * 0.3, l.sling.y + u * 0.5);
  ctx.quadraticCurveTo(mid - u * 0.26, ledge - u * 0.3, mid - u * 0.85, ledge - u * 0.12);
  ctx.lineTo(mid + u * 0.85, ledge - u * 0.12);
  ctx.quadraticCurveTo(mid + u * 0.26, ledge - u * 0.3, mid + u * 0.3, l.sling.y + u * 0.5);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, mid - u * 0.8, 0, mid + u * 0.8, 0, [
    [0, '#20170b'],
    [0.38, '#8f6d38'],
    [0.5, '#4c381a'],
    [1, '#140e07'],
  ]);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#0a0705';
  ctx.stroke();
}

function paintFog(): HTMLCanvasElement {
  const rng = rngOf({ rng: 77 });
  const [canvas, ctx] = surface(512, 256, 1);
  for (let i = 0; i < 46; i++) {
    const r = 30 + rng.float() * 60;
    const x = rng.float() * 512;
    const y = r + rng.float() * (256 - 2 * r);
    // Drawn three times so the texture wraps sideways.
    for (const dx of [-512, 0, 512]) {
      ctx.fillStyle = radial(ctx, x + dx, y, r, [
        [0, 'rgba(150,165,185,0.09)'],
        [1, 'rgba(150,165,185,0)'],
      ]);
      ctx.fillRect(x + dx - r, y - r, 2 * r, 2 * r);
    }
  }
  return canvas;
}

export function paintBackdrop(scene: Scene, l: Layout, dpr: number): Backdrop {
  const [image, ctx] = surface(l.width, l.height, dpr);
  const left = l.field.x - WALL;
  const right = l.field.x + COLS * l.unit + WALL;
  const ledge = l.sling.y + l.unit * 1.12;
  ctx.fillStyle = INK.night;
  ctx.fillRect(0, 0, l.width, l.height);

  const room = { ctx, l, left, right, ledge };
  scene.wall(room);
  ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [
    [0, 'rgba(5,4,7,0.86)'],
    [0.45, 'rgba(5,4,7,0.42)'],
    [1, 'rgba(5,4,7,0.12)'],
  ]);
  ctx.fillRect(left, 0, right - left, ledge);
  scene.altar(room);
  paintStand(room);
  const candles = scene.lights(room);

  // On a wide screen the shaft is a column in the dark.
  if (left > 1) {
    for (const [edge, dir] of [[left, -1], [right, 1]] as const) {
      ctx.fillStyle = linear(ctx, edge, 0, edge + dir * 60, 0, [
        [0, '#1a171b'],
        [0.06, '#0a090b'],
        [1, '#060507'],
      ]);
      ctx.fillRect(dir < 0 ? 0 : edge, 0, dir < 0 ? edge : l.width - edge, l.height);
    }
  }
  const ceilingHeight = l.unit * 7;
  const [ceiling, lid] = surface(l.width, ceilingHeight, dpr);
  scene.ceiling(lid, l.unit, left, right - left, ceilingHeight);
  return { image, ceiling, ceilingHeight, fog: paintFog(), candles };
}
