// The still parts of the scene, painted once per screen size: the shaft, its arch, the altar and the sling's stand.
import { rngOf } from '../core/rng';
import { COLS } from '../sim/types';
import { diamond, linear, radial, TAU, type Ctx } from './canvas';
import { WALL, type Layout } from './layout';
import { alpha, INK } from './palette';

export interface Candle {
  x: number;
  y: number;
  size: number;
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

function surface(width: number, height: number, dpr: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return [canvas, ctx];
}

function masonry(ctx: Ctx, x: number, y: number, w: number, h: number, course: number, tint: [number, number, number], seed: number): void {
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
function archPath(ctx: Ctx, x: number, base: number, spring: number, half: number): void {
  ctx.moveTo(x - half, base);
  ctx.lineTo(x - half, spring);
  ctx.quadraticCurveTo(x - half, spring - half * 1.05, x, spring - half * 1.65);
  ctx.quadraticCurveTo(x + half, spring - half * 1.05, x + half, spring);
  ctx.lineTo(x + half, base);
}

function paintShaft(ctx: Ctx, l: Layout, left: number, right: number, ledge: number): void {
  const u = l.unit;
  const mid = (left + right) / 2;
  masonry(ctx, left, 0, right - left, ledge, u * 0.74, [31, 29, 35], 11);

  // A tall window a long way back: cold light for the glass to stand against.
  const half = u * 2.55;
  const spring = l.field.y + u * 5.6;
  ctx.save();
  ctx.beginPath();
  archPath(ctx, mid, ledge, spring, half);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, spring - half * 1.6, 0, ledge, [
    [0, '#10131b'],
    [0.45, '#27313f'],
    [0.8, '#1a1f29'],
    [1, '#0c0c11'],
  ]);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = radial(ctx, mid, l.field.y + u * 7, u * 4, [
    [0, 'rgba(150,180,205,0.30)'],
    [0.5, 'rgba(100,130,160,0.12)'],
    [1, 'rgba(60,80,110,0)'],
  ]);
  ctx.fillRect(left, 0, right - left, ledge);
  // Shafts of light from high on the left.
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, w] of [[-1.7, 0.5], [-0.6, 0.9], [0.9, 0.4]]) {
    ctx.fillStyle = linear(ctx, 0, spring - half, 0, ledge, [
      [0, 'rgba(150,180,210,0.13)'],
      [1, 'rgba(150,180,210,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(mid + x * u, spring - half * 1.7);
    ctx.lineTo(mid + (x + w) * u, spring - half * 1.7);
    ctx.lineTo(mid + (x + w * 1.8 + 1.7) * u, ledge);
    ctx.lineTo(mid + (x + 1.3) * u, ledge);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Leaded panes, a few of them missing.
  const pane = u * 0.52;
  const rng = rngOf({ rng: 3 });
  for (let row = 0; row * pane * 0.75 < ledge; row++) {
    for (let col = -6; col <= 6; col++) {
      const x = mid + (col + (row % 2) / 2) * pane;
      const y = ledge - row * pane * 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y - pane * 0.75);
      ctx.lineTo(x + pane / 2, y);
      ctx.lineTo(x, y + pane * 0.75);
      ctx.lineTo(x - pane / 2, y);
      ctx.closePath();
      const k = rng.float();
      ctx.fillStyle = k < 0.07 ? 'rgba(4,4,7,0.6)' : k > 0.86 ? 'rgba(170,200,225,0.07)' : `rgba(8,10,16,${k * 0.22})`;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(7,8,12,0.75)';
      ctx.stroke();
    }
  }
  // Tracery.
  for (const [width, colour] of [[0.2, '#08080c'], [0.1, '#26252d'], [0.025, '#45424c']] as const) {
    ctx.lineWidth = u * width;
    ctx.strokeStyle = colour;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      archPath(ctx, mid + side * half * 0.5, ledge, spring + u * 0.5, half * 0.5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(mid, spring - half * 0.62, half * 0.36, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  for (const [width, colour] of [[u * 0.34, '#08080b'], [u * 0.2, '#2a2830'], [u * 0.05, '#4a4650']] as const) {
    ctx.beginPath();
    archPath(ctx, mid, ledge, spring, half);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  // Columns at the shaft's edges, rounded by shading.
  for (const side of [0, 1]) {
    const w = u * 0.62;
    const x = side ? right - w : left;
    masonry(ctx, x, 0, w, ledge, u * 1.5, [40, 37, 42], 23 + side);
    ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [
      [0, 'rgba(0,0,0,0.75)'],
      [side ? 0.4 : 0.6, 'rgba(0,0,0,0.05)'],
      [1, 'rgba(0,0,0,0.75)'],
    ]);
    ctx.fillRect(x, 0, w, ledge);
  }
}

function paintAltar(ctx: Ctx, l: Layout, left: number, right: number, ledge: number): void {
  const u = l.unit;
  const mid = l.sling.x;
  masonry(ctx, left, ledge, right - left, l.height - ledge, u * 0.9, [30, 26, 27], 5);
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [
    [0, 'rgba(0,0,0,0.1)'],
    [1, 'rgba(4,3,5,0.88)'],
  ]);
  ctx.fillRect(left, ledge, right - left, l.height - ledge);
  // Blind arcade along its face.
  const bay = (right - left) / 7;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    archPath(ctx, left + bay * (i + 0.5), l.height + u, ledge + u * 1.3, bay * 0.36);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(201,164,92,0.13)';
    ctx.stroke();
  }
  // Slab with a tarnished gold edge.
  ctx.fillStyle = linear(ctx, 0, ledge - u * 0.14, 0, ledge + u * 0.3, [
    [0, '#4b444a'],
    [0.3, '#2b272c'],
    [1, '#0f0d10'],
  ]);
  ctx.fillRect(left, ledge - u * 0.14, right - left, u * 0.44);
  const gilt = linear(ctx, left, 0, right, 0, [
    [0, alpha(INK.goldDark, 0.3)],
    [0.5, INK.gold],
    [1, alpha(INK.goldDark, 0.3)],
  ]);
  ctx.fillStyle = gilt;
  ctx.fillRect(left, ledge + u * 0.2, right - left, 1.5);

  // The stand the sling turns on.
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

function paintCandles(ctx: Ctx, l: Layout, left: number, right: number, ledge: number): Candle[] {
  const u = l.unit;
  const foot = ledge - u * 0.1;
  const spots = [
    { x: right - u * 0.5, h: 1.15, w: 0.26 },
    { x: right - u * 0.92, h: 0.66, w: 0.24 },
    { x: right - u * 1.32, h: 0.86, w: 0.2 },
    { x: right - u * 1.68, h: 0.36, w: 0.24 },
    { x: left + u * 0.34, h: 1.25, w: 0.22 },
  ];
  return spots.map(({ x, h, w }) => {
    const top = foot - h * u;
    const half = (w * u) / 2;
    ctx.fillStyle = linear(ctx, x - half, 0, x + half, 0, [
      [0, '#5b4a35'],
      [0.35, '#c4ad86'],
      [1, '#3a2c1d'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - half, foot);
    ctx.lineTo(x - half, top + half * 0.5);
    ctx.quadraticCurveTo(x, top - half * 0.3, x + half, top + half * 0.5);
    ctx.lineTo(x + half, foot);
    ctx.fill();
    // Runs of wax.
    ctx.beginPath();
    ctx.ellipse(x - half * 0.7, top + h * u * 0.35, half * 0.35, h * u * 0.28, 0, 0, TAU);
    ctx.ellipse(x, foot, half * 1.7, half * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = linear(ctx, 0, top, 0, foot, [
      [0, 'rgba(255,190,100,0.35)'],
      [0.4, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.55)'],
    ]);
    ctx.fillRect(x - half, top, half * 2, h * u);
    return { x, y: top - half * 0.2, size: w * u };
  });
}

function paintCeiling(l: Layout, left: number, right: number, dpr: number): [HTMLCanvasElement, number] {
  const u = l.unit;
  const height = u * 7;
  const [canvas, ctx] = surface(l.width, height, dpr);
  const w = right - left;
  masonry(ctx, left, 0, w, height, u * 0.8, [46, 42, 47], 31);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
    [0, 'rgba(0,0,0,0.9)'],
    [0.8, 'rgba(0,0,0,0.45)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, 0, w, height);
  const lip = height - u * 0.34;
  ctx.fillStyle = linear(ctx, 0, lip, 0, height, [
    [0, '#5a5258'],
    [0.25, '#332e34'],
    [1, '#120f12'],
  ]);
  ctx.fillRect(left, lip, w, u * 0.34);
  ctx.fillStyle = INK.goldDark;
  ctx.fillRect(left, lip - 2, w, 1.5);
  ctx.fillStyle = alpha(INK.gold, 0.7);
  ctx.fillRect(left, height - 2, w, 1.5);
  for (let i = 0; i < COLS; i++) {
    diamond(ctx, left + (w * (i + 0.5)) / COLS, lip + u * 0.16, u * 0.08);
    ctx.fillStyle = alpha(INK.gold, 0.8);
    ctx.fill();
  }
  return [canvas, height];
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

export function paintBackdrop(l: Layout, dpr: number): Backdrop {
  const [image, ctx] = surface(l.width, l.height, dpr);
  const left = l.field.x - WALL;
  const right = l.field.x + COLS * l.unit + WALL;
  const ledge = l.sling.y + l.unit * 1.12;
  ctx.fillStyle = INK.night;
  ctx.fillRect(0, 0, l.width, l.height);

  paintShaft(ctx, l, left, right, ledge);
  ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [
    [0, 'rgba(5,4,7,0.86)'],
    [0.45, 'rgba(5,4,7,0.42)'],
    [1, 'rgba(5,4,7,0.12)'],
  ]);
  ctx.fillRect(left, 0, right - left, ledge);
  paintAltar(ctx, l, left, right, ledge);
  const candles = paintCandles(ctx, l, left, right, ledge);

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
  const [ceiling, ceilingHeight] = paintCeiling(l, left, right, dpr);
  return { image, ceiling, ceilingHeight, fog: paintFog(), candles };
}
