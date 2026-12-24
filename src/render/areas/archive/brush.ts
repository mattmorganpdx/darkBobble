// What the Archive's paintings are drawn with, besides the kits.
import type { Ctx } from '../../canvas';
import { linear } from '../../canvas';

/** `x, y, x, y, ...` */
export type Trail = number[];

/** A closed outline with no corners, pulled toward each of these in turn. */
export function blob(ctx: Ctx, p: Trail): void {
  const n = p.length;
  ctx.beginPath();
  ctx.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
  for (let i = 0; i < n; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[(i + 2) % n]) / 2, (p[i + 1] + p[(i + 3) % n]) / 2);
  ctx.closePath();
}

/** The same outline, from its right half alone: from the top round to the foot. */
export function twofold(half: Trail): Trail {
  const left: Trail = [];
  for (let i = half.length - 2; i >= 0; i -= 2) left.push(-half[i], half[i + 1]);
  return [...half, ...left];
}

/** Fills what has been traced from light above to dark below, and draws round it. */
export function shade(ctx: Ctx, top: number, foot: number, colours: string[], edge = 0.03): void {
  ctx.fillStyle = linear(ctx, 0, top, 0, foot, colours.map((colour, i) => [i / (colours.length - 1), colour]));
  ctx.fill();
  if (edge === 0) return;
  ctx.lineWidth = edge;
  ctx.strokeStyle = '#060908';
  ctx.stroke();
}

/** Short lines of writing between `x0` and `x1`, `n` of them, `gap` apart. */
export function writing(ctx: Ctx, x0: number, x1: number, y: number, n: number, gap: number, ink: string, width = 0.014): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    ctx.moveTo(x0, y + i * gap);
    ctx.lineTo(x0 + (x1 - x0) * (0.7 + ((i * 7) % 4) * 0.1), y + i * gap);
  }
  ctx.stroke();
}
