// The Gloam's portraits. Each is painted once per screen size and phase, then stamped. Units are orb diameters, with the
// origin at the middle of its cells: a dark body on one layer, what glows on it on another, and wicks for live flames.
import { rngOf, seedFrom } from '../core/rng';
import { ENEMIES } from '../data/enemies';
import { cellCentre, type Point } from '../sim/types';
import { linear, radial, TAU, type Ctx } from './canvas';
import type { Foe } from './foes';
import { alpha } from './palette';
import type { LightName } from './sprites';

export interface Wick extends Point {
  size: number;
}

export interface Portrait {
  /** Width and height of the layers, in orb diameters. */
  width: number;
  height: number;
  body: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  /** The body in plain white, to flash with. */
  flash: HTMLCanvasElement;
  /** A gold line around its cells: it can be parried. */
  ring: HTMLCanvasElement;
  wicks: Wick[];
}

interface Stage {
  body: Ctx;
  lit: Ctx;
  /** Device pixels per orb diameter. Shadow blurs ignore the scale, so they need it. */
  px: number;
  cells: Point[];
  reach: Point;
  phase: number;
  wicks: Wick[];
}
type Painter = (s: Stage) => void;
type Line = Array<[number, number]>;

/** Room around the cells for flames, hoods and drips. */
const MARGIN = 0.75;

const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, turn = 0): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
};

const along = (ctx: Ctx, points: Line): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

/** Draws on the lit layer with a bloom of its own colour. */
function glowing(s: Stage, colour: string, blur: number, draw: (ctx: Ctx) => void): void {
  s.lit.save();
  s.lit.fillStyle = s.lit.strokeStyle = colour;
  s.lit.shadowColor = colour;
  s.lit.shadowBlur = blur * s.px;
  draw(s.lit);
  draw(s.lit);
  s.lit.restore();
}

/** Every cell filled and joined to its neighbours, `r` around. */
function mass(ctx: Ctx, cells: Point[], r: number): void {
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
function drip(ctx: Ctx, x: number, y: number, long: number, wide: number): void {
  ctx.beginPath();
  ctx.moveTo(x - wide, y);
  ctx.bezierCurveTo(x - wide * 0.4, y + long * 0.3, x - wide * 0.5, y + long * 0.7, x - wide * 0.62, y + long);
  ctx.arc(x, y + long, wide * 0.62, Math.PI, 0, true);
  ctx.bezierCurveTo(x + wide * 0.5, y + long * 0.7, x + wide * 0.4, y + long * 0.3, x + wide, y);
  ctx.closePath();
}

/** A candle stub with a lit top. Returns where its wick is. */
function candle(ctx: Ctx, x: number, foot: number, tall: number, wide: number, lean = 0): Wick {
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
function eye(ctx: Ctx, x: number, y: number, r: number, slant: number): void {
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

/** A candle stub that got up. */
const guttering: Painter = (s) => {
  const { body } = s;
  const outline = (): void => {
    body.beginPath();
    body.moveTo(-0.44, 0.46);
    body.bezierCurveTo(-0.52, 0.2, -0.4, 0.1, -0.34, -0.06);
    body.bezierCurveTo(-0.3, -0.2, -0.22, -0.24, 0, -0.23);
    body.bezierCurveTo(0.24, -0.24, 0.3, -0.16, 0.34, -0.04);
    body.bezierCurveTo(0.4, 0.12, 0.52, 0.22, 0.44, 0.46);
    body.bezierCurveTo(0.34, 0.53, 0.28, 0.42, 0.2, 0.46);
    body.bezierCurveTo(0.1, 0.54, 0.02, 0.44, -0.08, 0.47);
    body.bezierCurveTo(-0.2, 0.54, -0.32, 0.42, -0.44, 0.46);
    body.closePath();
  };
  outline();
  body.fillStyle = linear(body, 0, -0.26, 0, 0.5, [
    [0, '#f2c987'],
    [0.16, '#a87a4c'],
    [0.5, '#4b3029'],
    [1, '#1d1216'],
  ]);
  body.fill();
  body.save();
  body.clip();
  for (const [x, y, long, wide] of [[-0.3, -0.06, 0.3, 0.06], [-0.13, -0.24, 0.2, 0.05], [0.26, -0.12, 0.42, 0.07], [0.08, 0.26, 0.16, 0.05]]) {
    drip(body, x, y, long, wide);
    body.fillStyle = 'rgba(240,196,130,0.34)';
    body.fill();
  }
  body.restore();
  // Sockets and a torn mouth.
  body.fillStyle = '#0d0608';
  for (const side of [-1, 1]) {
    oval(body, side * 0.16, 0.06, 0.12, 0.1, side * 0.35);
    body.fill();
  }
  const mouth: Line = [[-0.2, 0.25], [-0.11, 0.29], [-0.05, 0.24], [0.02, 0.3], [0.09, 0.24], [0.15, 0.29], [0.21, 0.24], [0.12, 0.38], [0, 0.4], [-0.12, 0.38]];
  along(body, mouth);
  body.fill();
  outline();
  body.lineWidth = 0.03;
  body.strokeStyle = '#0c0708';
  body.stroke();
  glowing(s, '#ff7a26', 0.12, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * 0.16, 0.07, 0.088, side * -0.42);
  });
  glowing(s, '#ffe3a0', 0.04, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.155, 0.07, 0.026, 0.034);
      ctx.fill();
    }
  });
  glowing(s, alpha('#d8380e', 0.75), 0.08, (ctx) => {
    along(ctx, [[-0.1, 0.33], [0, 0.36], [0.1, 0.33], [0.04, 0.38], [-0.05, 0.38]]);
    ctx.fill();
  });
  s.wicks.push({ x: 0, y: -0.21, size: 0.36 });
};

