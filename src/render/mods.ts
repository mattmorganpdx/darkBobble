// What is laid over an orb that is not ordinary: chains, thorns, burning coal, and the fog that hides one whole.
import { rngOf } from '../core/rng';
import { linear, radial, TAU, type Ctx } from './canvas';

/** Nothing of the humour shows. */
export function drawFogged(ctx: Ctx, r: number): void {
  ctx.fillStyle = radial(ctx, -r * 0.2, -r * 0.3, r * 1.5, [
    [0, '#a3abb5'],
    [0.45, '#5d6570'],
    [1, '#1c2027'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = 'rgba(8,9,12,0.8)';
  ctx.stroke();
}

/** Turned slowly over a fogged orb. Fits inside it at any angle. */
export function drawVeil(ctx: Ctx, r: number): void {
  const rng = rngOf({ rng: 21 });
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, TAU);
  ctx.clip();
  for (let i = 0; i < 13; i++) {
    const a = rng.float() * TAU;
    const out = r * (0.15 + 0.75 * rng.float());
    const size = r * (0.25 + 0.4 * rng.float());
    const [x, y] = [Math.cos(a) * out, Math.sin(a) * out];
    const ink = i % 3 === 2 ? '20,24,32' : '226,234,244';
    ctx.fillStyle = radial(ctx, x, y, size, [
      [0, `rgba(${ink},0.5)`],
      [1, `rgba(${ink},0)`],
    ]);
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }
}

/** Thorns around the rim and a hooked mark at the foot. */
export function drawCurse(ctx: Ctx, r: number): void {
  ctx.fillStyle = radial(ctx, 0, 0, r, [
    [0, 'rgba(30,6,48,0)'],
    [0.62, 'rgba(30,6,48,0.1)'],
    [1, 'rgba(38,6,62,0.88)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a0628';
  ctx.strokeStyle = '#b46cf0';
  ctx.lineWidth = r * 0.045;
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.rotate((i / 9) * TAU + 0.35);
    ctx.beginPath();
    ctx.moveTo(-r * 0.17, -r * 0.93);
    ctx.quadraticCurveTo(-r * 0.02, -r * 0.88, r * 0.1, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.12, -r * 0.84, r * 0.19, -r * 0.91);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.66, r * 0.27, 0, TAU);
  ctx.fillStyle = '#12041c';
  ctx.fill();
  ctx.lineWidth = r * 0.05;
  ctx.stroke();
  // A closed eye, weeping.
  ctx.strokeStyle = '#e9c8ff';
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 0.075;
  ctx.beginPath();
  ctx.arc(0, r * 0.52, r * 0.17, Math.PI * 0.15, Math.PI * 0.85);
  ctx.moveTo(0, r * 0.72);
  ctx.lineTo(0, r * 0.83);
  ctx.stroke();
}

/** An iron chain, fastened. */
export function drawChain(ctx: Ctx, r: number): void {
  const link = (x: number, y: number, turn: number, flat: boolean): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    for (const [width, colour] of [[0.17, '#0b0a0c'], [0.1, '#a7a4a0'], [0.035, '#f0ece2']] as const) {
      ctx.lineWidth = r * width;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      if (flat) {
        ctx.moveTo(-r * 0.13, 0);
        ctx.lineTo(r * 0.13, 0);
      } else ctx.ellipse(0, 0, r * 0.17, r * 0.105, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  };
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.02, 0, TAU);
  ctx.clip();
  ctx.lineCap = 'round';
  // It sags across the foot, so the sigil stays clear of it.
  for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    link(t * r * 0.92, r * (0.62 - 0.56 * t * t), -t * 0.95, i % 2 !== 0);
  }
  ctx.restore();
  // The lock.
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = '#e2ddd2';
  ctx.beginPath();
  ctx.arc(0, r * 0.52, r * 0.12, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = linear(ctx, -r * 0.2, r * 0.5, r * 0.2, r * 0.9, [
    [0, '#dcd7cc'],
    [1, '#56524e'],
  ]);
  ctx.fillRect(-r * 0.2, r * 0.52, r * 0.4, r * 0.36);
  ctx.lineWidth = r * 0.05;
  ctx.strokeStyle = '#0b0a0c';
  ctx.strokeRect(-r * 0.2, r * 0.52, r * 0.4, r * 0.36);
  ctx.fillStyle = '#0b0a0c';
  ctx.fillRect(-r * 0.04, r * 0.62, r * 0.08, r * 0.16);
}

/** A crust of coal around the sigil, split and burning. */
export function drawCoal(ctx: Ctx, r: number): void {
  const plates = 7;
  for (let i = 0; i < plates; i++) {
    const a = (i / plates) * TAU + 0.2;
    const b = a + TAU / plates - 0.13;
    const inner = r * (i % 2 ? 0.6 : 0.68);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.99, a, b);
    ctx.lineTo(Math.cos(b - 0.12) * inner, Math.sin(b - 0.12) * inner);
    ctx.lineTo(Math.cos((a + b) / 2) * inner * 1.12, Math.sin((a + b) / 2) * inner * 1.12);
    ctx.lineTo(Math.cos(a + 0.12) * inner, Math.sin(a + 0.12) * inner);
    ctx.closePath();
    ctx.shadowColor = '#ff7a1c';
    ctx.shadowBlur = r * 0.22;
    ctx.fillStyle = '#1b1213';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = r * 0.055;
    ctx.strokeStyle = '#ffb347';
    ctx.stroke();
  }
}
