// Small canvas helpers shared by the renderer's modules.
import { SERIF } from './palette';

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOut = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
export const easeInOut = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};

/** An offscreen canvas drawn once. `size` is in device pixels; `draw` works with the origin at the centre. */
export function sprite(size: number, draw: (ctx: Ctx, half: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.max(2, Math.ceil(size));
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  draw(ctx, canvas.width / 2);
  return canvas;
}

/** Draws a sprite centred on a point, `size` CSS pixels across. */
export function stamp(ctx: Ctx, image: HTMLCanvasElement, x: number, y: number, size: number): void {
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
}

export function radial(ctx: Ctx, x: number, y: number, r: number, stops: Array<[number, string]>): CanvasGradient {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

export function linear(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Array<[number, string]>): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

export function diamond(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

/** A flame standing on a wick, `size` its width. */
export function flame(ctx: Ctx, x: number, y: number, size: number, lean: number, outer = '#ff7a1c', inner = '#ffe2a0'): void {
  for (const [k, colour] of [[1, outer], [0.62, inner]] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x + lean, y - size * 1.9 * k);
    ctx.quadraticCurveTo(x + size * 0.62 * k, y - size * 0.45 * k, x, y);
    ctx.quadraticCurveTo(x - size * 0.62 * k, y - size * 0.45 * k, x + lean, y - size * 1.9 * k);
    ctx.fill();
  }
}

/** How bright a flame burns now, around 0.82. `n` tells flames apart. */
export const flicker = (time: number, n: number): number => 0.82 + 0.12 * Math.sin(time * 9 + n * 4) + 0.06 * Math.sin(time * 23 + n * 7);

export const font = (px: number, style = ''): string => `${style} ${px}px ${SERIF}`.trim();

/** Letter-spaced text. Drawn a letter at a time because `ctx.letterSpacing` is missing on older phones. */
export function spaced(ctx: Ctx, text: string, x: number, y: number, spacing: number, align: 'left' | 'center' | 'right' = 'center'): void {
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (widths.length - 1);
  let at = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
  ctx.textAlign = 'left';
  [...text].forEach((ch, i) => {
    ctx.fillText(ch, at, y);
    at += widths[i] + spacing;
  });
}