/** Wax that fell and got up: a puddle with a wick and one eye. */
const spill: Painter = (s) => {
  const { body } = s;
  const outline = (): void => {
    body.beginPath();
    body.moveTo(-0.48, 0.4);
    body.bezierCurveTo(-0.5, 0.24, -0.34, 0.24, -0.27, 0.1);
    body.bezierCurveTo(-0.24, -0.1, -0.2, -0.2, -0.04, -0.2);
    body.bezierCurveTo(0.14, -0.2, 0.17, -0.06, 0.22, 0.08);
    body.bezierCurveTo(0.27, 0.2, 0.36, 0.14, 0.4, 0.26);
    body.bezierCurveTo(0.52, 0.28, 0.5, 0.46, 0.36, 0.45);
    body.bezierCurveTo(0.2, 0.5, 0.1, 0.42, -0.06, 0.47);
    body.bezierCurveTo(-0.24, 0.5, -0.44, 0.5, -0.48, 0.4);
    body.closePath();
  };
  outline();
  body.fillStyle = linear(body, 0, -0.22, 0, 0.48, [
    [0, '#fff0cc'],
    [0.3, '#d3b07a'],
    [0.75, '#7c5638'],
    [1, '#3a2520'],
  ]);
  body.fill();
  body.save();
  body.clip();
  for (const [x, y, long, wide] of [[-0.17, -0.02, 0.26, 0.05], [0.13, 0.06, 0.22, 0.05], [-0.34, 0.24, 0.14, 0.05], [0.32, 0.24, 0.12, 0.04]]) {
    drip(body, x, y, long, wide);
    body.fillStyle = 'rgba(255,240,208,0.45)';
    body.fill();
  }
  body.restore();
  outline();
  body.lineWidth = 0.03;
  body.strokeStyle = '#140b0a';
  body.stroke();
  oval(body, -0.02, 0.06, 0.145, 0.135);
  body.fillStyle = '#12070a';
  body.fill();
  oval(body, -0.02, 0.3, 0.05, 0.035);
  body.fill();
  glowing(s, '#ffb04a', 0.1, (ctx) => {
    oval(ctx, -0.02, 0.065, 0.085, 0.085);
    ctx.fill();
  });
  s.lit.fillStyle = '#2a0c06';
  oval(s.lit, -0.02, 0.07, 0.028, 0.06);
  s.lit.fill();
  s.wicks.push({ x: -0.04, y: -0.19, size: 0.24 });
};

