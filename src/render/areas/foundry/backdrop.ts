// The Foundry behind the field: a hall of bells that were never sent up, lit from the pit under them, and for a ceiling the
// plate of a press. And the Foundry on the map: one stack from top to bottom, and what runs down through it.
import { COLS } from '../../../sim/types';
import { masonry, type Candle, type Room, type Scene } from '../../backdrop-kit';
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { alpha } from '../../palette';
import type { Chart } from '../theme';

const HOT = '#ff7a26';

/** The outline of a bell `half` wide at the lip, its crown at `top`. As SVG, which the map draws too. */
const bellPath = (x: number, top: number, half: number): string => {
  const at = (dx: number, dy: number): string => `${(x + dx * half).toFixed(1)} ${(top + dy * half).toFixed(1)}`;
  return `M${at(-1, 1.75)} C${at(-0.62, 1.4)} ${at(-0.66, 0.9)} ${at(-0.56, 0.4)} C${at(-0.5, 0.05)} ${at(-0.25, 0)} ${at(0, 0)} C${at(0.25, 0)} ${at(0.5, 0.05)} ${at(0.56, 0.4)} C${at(0.66, 0.9)} ${at(0.62, 1.4)} ${at(1, 1.75)} Z`;
};

function bell(ctx: Ctx, x: number, top: number, half: number, tone: string, rim: number): void {
  // The same curves as `bellPath`.
  const to = (dx: number, dy: number): [number, number] => [x + dx * half, top + dy * half];
  ctx.fillStyle = tone;
  ctx.fillRect(x - half * 0.03, 0, half * 0.06, top + 1);
  ctx.beginPath();
  ctx.moveTo(...to(-1, 1.75));
  ctx.bezierCurveTo(...to(-0.62, 1.4), ...to(-0.66, 0.9), ...to(-0.56, 0.4));
  ctx.bezierCurveTo(...to(-0.5, 0.05), ...to(-0.25, 0), ...to(0, 0));
  ctx.bezierCurveTo(...to(0.25, 0), ...to(0.5, 0.05), ...to(0.56, 0.4));
  ctx.bezierCurveTo(...to(0.66, 0.9), ...to(0.62, 1.4), ...to(1, 1.75));
  ctx.closePath();
  ctx.fill();
  // Lit from under.
  ctx.fillStyle = linear(ctx, 0, top + half * 0.5, 0, top + half * 1.75, [[0, alpha(HOT, 0)], [1, alpha(HOT, rim)]]);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, top + half * 1.75, half, half * 0.13, 0, 0, TAU);
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.lineWidth = Math.max(1, half * 0.04);
  ctx.strokeStyle = alpha('#ffa050', rim * 1.5);
  ctx.stroke();
}

/** Iron plate, `n` rivets along it. */
function plate(ctx: Ctx, x: number, y: number, w: number, h: number, n: number, u: number): void {
  ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [[0, '#4d545c'], [0.18, '#2b3036'], [1, '#0e0f12']]);
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < n; i++) {
    const at = x + (w * (i + 0.5)) / n;
    for (const [dy, r, colour] of [[1, 0.075, '#050506'], [0, 0.06, '#77808a']] as const) {
      ctx.beginPath();
      ctx.arc(at, y + h * 0.5 + dy, u * r, 0, TAU);
      ctx.fillStyle = colour;
      ctx.fill();
    }
  }
}

