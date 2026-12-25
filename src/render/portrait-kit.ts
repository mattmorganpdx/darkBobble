// What the portraits of the Gloam are painted with. Units are orb diameters, with the origin at the middle of its cells: a
// dark body on one layer, what glows on it on another, and wicks for live flames.
import type { Point } from '../sim/types';
import { linear, TAU, type Ctx } from './canvas';
import type { LightName } from './sprites';

export interface Wick extends Point {
  size: number;
}
export interface Stage {
  body: Ctx;
  lit: Ctx;
  /** Device pixels per orb diameter. Shadow blurs ignore the scale, so they need it. */
  px: number;
  cells: Point[];
  reach: Point;
  phase: number;
  wicks: Wick[];
}
export type Painter = (s: Stage) => void;
export type Line = Array<[number, number]>;

export const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, turn = 0): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
};

export const along = (ctx: Ctx, points: Line): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

/** Draws on the lit layer with a bloom of its own colour. */
export function glowing(s: Stage, colour: string, blur: number, draw: (ctx: Ctx) => void): void {
  s.lit.save();
  s.lit.fillStyle = s.lit.strokeStyle = colour;
  s.lit.shadowColor = colour;
  s.lit.shadowBlur = blur * s.px;
  draw(s.lit);
  draw(s.lit);
  s.lit.restore();
}

/** Every cell filled and joined to its neighbours, `r` around. */
export function mass(ctx: Ctx, cells: Point[], r: number): void {
  ctx.lineWidth = r * 2;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const a of cells) {
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x, a.y + 0.001);
    for (const b of cells) {
      if (a === b || Math.hypot(a.x - b.x, a.y - b.y) > 1.1) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
  }
  ctx.stroke();
}

/** A run of wax: a thin neck ending in a bead. */
export function drip(ctx: Ctx, x: number, y: number, long: number, wide: number): void {
  ctx.beginPath();
  ctx.moveTo(x - wide, y);
  ctx.bezierCurveTo(x - wide * 0.4, y + long * 0.3, x - wide * 0.5, y + long * 0.7, x - wide * 0.62, y + long);
  ctx.arc(x, y + long, wide * 0.62, Math.PI, 0, true);
  ctx.bezierCurveTo(x + wide * 0.5, y + long * 0.7, x + wide * 0.4, y + long * 0.3, x + wide, y);
  ctx.closePath();
}

/** A candle stub with a lit top. Returns where its wick is. */
export function candle(ctx: Ctx, x: number, foot: number, tall: number, wide: number, lean = 0): Wick {
  const top = foot - tall;
  const tip = x + lean;
  ctx.beginPath();
  ctx.moveTo(x - wide * 0.62, foot);
  ctx.lineTo(tip - wide / 2, top + wide * 0.14);
  ctx.quadraticCurveTo(tip, top - wide * 0.2, tip + wide / 2, top + wide * 0.14);
  ctx.lineTo(x + wide * 0.62, foot);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, tip - wide / 2, 0, tip + wide / 2, 0, [
    [0, '#6b5132'],
    [0.35, '#d9bd88'],
    [1, '#4a3220'],
  ]);
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, top, 0, foot, [
    [0, 'rgba(255,196,110,0.65)'],
    [0.35, 'rgba(120,60,20,0.1)'],
    [1, 'rgba(20,8,8,0.6)'],
  ]);
  ctx.fill();
  ctx.lineWidth = 0.02;
  ctx.strokeStyle = 'rgba(15,8,6,0.8)';
  ctx.stroke();
  return { x: tip, y: top - 0.01, size: wide };
}

/** A lit eye, slanted toward the middle. */
export function eye(ctx: Ctx, x: number, y: number, r: number, slant: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slant);
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(0, -r * 0.75, r, 0);
  ctx.quadraticCurveTo(0, r * 0.95, -r, 0);
  ctx.fill();
  ctx.restore();
}

/** How one enemy looks. */
export interface PortraitArt {
  /** Called once for each phase and screen size. */
  paint: Painter;
  /** Half the width and height it is painted for. Another shape gets the same painting, stretched to it. One cell is 0.5 each way. */
  reach: Point;
  /** The light it gives off, behind it. */
  aura: LightName;
  /** For one that only a part of it can be parried by: which of its cells the gold line goes round, by their place in `Enemy.cells`. All of them, if left out. */
  outline?: number[];
}