/** A coil of tallow around a round mouth. */
const tallowLeech: Painter = (s) => {
  const { body } = s;
  const coil: Array<Point & { r: number }> = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const a = 2.5 + t * TAU * 1.12;
    const out = 0.355 - 0.05 * t;
    coil.push({ x: Math.cos(a) * out, y: Math.sin(a) * out * 0.96 + 0.01, r: 0.045 + 0.12 * Math.min(1, t * 2.2) });
  }
  for (const [grow, shade] of [[0.03, '#0d0808'], [0, '#a08458']] as const) {
    body.fillStyle = shade;
    for (const c of coil) {
      oval(body, c.x, c.y, c.r + grow, c.r + grow);
      body.fill();
    }
  }
  // Rings of fat, lit from above.
  coil.forEach((c, i) => {
    body.fillStyle = radial(body, c.x - 0.03, c.y - c.r * 0.55, c.r * 1.35, [
      [0, i % 6 < 4 ? 'rgba(255,236,192,0.6)' : 'rgba(70,36,28,0.75)'],
      [1, 'rgba(60,34,26,0)'],
    ]);
    oval(body, c.x, c.y, c.r * 0.96, c.r * 0.96);
    body.fill();
  });
  body.fillStyle = linear(body, 0, -0.5, 0, 0.5, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(20,8,12,0.1)'],
    [1, 'rgba(16,6,10,0.62)'],
  ]);
  body.globalCompositeOperation = 'source-atop';
  body.fillRect(-0.7, -0.7, 1.4, 1.4);
  body.globalCompositeOperation = 'source-over';
  // The head, facing you, all mouth.
  const [hx, hy] = [-0.05, -0.08];
  oval(body, hx, hy, 0.29, 0.28);
  body.fillStyle = radial(body, hx - 0.08, hy - 0.14, 0.42, [
    [0, '#fbe8bd'],
    [0.55, '#c09b66'],
    [1, '#4a3026'],
  ]);
  body.fill();
  body.lineWidth = 0.03;
  body.strokeStyle = '#120a0a';
  body.stroke();
  oval(body, hx, hy, 0.205, 0.2);
  body.fillStyle = '#1a0508';
  body.fill();
  glowing(s, '#d8301a', 0.1, (ctx) => {
    oval(ctx, hx, hy + 0.01, 0.075, 0.075);
    ctx.fill();
  });
  for (const [ring, count, long] of [[0.195, 11, 0.09], [0.115, 7, 0.05]]) {
    body.fillStyle = '#fff3d6';
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + ring * 9;
      const at = (r: number, off: number): [number, number] => [hx + Math.cos(a + off) * r, hy + Math.sin(a + off) * r];
      along(body, [at(ring, -0.2), at(ring - long, 0), at(ring, 0.2)]);
      body.fill();
    }
  }
};

/** Bowed under a veil, hands together. It has been waiting for the service to begin. */
const pewMourner: Painter = (s) => {
  const { body } = s;
  const veil = (): void => {
    body.beginPath();
    body.moveTo(0, -0.5);
    body.bezierCurveTo(0.24, -0.5, 0.31, -0.26, 0.33, -0.08);
    body.bezierCurveTo(0.36, 0.12, 0.5, 0.26, 0.48, 0.48);
    body.quadraticCurveTo(0.36, 0.42, 0.26, 0.5);
    body.quadraticCurveTo(0.12, 0.44, 0, 0.51);
    body.quadraticCurveTo(-0.12, 0.44, -0.26, 0.5);
    body.quadraticCurveTo(-0.36, 0.42, -0.48, 0.48);
    body.bezierCurveTo(-0.5, 0.26, -0.36, 0.12, -0.33, -0.08);
    body.bezierCurveTo(-0.31, -0.26, -0.24, -0.5, 0, -0.5);
    body.closePath();
  };
  veil();
  body.fillStyle = linear(body, -0.45, -0.4, 0.4, 0.5, [
    [0, '#8f8aa6'],
    [0.35, '#4a465c'],
    [1, '#17141f'],
  ]);
  body.fill();
  body.save();
  body.clip();
  body.lineWidth = 0.035;
  for (const side of [-1, 1]) {
    for (const [top, foot, tone] of [[0.24, 0.4, 'rgba(8,6,12,0.65)'], [0.2, 0.26, 'rgba(190,186,214,0.28)'], [0.12, 0.13, 'rgba(8,6,12,0.55)']] as const) {
      body.strokeStyle = tone;
      body.beginPath();
      body.moveTo(side * top, 0.02);
      body.quadraticCurveTo(side * (top + 0.02), 0.26, side * foot, 0.54);
      body.stroke();
    }
  }
  body.restore();
  // The dark under the hood, and a long pale face in it.
  oval(body, 0, -0.1, 0.23, 0.29);
  body.fillStyle = '#07060b';
  body.fill();
  body.lineWidth = 0.025;
  body.strokeStyle = 'rgba(200,196,222,0.55)';
  body.stroke();
  oval(body, 0, -0.06, 0.145, 0.215);
  body.fillStyle = linear(body, 0, -0.26, 0, 0.16, [
    [0, '#3c3740'],
    [0.5, '#bdb3a6'],
    [1, '#6a6168'],
  ]);
  body.fill();
  body.fillStyle = '#08060a';
  for (const side of [-1, 1]) {
    oval(body, side * 0.066, -0.08, 0.05, 0.062, side * 0.4);
    body.fill();
  }
  oval(body, 0, 0.075, 0.03, 0.05);
  body.fill();
  // Praying hands.
  for (const side of [-1, 1]) {
    body.beginPath();
    body.moveTo(0, 0.18);
    body.quadraticCurveTo(side * 0.09, 0.24, side * 0.085, 0.42);
    body.lineTo(0, 0.44);
    body.closePath();
    body.fillStyle = side < 0 ? '#cfc5b6' : '#8d8480';
    body.fill();
    body.lineWidth = 0.018;
    body.strokeStyle = '#17121a';
    body.stroke();
  }
  veil();
  body.lineWidth = 0.03;
  body.strokeStyle = '#09070d';
  body.stroke();
  // It weeps gold.
  glowing(s, '#ffc04a', 0.09, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.066, -0.075, 0.022, 0.026);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(side * 0.066 - 0.013, -0.06);
      ctx.lineTo(side * 0.082, side < 0 ? 0.12 : 0.05);
      ctx.lineTo(side * 0.066 + 0.013, -0.06);
      ctx.fill();
    }
  });
};

