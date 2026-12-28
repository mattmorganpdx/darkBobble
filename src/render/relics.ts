// What can be cut loose and kept. Each is drawn centred on the origin, `r` its radius.
import type { RelicKind } from '../sim/types';
import { diamond, linear, radial, TAU, type Ctx } from './canvas';
import { alpha, INK } from './palette';

const LIGHT: Record<RelicKind, string> = { motes: '#ffe9b0', chest: '#ffb35c', key: '#ffe08a', lever: '#d0b48a', phial: '#ffc27a', remnant: '#c4fff0' };

const FLASK = new Path2D('M-3 -12 V-5 C-12 0 -10 12 0 12 C10 12 12 0 3 -5 V-12 Z M-4.5 -13.5 H4.5');
const OIL = new Path2D('M-9 1 H9 C9.5 7 6 11 0 11 C-6 11 -9.5 7 -9 1 Z');

function bronze(ctx: Ctx, r: number): CanvasGradient {
  return linear(ctx, -r, -r, r, r, [
    [0, INK.goldBright],
    [0.45, INK.gold],
    [1, INK.goldDark],
  ]);
}

function glyph(ctx: Ctx, kind: RelicKind, r: number): void {
  const edge = (): void => {
    ctx.lineWidth = r * 0.06;
    ctx.strokeStyle = '#150d07';
    ctx.stroke();
  };
  switch (kind) {
    case 'motes':
      ctx.shadowColor = LIGHT.motes;
      ctx.shadowBlur = r * 0.35;
      ctx.fillStyle = LIGHT.motes;
      for (const [x, y, s] of [[0, 0.02, 0.34], [-0.4, 0.3, 0.13], [0.42, 0.22, 0.15], [0.3, -0.4, 0.13], [-0.36, -0.32, 0.16]]) {
        diamond(ctx, x * r, y * r, s * r);
        ctx.fill();
      }
      return;
    case 'chest': {
      ctx.fillStyle = linear(ctx, 0, -r * 0.4, 0, r * 0.45, [
        [0, '#a8713a'],
        [1, '#3f2412'],
      ]);
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.42);
      ctx.lineTo(-r * 0.52, -r * 0.08);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.44, 0, -r * 0.44);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.44, r * 0.52, -r * 0.08);
      ctx.lineTo(r * 0.52, r * 0.42);
      ctx.closePath();
      ctx.fill();
      edge();
      ctx.fillStyle = INK.goldBright;
      ctx.fillRect(-r * 0.52, -r * 0.1, r * 1.04, r * 0.1);
      for (const x of [-0.36, 0.26]) ctx.fillRect(r * x, -r * 0.4, r * 0.1, r * 0.82);
      ctx.shadowColor = LIGHT.chest;
      ctx.shadowBlur = r * 0.4;
      ctx.fillStyle = '#fff0c4';
      ctx.fillRect(-r * 0.1, -r * 0.14, r * 0.2, r * 0.26);
      return;
    }
    case 'key':
      ctx.shadowColor = LIGHT.key;
      ctx.shadowBlur = r * 0.3;
      ctx.strokeStyle = LIGHT.key;
      ctx.lineCap = 'round';
      ctx.rotate(0.6);
      ctx.lineWidth = r * 0.15;
      ctx.beginPath();
      ctx.arc(0, -r * 0.3, r * 0.2, 0, TAU);
      ctx.moveTo(0, -r * 0.08);
      ctx.lineTo(0, r * 0.52);
      ctx.moveTo(0, r * 0.5);
      ctx.lineTo(r * 0.24, r * 0.5);
      ctx.moveTo(0, r * 0.24);
      ctx.lineTo(r * 0.19, r * 0.24);
      ctx.stroke();
      return;
    case 'lever':
      ctx.lineCap = 'round';
      ctx.fillStyle = '#8a8174';
      ctx.fillRect(-r * 0.45, r * 0.22, r * 0.9, r * 0.24);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.26);
      ctx.lineTo(r * 0.3, -r * 0.36);
      ctx.lineWidth = r * 0.17;
      ctx.strokeStyle = '#d8cfc0';
      ctx.stroke();
      ctx.shadowColor = '#ff8a4a';
      ctx.shadowBlur = r * 0.3;
      ctx.fillStyle = '#ff9a5a';
      ctx.beginPath();
      ctx.arc(r * 0.32, -r * 0.42, r * 0.17, 0, TAU);
      ctx.fill();
      return;
    case 'phial':
      // As it is on its button, with the oil lit.
      ctx.scale(r * 0.041, r * 0.041);
      ctx.translate(0, 0.5);
      ctx.shadowColor = LIGHT.phial;
      ctx.shadowBlur = r * 0.4;
      ctx.fillStyle = '#ff9a3c';
      ctx.fill(OIL);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff0d0';
      ctx.stroke(FLASK);
      return;
    case 'remnant':
      return;
  }
}

/** Clear glass with nothing in it. The renderer keeps a flame there: your own motes, waiting. */
function drawRemnant(ctx: Ctx, r: number): void {
  ctx.fillStyle = radial(ctx, 0, r * 0.2, r, [
    [0, 'rgba(120,235,215,0.5)'],
    [0.5, 'rgba(24,74,80,0.75)'],
    [1, 'rgba(4,14,20,0.95)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, TAU);
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = '#d6fff5';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = r * 0.1;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, Math.PI * 1.08, Math.PI * 1.4);
  ctx.stroke();
}

/** A bronze reliquary with its treasure inside. */
export function drawRelic(ctx: Ctx, r: number, kind: RelicKind): void {
  if (kind === 'remnant') return drawRemnant(ctx, r);
  const light = LIGHT[kind];
  ctx.fillStyle = radial(ctx, 0, 0, r, [
    [0, alpha(light, 0.45)],
    [0.55, '#2e210f'],
    [1, '#0d0906'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, TAU);
  ctx.fill();
  ctx.save();
  glyph(ctx, kind, r);
  ctx.restore();
  ctx.lineWidth = r * 0.13;
  ctx.strokeStyle = bronze(ctx, r);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    diamond(ctx, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.14);
    ctx.fillStyle = INK.goldBright;
    ctx.fill();
    ctx.lineWidth = r * 0.04;
    ctx.strokeStyle = '#1a1208';
    ctx.stroke();
  }
}
