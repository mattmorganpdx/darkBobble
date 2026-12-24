// What this area's walls and Gloam are both made of.
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { along, oval, type Line } from '../../portrait-kit';

/** A closed shape through the middles of the lines between these, so that a few points make a soft outline. */
export function soft(ctx: Ctx, points: Line): void {
  const mid = (i: number): [number, number] => {
    const [a, b] = [points[i % points.length], points[(i + 1) % points.length]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  ctx.beginPath();
  ctx.moveTo(...mid(0));
  for (let i = 1; i <= points.length; i++) ctx.quadraticCurveTo(...points[i % points.length], ...mid(i));
  ctx.closePath();
}

/** Fills what has been drawn, and lines it in soot. */
export function inked(ctx: Ctx, fill: string | CanvasGradient, width = 0.03): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = '#0c0908';
  ctx.stroke();
}

/** A skull `r` across the brow either way. `lit` is 0 to 1, for those at the back of a shelf. */
export function skull(ctx: Ctx, x: number, y: number, r: number, turn = 0, lit = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(r, r);
  soft(ctx, [[-0.55, -1], [0.55, -1], [1.1, -0.55], [1.05, 0.25], [0.62, 0.45], [0.56, 1.1], [-0.56, 1.1], [-0.62, 0.45], [-1.05, 0.25], [-1.1, -0.55]]);
  inked(ctx, radial(ctx, -0.25, -0.5, 1.7, [[0, '#efe3c0'], [0.45, '#b7a37a'], [1, '#4a3c2a']]), 0.12);
  ctx.fillStyle = '#0d0907';
  for (const side of [-1, 1]) {
    oval(ctx, side * 0.42, 0, 0.29, 0.31, side * 0.3);
    ctx.fill();
  }
  along(ctx, [[0, 0.24], [0.14, 0.52], [-0.14, 0.52]]);
  ctx.fill();
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = '#1a120c';
  for (const tooth of [-0.28, -0.09, 0.09, 0.28]) {
    along(ctx, [[tooth, 0.7], [tooth, 1.02]]);
    ctx.stroke();
  }
  if (lit < 1) {
    ctx.globalAlpha = 1 - lit;
    ctx.fillStyle = '#0e0b0a';
    oval(ctx, 0, 0, 1.12, 1.12);
    ctx.fill();
  }
  ctx.restore();
}

/** A long bone from one place to another. */
export function bone(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, wide: number, light = '#d9c99e'): void {
  const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const [dx, dy] = [Math.cos(a) * wide * 0.42, Math.sin(a) * wide * 0.42];
  ctx.lineCap = 'round';
  for (const [grown, colour] of [[0.045, '#0c0908'], [0, light]] as const) {
    ctx.lineWidth = wide * 0.62 + grown;
    ctx.strokeStyle = ctx.fillStyle = colour;
    along(ctx, [[x0, y0], [x1, y1]]);
    ctx.stroke();
    for (const [x, y] of [[x0, y0], [x1, y1]]) {
      ctx.beginPath();
      for (const k of [-1, 1]) {
        ctx.moveTo(x + dx * k, y + dy * k);
        ctx.arc(x + dx * k, y + dy * k, wide * 0.46 + grown / 2, 0, TAU);
      }
      ctx.fill();
    }
  }
}

/** Old wax: pale where it is thin, brown where it is deep. */
export const tallow = (ctx: Ctx, top: number, foot: number): CanvasGradient =>
  linear(ctx, 0, top, 0, foot, [[0, '#f0dca0'], [0.3, '#c9a75e'], [0.7, '#6d5330'], [1, '#2a1f16']]);