/** The gravedigger: a caged lamp for a head, a greatcoat, a spade. Painted for one cell above two. */
const sexton: Painter = (s) => {
  const { body } = s;
  const coat = (): void => {
    body.beginPath();
    body.moveTo(-0.16, -0.26);
    body.bezierCurveTo(-0.5, -0.24, -0.72, -0.08, -0.84, 0.18);
    body.bezierCurveTo(-1.0, 0.42, -1.04, 0.7, -0.92, 0.92);
    body.quadraticCurveTo(-0.7, 0.84, -0.52, 0.96);
    body.quadraticCurveTo(-0.26, 0.86, 0, 0.95);
    body.quadraticCurveTo(0.26, 0.86, 0.52, 0.96);
    body.quadraticCurveTo(0.7, 0.84, 0.92, 0.92);
    body.bezierCurveTo(1.04, 0.7, 1.0, 0.42, 0.84, 0.18);
    body.bezierCurveTo(0.72, -0.08, 0.5, -0.24, 0.16, -0.26);
    body.closePath();
  };
  coat();
  body.fillStyle = linear(body, 0, -0.3, 0, 0.95, [
    [0, '#7a7763'],
    [0.3, '#46483d'],
    [1, '#15171a'],
  ]);
  body.fill();
  body.save();
  body.clip();
  // Folds, and lapels open on a dark shirt of ribs.
  body.lineWidth = 0.05;
  for (const side of [-1, 1]) {
    for (const [x0, x1, tone] of [[0.44, 0.66, 'rgba(5,6,7,0.6)'], [0.5, 0.74, 'rgba(190,186,150,0.16)'], [0.62, 0.9, 'rgba(5,6,7,0.5)']] as const) {
      body.strokeStyle = tone;
      body.beginPath();
      body.moveTo(side * x0, -0.02);
      body.quadraticCurveTo(side * (x0 + 0.04), 0.5, side * x1, 1);
      body.stroke();
    }
  }
  along(body, [[-0.2, -0.26], [0.2, -0.26], [0.13, 0.62], [0, 0.78], [-0.13, 0.62]]);
  body.fillStyle = '#0a090a';
  body.fill();
  body.lineWidth = 0.045;
  body.strokeStyle = '#a99f86';
  for (let i = 0; i < 5; i++) {
    const y = -0.04 + i * 0.13;
    body.beginPath();
    body.moveTo(-0.13 + i * 0.01, y - 0.03);
    body.quadraticCurveTo(0, y + 0.07, 0.13 - i * 0.01, y - 0.03);
    body.stroke();
  }
  for (const side of [-1, 1]) {
    along(body, [[side * 0.18, -0.27], [side * 0.42, -0.1], [side * 0.24, 0.14], [side * 0.3, 0.3], [side * 0.12, 0.66]]);
    body.closePath();
    body.fillStyle = side < 0 ? '#5b5c4c' : '#2f312c';
    body.fill();
  }
  body.restore();
  coat();
  body.lineWidth = 0.035;
  body.strokeStyle = '#0a0a0b';
  body.stroke();

  // The spade, held across.
  body.save();
  body.translate(-0.52, 0.34);
  body.rotate(0.42);
  body.fillStyle = linear(body, -0.04, 0, 0.04, 0, [
    [0, '#3b2a1a'],
    [0.5, '#8c6a42'],
    [1, '#2a1c12'],
  ]);
  body.fillRect(-0.035, -0.66, 0.07, 0.86);
  body.fillRect(-0.13, -0.7, 0.26, 0.07);
  body.beginPath();
  body.moveTo(-0.19, 0.12);
  body.lineTo(0.19, 0.12);
  body.bezierCurveTo(0.21, 0.4, 0.1, 0.52, 0, 0.6);
  body.bezierCurveTo(-0.1, 0.52, -0.21, 0.4, -0.19, 0.12);
  body.closePath();
  body.fillStyle = linear(body, -0.2, 0.1, 0.2, 0.5, [
    [0, '#c3c0b4'],
    [0.45, '#77766f'],
    [1, '#33322f'],
  ]);
  body.fill();
  body.lineWidth = 0.025;
  body.strokeStyle = '#0c0b0b';
  body.stroke();
  body.restore();
  // Bone hands on it, and keys at the hip.
  body.fillStyle = '#c9bd9f';
  for (const [x, y] of [[-0.4, 0.1], [-0.58, 0.44]]) {
    for (let i = 0; i < 4; i++) {
      oval(body, x + i * 0.012, y + i * 0.05 - 0.07, 0.085, 0.027, 0.3);
      body.fill();
    }
  }
  body.lineWidth = 0.03;
  body.strokeStyle = '#b08a48';
  oval(body, 0.56, 0.46, 0.09, 0.09);
  body.stroke();
  for (const [x, long] of [[0.5, 0.2], [0.56, 0.27], [0.63, 0.18]]) {
    along(body, [[x, 0.54], [x, 0.54 + long], [x + 0.05, 0.54 + long], [x + 0.05, 0.49 + long]]);
    body.stroke();
  }

  // The lamp: an iron cage, a hat for a lid, and a skull the light sits in.
  along(body, [[-0.24, -0.78], [0.24, -0.78], [0.29, -0.32], [0.16, -0.22], [-0.16, -0.22], [-0.29, -0.32]]);
  body.closePath();
  body.fillStyle = radial(body, 0, -0.5, 0.36, [
    [0, '#5f7a3a'],
    [0.6, '#243018'],
    [1, '#0b0f0a'],
  ]);
  body.fill();
  glowing(s, '#c9f08a', 0.16, (ctx) => {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, -0.55, 0.165, Math.PI * 0.86, Math.PI * 0.14);
    ctx.lineTo(0.09, -0.36);
    ctx.lineTo(-0.09, -0.36);
    ctx.closePath();
    ctx.fill();
  });
  s.lit.fillStyle = '#0c1206';
  for (const side of [-1, 1]) {
    oval(s.lit, side * 0.07, -0.54, 0.047, 0.056);
    s.lit.fill();
  }
  along(s.lit, [[0, -0.48], [0.022, -0.435], [-0.022, -0.435]]);
  s.lit.fill();
  s.lit.fillRect(-0.045, -0.405, 0.016, 0.05);
  s.lit.fillRect(-0.008, -0.405, 0.016, 0.05);
  s.lit.fillRect(0.029, -0.405, 0.016, 0.05);
  // Bars go over the light, so they are painted on its layer too.
  for (const ctx of [body, s.lit]) {
    ctx.lineWidth = 0.035;
    ctx.strokeStyle = '#17130f';
    for (const x of [-0.25, 0.25]) {
      along(ctx, [[x * 0.94, -0.78], [x * 1.12, -0.32]]);
      ctx.stroke();
    }
    along(ctx, [[-0.29, -0.31], [0.29, -0.31]]);
    ctx.stroke();
  }
  body.beginPath();
  body.moveTo(-0.42, -0.74);
  body.quadraticCurveTo(0, -0.86, 0.42, -0.74);
  body.lineTo(0.24, -0.82);
  body.lineTo(0.17, -1.0);
  body.quadraticCurveTo(0, -1.06, -0.17, -1.0);
  body.lineTo(-0.24, -0.82);
  body.closePath();
  body.fillStyle = linear(body, -0.3, -1, 0.3, -0.7, [
    [0, '#6f6a5e'],
    [0.5, '#2c2a28'],
    [1, '#121113'],
  ]);
  body.fill();
  body.lineWidth = 0.025;
  body.strokeStyle = '#0a0a0b';
  body.stroke();
};