/** A line of molten metal, `across` or down, with its light around it. */
function runnel(ctx: Ctx, x: number, y: number, w: number, h: number, glow: number): void {
  ctx.save();
  ctx.shadowColor = '#ff5a14';
  ctx.shadowBlur = glow;
  ctx.fillStyle = HOT;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.fillStyle = '#ffdc9a';
  if (w > h) ctx.fillRect(x, y + h * 0.3, w, h * 0.35);
  else ctx.fillRect(x + w * 0.3, y, w * 0.35, h);
}

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  const mid = (left + right) / 2;
  const roof = l.field.y + u * 1.2;
  masonry(ctx, left, 0, w, ledge, u * 0.6, [30, 25, 25], 41);
  ctx.fillStyle = linear(ctx, 0, roof, 0, ledge, [[0, '#0b090b'], [0.5, '#170f0f'], [0.85, '#3a1a10'], [1, '#5a2410']]);
  ctx.fillRect(left, roof, w, ledge - roof);
  // Rank behind rank of them, the near ones at the sides, where the glass does not hang in front.
  for (const [x, top, half, tone, rim] of [
    [-2.9, 3.2, 0.62, '#1c1413', 0.12], [-1.4, 4.6, 0.55, '#1c1413', 0.12], [0.1, 3.9, 0.6, '#1c1413', 0.1], [1.6, 4.9, 0.52, '#1c1413', 0.12], [3, 3.5, 0.62, '#1c1413', 0.12],
    [-2.2, 6.6, 0.95, '#130e0f', 0.2], [2.3, 7.2, 0.9, '#130e0f', 0.2], [-3.5, 8.2, 1.35, '#0c090b', 0.3], [3.7, 7.9, 1.45, '#0c090b', 0.3],
  ] as const) bell(ctx, mid + x * u, l.field.y + top * u, half * u, tone, rim);
  // The pit itself is below the ledge.
  ctx.fillStyle = radial(ctx, mid, ledge + u * 0.6, u * 5, [[0, 'rgba(255,120,40,0.42)'], [0.45, 'rgba(200,60,16,0.16)'], [1, 'rgba(120,30,10,0)']]);
  ctx.fillRect(left, 0, w, ledge);
  plate(ctx, left, roof - u * 0.3, w, u * 0.42, 9, u);
  for (const side of [0, 1]) {
    const wide = u * 0.56;
    const x = side ? right - wide : left;
    ctx.fillStyle = linear(ctx, x, 0, x + wide, 0, [[0, '#0a0a0c'], [side ? 0.35 : 0.65, '#363b42'], [1, '#0a0a0c']]);
    ctx.fillRect(x, 0, wide, ledge);
    for (let y = u; y < ledge; y += u * 1.9) plate(ctx, x, y, wide, u * 0.34, 2, u);
  }
  runnel(ctx, left + u * 0.24, l.field.y + u * 5, u * 0.09, ledge - l.field.y - u * 5, u * 0.5);
}

function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  masonry(ctx, left, ledge, w, l.height - ledge, u * 0.7, [27, 23, 24], 7);
  // The moulds are stacked under the bench, mouth down.
  for (let i = 0; i < 5; i++) bell(ctx, left + (w * (i + 0.5)) / 5, ledge + u * 1.25, w * 0.075, 'rgba(6,5,7,0.8)', 0.08);
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(5,3,4,0.9)']]);
  ctx.fillRect(left, ledge, w, l.height - ledge);
  plate(ctx, left, ledge - u * 0.14, w, u * 0.5, 13, u);
  runnel(ctx, left, ledge + u * 0.38, w, u * 0.075, u * 0.4);
}

/** Crucibles, left on the bench with the metal still alight. */
function lights({ ctx, l, left, right, ledge }: Room): Candle[] {
  const u = l.unit;
  return [[right - u * 0.62, 0.5], [right - u * 1.42, 0.32], [left + u * 0.86, 0.4]].map(([x, half]) => {
    const r = half * u;
    const top = ledge - u * 0.12 - r * 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r, top);
    ctx.quadraticCurveTo(x - r * 0.9, top + r * 1.5, x - r * 0.45, top + r * 1.5);
    ctx.lineTo(x + r * 0.45, top + r * 1.5);
    ctx.quadraticCurveTo(x + r * 0.9, top + r * 1.5, x + r, top);
    ctx.fillStyle = linear(ctx, x - r, 0, x + r, 0, [[0, '#15161a'], [0.35, '#5b636c'], [1, '#0c0d10']]);
    ctx.fill();
    for (const [k, colour] of [[1, '#22262b'], [0.82, HOT], [0.5, '#ffdf9c']] as const) {
      ctx.beginPath();
      ctx.ellipse(x, top, r * k, r * 0.26 * k, 0, 0, TAU);
      ctx.fillStyle = colour;
      ctx.fill();
    }
    return { x, y: top, size: r * 0.9, colours: ['#ff5a14', '#ffc46a'] };
  });
}