/** Seven cells of wax and what it kept: candles for a crown, hands, and a mouth like a furnace door left open. */
const chandler: Painter = (s) => {
  const { body, phase } = s;
  const rng = rngOf({ rng: 4 });
  // What hangs below is behind the rest.
  for (const [x, y, long, wide] of [[-0.98, 0.7, 0.62, 0.14], [-0.52, 1.1, 0.5, 0.13], [-0.14, 1.2, 0.34, 0.1], [0.3, 1.15, 0.52, 0.14], [0.78, 0.95, 0.5, 0.12], [1.24, 0.3, 0.6, 0.1], [-1.3, 0.3, 0.44, 0.09]]) {
    drip(body, x, y, long + phase * 0.05, wide);
    body.fillStyle = linear(body, 0, y, 0, y + long, [
      [0, '#3d261d'],
      [1, '#b98f5a'],
    ]);
    body.fill();
    body.lineWidth = 0.025;
    body.strokeStyle = '#120a09';
    body.stroke();
  }
  // A crown of candles, the far ones first.
  const candles = (all: number[][]): void => {
    for (const [x, foot, tall, wide, lean] of all) s.wicks.push(candle(body, x, foot, tall, wide, lean));
  };
  candles([
    [-0.8, -0.86, 0.5, 0.15, -0.07],
    [-0.42, -1.06, 0.62, 0.15, -0.05],
    [-0.02, -1.1, 0.5, 0.17, 0],
    [0.4, -1.06, 0.7, 0.14, 0.05],
    [0.78, -0.88, 0.46, 0.16, 0.06],
    [-1.3, -0.2, 0.5, 0.15, -0.08],
    [1.32, -0.2, 0.58, 0.14, 0.08],
  ]);

  // Heaped rather than smooth: each cell is a lump, and smaller ones have set between them.
  const lumps: Array<[number, number, number]> = s.cells.map((c) => [c.x, c.y, 0.5]);
  for (const [x, y, r] of [[-0.95, -0.55, 0.36], [0.98, -0.5, 0.33], [0, -1.02, 0.36], [-1.0, 0.5, 0.36], [1.02, 0.52, 0.34], [0.02, 1.02, 0.36]]) lumps.push([x, y, r]);
  const heap = (grow: number): void => {
    mass(body, s.cells, 0.4 + grow);
    body.beginPath();
    for (const [x, y, r] of lumps) {
      body.moveTo(x + r + grow, y);
      body.arc(x, y, r + grow, 0, TAU);
    }
    body.fill();
  };
  body.strokeStyle = body.fillStyle = '#100909';
  heap(0.03);
  body.strokeStyle = body.fillStyle = linear(body, 0, -1.45, 0, 1.4, [
    [0, '#efc885'],
    [0.25, '#a87c4c'],
    [0.6, '#573729'],
    [1, '#24161a'],
  ]);
  heap(0);
  // `source-atop` keeps what follows on the body. Each lump has its own light and shade, then wax has run over all of it.
  body.globalCompositeOperation = 'source-atop';
  for (const [x, y, r] of lumps) {
    if (x === 0 && y === 0) continue;
    body.fillStyle = radial(body, x - r * 0.15, y - r * 0.35, r * 1.15, [
      [0, 'rgba(255,222,160,0.3)'],
      [0.55, 'rgba(255,222,160,0.04)'],
      [0.8, 'rgba(24,10,10,0.1)'],
      [1, 'rgba(24,10,10,0)'],
    ]);
    oval(body, x, y, r * 1.15, r * 1.15);
    body.fill();
  }
  for (let i = 0; i < 74; i++) {
    const x = (rng.float() - 0.5) * 3;
    const y = -1.4 + rng.float() * 2.1;
    const long = 0.25 + rng.float() * 0.6;
    const pale = i % 3 !== 0;
    const ink = pale ? '255,216,150' : '22,9,10';
    drip(body, x, y, long, 0.035 + rng.float() * 0.065);
    body.fillStyle = linear(body, 0, y, 0, y + long, [
      [0, `rgba(${ink},0)`],
      [1, `rgba(${ink},${pale ? 0.12 + 0.3 * (1 - (y + 1.4) / 2.6) : 0.4})`],
    ]);
    body.fill();
  }
  body.fillStyle = radial(body, 0, 0.25, 1.75, [
    [0, 'rgba(18,7,8,0.62)'],
    [0.42, 'rgba(18,7,8,0.2)'],
    [0.75, 'rgba(18,7,8,0)'],
    [1, 'rgba(10,4,6,0.5)'],
  ]);
  body.fillRect(-2.2, -2.2, 4.4, 4.4);
  body.globalCompositeOperation = 'source-over';

  // Sockets that have run down at their outer corners, under a brow doing the same.
  const socket = (ctx: Ctx, side: number, k: number): void => {
    ctx.beginPath();
    ctx.moveTo(side * (0.42 - 0.27 * k), -0.38);
    ctx.bezierCurveTo(side * 0.24, -0.38 - 0.24 * k, side * (0.42 + 0.3 * k), -0.42 - 0.12 * k, side * (0.42 + 0.27 * k), -0.2);
    ctx.bezierCurveTo(side * (0.42 + 0.27 * k), -0.2 + 0.3 * k, side * (0.42 + 0.1 * k), -0.2 + 0.24 * k, side * (0.42 - 0.02 * k), -0.24 + 0.16 * k);
    ctx.bezierCurveTo(side * (0.42 - 0.16 * k), -0.26 + 0.1 * k, side * (0.42 - 0.27 * k), -0.28, side * (0.42 - 0.27 * k), -0.38);
    ctx.closePath();
  };
  for (const side of [-1, 1]) {
    socket(body, side, 1);
    body.fillStyle = '#0b0506';
    body.fill();
    body.beginPath();
    body.moveTo(side * 0.07, -0.44);
    body.bezierCurveTo(side * 0.16, -0.78, side * 0.66, -0.74, side * 0.84, -0.18);
    body.bezierCurveTo(side * 0.84, -0.02, side * 0.74, -0.04, side * 0.72, -0.16);
    body.bezierCurveTo(side * 0.64, -0.44, side * 0.34, -0.54, side * 0.07, -0.44);
    body.closePath();
    body.fillStyle = linear(body, 0, -0.72, 0, -0.06, [
      [0, '#e9c182'],
      [0.6, '#8a6440'],
      [1, '#5a3b29'],
    ]);
    body.fill();
    body.lineWidth = 0.02;
    body.strokeStyle = 'rgba(16,8,8,0.7)';
    body.stroke();
  }
  // The mouth: a long moan, molten inside and webbed with wax.
  const wide = 0.33 + phase * 0.045;
  const top = -0.02 - phase * 0.02;
  const deep = 0.92 + phase * 0.08;
  const maw = (ctx: Ctx): void => {
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.bezierCurveTo(wide * 0.8, top, wide * 0.9, top + deep * 0.3, wide, top + deep * 0.62);
    ctx.bezierCurveTo(wide * 1.08, top + deep * 0.92, wide * 0.55, top + deep, 0, top + deep);
    ctx.bezierCurveTo(-wide * 0.55, top + deep, -wide * 1.08, top + deep * 0.92, -wide, top + deep * 0.62);
    ctx.bezierCurveTo(-wide * 0.9, top + deep * 0.3, -wide * 0.8, top, 0, top);
    ctx.closePath();
  };
  maw(body);
  body.lineWidth = 0.13;
  body.strokeStyle = linear(body, 0, top, 0, top + deep, [
    [0, '#6b4a31'],
    [1, '#a87a4a'],
  ]);
  body.stroke();
  body.fillStyle = '#0c0405';
  body.fill();
  s.lit.save();
  maw(s.lit);
  s.lit.shadowColor = '#ff6a1c';
  s.lit.shadowBlur = s.px * (0.2 + phase * 0.08);
  s.lit.fillStyle = linear(s.lit, 0, top, 0, top + deep, [
    [0, 'rgba(40,6,6,0.95)'],
    [0.4, '#a3260c'],
    [0.72, '#ff8426'],
    [1, '#ffe9ac'],
  ]);
  s.lit.fill();
  s.lit.shadowBlur = 0;
  s.lit.clip();
  s.lit.fillStyle = '#4a2c20';
  for (const [x, long, w] of [[-0.24, 0.42, 0.05], [-0.1, 0.7, 0.045], [0.04, 0.34, 0.06], [0.15, 1.1, 0.03], [0.26, 0.4, 0.05]]) {
    drip(s.lit, x, top - 0.04, long, w);
    s.lit.fill();
  }
  s.lit.restore();
  // Eyes: two wicks nobody trimmed, and what runs from them.
  glowing(s, '#ff8a2c', 0.16, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.41, -0.27, 0.085 + phase * 0.015, 0.095 + phase * 0.015);
      ctx.fill();
      drip(ctx, side * 0.5, -0.24, 0.3 + phase * 0.12, 0.03);
      ctx.fill();
    }
  });
  glowing(s, '#fff0bc', 0.06, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.405, -0.27, 0.042, 0.052);
      ctx.fill();
    }
  });

  // It splits as it is worn down, and the furnace shows.
  const cracks: Line[] = [
    [[-0.72, 0.1], [-0.9, 0.24], [-0.84, 0.44], [-1.06, 0.62], [-1.02, 0.78]],
    [[0.74, 0.12], [0.86, 0.32], [1.06, 0.36], [1.14, 0.58]],
    [[0.06, -0.62], [-0.02, -0.82], [0.12, -0.94], [0.08, -1.16]],
    [[-0.5, 0.76], [-0.62, 0.9], [-0.56, 1.12]],
    [[-0.62, -0.74], [-0.82, -0.8], [-0.9, -0.98]],
    [[0.5, 0.74], [0.6, 0.94], [0.48, 1.14]],
  ];
  for (const [colour, blur, width] of [['#ff6a1c', 0.12, 0.04], ['#ffd48a', 0.03, 0.014]] as const) {
    glowing(s, colour, blur, (ctx) => {
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.lineWidth = width * (1 + phase * 0.3);
      for (const crack of cracks.slice(0, phase * 3)) {
        along(ctx, crack);
        ctx.stroke();
      }
    });
  }

  // Hands come up out of the wax and hold on to whatever is near.
  for (const side of [-1, 1]) {
    body.save();
    body.translate(side * 1.06, 0.58);
    body.scale(side * 1.05, 1.05);
    body.rotate(0.35);
    for (let i = 0; i < 4; i++) {
      body.beginPath();
      body.ellipse(-0.2 + i * 0.125, 0.2 - Math.abs(i - 1.4) * 0.035, 0.05, 0.22, 0.24 - i * 0.14, 0, TAU);
      body.fillStyle = linear(body, 0, 0, 0, 0.42, [
        [0, '#8c6640'],
        [1, '#f0d09a'],
      ]);
      body.fill();
      body.lineWidth = 0.022;
      body.strokeStyle = '#1a0e0c';
      body.stroke();
    }
    oval(body, 0, 0.02, 0.27, 0.14);
    body.fillStyle = linear(body, 0, -0.14, 0, 0.18, [
      [0, '#5d3f2c'],
      [1, '#c39c66'],
    ]);
    body.fill();
    body.restore();
  }
  // The near candles, standing in their own wax.
  for (const [x, y, r] of [[-0.6, -0.8, 0.2], [0.62, -0.78, 0.2], [0.02, -0.86, 0.2], [-1.1, -0.2, 0.18], [1.1, -0.22, 0.18]]) {
    oval(body, x, y, r, r * 0.34);
    body.fillStyle = '#c79c62';
    body.fill();
  }
  candles([
    [-0.6, -0.78, 0.44, 0.2, -0.04],
    [0.62, -0.76, 0.36, 0.21, 0.04],
    [0.02, -0.84, 0.42, 0.22, 0],
    [-1.1, -0.18, 0.4, 0.18, -0.05],
    [1.1, -0.2, 0.3, 0.2, 0.05],
  ]);
};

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

/** What each is painted for, half its width and height. Another shape gets the same painting, stretched to it. */
const PAINTINGS: Record<string, { paint: Painter; reach: Point }> = {
  guttering: { paint: guttering, reach: { x: 0.5, y: 0.5 } },
  spill: { paint: spill, reach: { x: 0.5, y: 0.5 } },
  'tallow-leech': { paint: tallowLeech, reach: { x: 0.5, y: 0.5 } },
  'pew-mourner': { paint: pewMourner, reach: { x: 0.5, y: 0.5 } },
  sexton: { paint: sexton, reach: { x: 1, y: 0.933 } },
  chandler: { paint: chandler, reach: { x: 1.5, y: 1.366 } },
};

/** The light each gives off, behind it. */
const AURAS: Record<string, LightName> = { guttering: 'warm', spill: 'warm', 'tallow-leech': 'red', 'pew-mourner': 'ash', sexton: 'green', chandler: 'warm' };
export const auraOf = (def: string): LightName => AURAS[def] ?? 'violet';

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
  const known = PAINTINGS[def];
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
  ringCtx.strokeStyle = '#ffd878';
  mass(ringCtx, cells, 0.58);
  ringCtx.globalCompositeOperation = 'destination-out';
  mass(ringCtx, cells, 0.52);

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