/** The press: a plate as wide as the hall, and hot along its foot. */
function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  masonry(ctx, left, 0, w, height, u * 0.7, [33, 29, 30], 13);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [[0, 'rgba(0,0,0,0.9)'], [1, 'rgba(0,0,0,0.35)']]);
  ctx.fillRect(left, 0, w, height);
  // The screws that drive it.
  for (const k of [0.2, 0.8]) {
    const x = left + w * k;
    ctx.fillStyle = linear(ctx, x - u * 0.4, 0, x + u * 0.4, 0, [[0, '#0b0c0e'], [0.35, '#6b747d'], [1, '#0b0c0e']]);
    ctx.fillRect(x - u * 0.4, 0, u * 0.8, height);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (let y = 0; y < height; y += u * 0.26) ctx.fillRect(x - u * 0.4, y, u * 0.8, u * 0.1);
  }
  plate(ctx, left, height - u * 1.02, w, u * 0.5, COLS / 2, u * 1.5);
  plate(ctx, left, height - u * 0.5, w, u * 0.5, COLS * 2, u);
  ctx.fillStyle = linear(ctx, 0, height - u * 0.3, 0, height, [[0, alpha('#ff5a14', 0)], [1, alpha('#ff5a14', 0.5)]]);
  ctx.fillRect(left, height - u * 0.3, w, u * 0.3);
  ctx.fillStyle = '#ffb060';
  ctx.fillRect(left, height - 2, w, 1.5);
}

export const scene: Scene = { wall, altar, lights, ceiling };

/** Bells hung in rows down the stack, the channels that filled them, and the last one round the door. */
export function ground({ w, h, door, isSealed, rng }: Chart): string {
  const n = (v: number): string => v.toFixed(1);
  const rows = [0.17, 0.36, 0.55, 0.73].map((k) => k * h);
  const bells = rows.flatMap((y, i) => Array.from({ length: i % 2 ? 4 : 5 }, (_, k) => {
    const count = i % 2 ? 4 : 5;
    const half = (w / count) * (0.24 + rng.float() * 0.1);
    return { x: (w * (k + 0.5)) / count, top: y + 10 + rng.float() * h * 0.03, half, y };
  }));
  const hung = bells.map(({ x, top, half, y }) => `M${n(x)} ${n(y)} V${n(top)} ${bellPath(x, top, half)}`).join(' ');
  // Down one wall, along a floor, and down the other.
  let run = `M${n(w * 0.5)} 0 V${n(rows[0])}`;
  rows.forEach((_, i) => (run += ` H${n(i % 2 ? w * 0.95 : w * 0.05)} V${n(rows[i + 1] ?? h)}`));
  const half = w * 0.3;
  const glow = isSealed ? 0.6 : 0.1;
  const bricks = Array.from({ length: 60 }, () => {
    const [x, y] = [Math.floor((rng.float() * w) / 22) * 22, Math.floor((rng.float() * h) / 11) * 11];
    return `M${x} ${y} h20 v9 h-20 Z`;
  }).join(' ');
  return `
<g fill="none">
  <defs>
    <linearGradient id="foundry-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17161a"/><stop offset=".55" stop-color="#1b1414"/><stop offset="1" stop-color="#2a120c"/></linearGradient>
    <radialGradient id="foundry-pit" gradientUnits="userSpaceOnUse" cx="${n(door.x)}" cy="${n(door.y)}" r="${n(w * 0.6)}"><stop offset="0" stop-color="#ff6a1c" stop-opacity="${glow}"/><stop offset=".45" stop-color="#8a2408" stop-opacity="${glow * 0.5}"/><stop offset="1" stop-color="#5c1410" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#foundry-deep)"/>
  <path fill="#fff" fill-opacity=".022" d="${bricks}"/>
  <path stroke="#5d8f80" stroke-opacity=".3" fill="#0a0a0b" fill-opacity=".45" d="${hung}"/>
  <path stroke="#4b525a" stroke-opacity=".55" stroke-width="5" d="${rows.map((y) => `M0 ${n(y)} H${w}`).join(' ')}"/>
  <path stroke="#0a0a0b" stroke-width="1.500" stroke-dasharray="1.500 13" stroke-linecap="round" d="${rows.map((y) => `M4 ${n(y)} H${w}`).join(' ')}"/>
  <path stroke="#c23a0c" stroke-opacity=".28" stroke-width="9" stroke-linejoin="round" d="${run}"/>
  <path stroke="#ff8a36" stroke-opacity=".6" stroke-width="2" stroke-linejoin="round" d="${run}"/>
  <rect width="${w}" height="${h}" fill="url(#foundry-pit)"/>
  <path stroke="#c98a4a" stroke-opacity=".55" stroke-width="1.500" fill="#0a0506" fill-opacity=".5" d="${bellPath(door.x, door.y - half * 0.95, half)}"/>
</g>`;
}
