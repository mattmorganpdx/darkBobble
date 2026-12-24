// The Catacombs behind the field: a close wall of shelves, let run with wax, and a slab to throw from. And on the map: the
// same shelves, cut through, with the ways between them.
import { rngOf } from '../../../core/rng';
import { COLS } from '../../../sim/types';
import { masonry, type Candle, type Room, type Scene } from '../../backdrop-kit';
import { linear, radial, type Ctx } from '../../canvas';
import { candle, drip } from '../../portrait-kit';
import type { Chart } from '../theme';
import { bone, skull, tallow } from './bones';

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  masonry(ctx, left, 0, w, ledge, u * 0.5, [46, 40, 33], 41);
  const rng = rngOf({ rng: 17 });
  // Shelves, three to a row, and the ends of whoever is on them.
  const tall = u * 1.7;
  const bay = w / 3;
  for (let row = 0; ledge - (row + 1) * tall > -tall; row++) {
    const foot = ledge - row * tall - u * 0.28;
    for (let i = -1; i < 4; i++) {
      const x = left + (i + (row % 2 ? 0.5 : 0)) * bay + u * 0.12;
      const wide = bay - u * 0.24;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, foot);
      ctx.lineTo(x, foot - tall * 0.42);
      ctx.quadraticCurveTo(x + wide / 2, foot - tall * 0.98, x + wide, foot - tall * 0.42);
      ctx.lineTo(x + wide, foot);
      ctx.closePath();
      ctx.lineWidth = u * 0.13;
      ctx.strokeStyle = '#4d4334';
      ctx.stroke();
      ctx.fillStyle = '#0b0908';
      ctx.fill();
      ctx.clip();
      // One is left open.
      if (row === 3 && i === 1) {
        ctx.restore();
        continue;
      }
      for (let n = 0; n < 5; n++) {
        const at = x + (n + 0.5) * (wide / 5);
        if (rng.chance(0.55)) skull(ctx, at, foot - u * 0.17, u * 0.17, (rng.float() - 0.5) * 0.7, 0.42);
        else for (let b = 0; b < 3; b++) bone(ctx, at - u * 0.18, foot - u * (0.07 + b * 0.12), at + u * 0.2, foot - u * (0.08 + b * 0.11), u * 0.1, '#5e533f');
      }
      ctx.restore();
    }
    ctx.fillStyle = linear(ctx, 0, foot, 0, foot + u * 0.2, [[0, '#6b5d45'], [1, '#231d17']]);
    ctx.fillRect(left, foot, w, u * 0.16);
    for (let n = 0; n < 7; n++) {
      drip(ctx, left + rng.float() * w, foot + u * 0.08, u * (0.2 + rng.float() * 0.7), u * (0.05 + rng.float() * 0.07));
      ctx.fillStyle = `rgba(205,172,98,${0.2 + rng.float() * 0.25})`;
      ctx.fill();
    }
  }
  // The glass hangs before the middle: soot there, and light only from below and the sides.
  ctx.fillStyle = radial(ctx, left + w / 2, l.field.y + u * 5.4, u * 6.4, [[0, 'rgba(9,7,7,0.86)'], [0.55, 'rgba(9,7,7,0.62)'], [1, 'rgba(9,7,7,0)']]);
  ctx.fillRect(left, 0, w, ledge);
  ctx.fillStyle = radial(ctx, left + w * 0.86, ledge, u * 4.6, [[0, 'rgba(226,166,72,0.26)'], [1, 'rgba(226,166,72,0)']]);
  ctx.fillRect(left, 0, w, ledge);
}

function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  masonry(ctx, left, ledge, w, l.height - ledge, u * 0.62, [40, 34, 28], 6);
  // A row of heads for a frieze.
  const n = 11;
  for (let i = 0; i < n; i++) skull(ctx, left + ((i + 0.5) * w) / n, ledge + u * 0.72, u * 0.27, ((i * 7) % 5) * 0.06 - 0.12, 0.45);
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [[0, 'rgba(6,5,5,0.15)'], [1, 'rgba(6,5,5,0.9)']]);
  ctx.fillRect(left, ledge, w, l.height - ledge);
  ctx.fillStyle = linear(ctx, 0, ledge - u * 0.14, 0, ledge + u * 0.3, [[0, '#75674e'], [0.3, '#3e3529'], [1, '#14100d']]);
  ctx.fillRect(left, ledge - u * 0.14, w, u * 0.44);
  for (const [x, long, wide] of [[0.05, 0.9, 0.16], [0.13, 0.4, 0.12], [0.72, 0.4, 0.12], [0.84, 1.1, 0.17], [0.95, 0.6, 0.14]]) {
    drip(ctx, left + x * w, ledge - u * 0.13, long * u, wide * u);
    ctx.fillStyle = tallow(ctx, ledge - u * 0.3, ledge + u * 1.5);
    ctx.fill();
  }
}

function lights({ ctx, l, left, right, ledge }: Room): Candle[] {
  const u = l.unit;
  const foot = ledge - u * 0.1;
  // Stubs, on whatever was flat.
  skull(ctx, right - u * 0.62, foot - u * 0.24, u * 0.27, 0.1, 0.85);
  skull(ctx, left + u * 0.5, foot - u * 0.22, u * 0.25, -0.15, 0.8);
  ctx.save();
  ctx.translate(0, foot);
  ctx.scale(u, u);
  const spots = [[right / u - 0.62, -0.46, 0.34, 0.26], [right / u - 1.2, 0, 0.3, 0.3], [right / u - 1.62, 0, 0.16, 0.26], [left / u + 0.5, -0.42, 0.26, 0.24], [left / u + 1.02, 0, 0.2, 0.28]];
  const wicks = spots.map(([x, y, tall, wide]) => candle(ctx, x, y, tall, wide));
  ctx.restore();
  return wicks.map(({ x, y, size }) => ({ x: x * u, y: foot + y * u, size: size * u * 0.8 }));
}

function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  masonry(ctx, left, 0, w, height, u * 0.62, [58, 50, 40], 13);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [[0, 'rgba(0,0,0,0.92)'], [0.8, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0.05)']]);
  ctx.fillRect(left, 0, w, height);
  const lip = height - u * 0.4;
  // The underside of the shelf above, stacked to the edge with ends of bones.
  ctx.fillStyle = '#15110e';
  ctx.fillRect(left, lip - u * 0.06, w, u * 0.46);
  const n = COLS * 2;
  for (let i = 0; i < n; i++) for (const row of [0, 1]) {
    const x = left + (w * (i + (row ? 0.5 : 0) + 0.25)) / n;
    const y = lip + u * (0.09 + row * 0.19);
    ctx.beginPath();
    ctx.arc(x, y, u * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = radial(ctx, x - u * 0.03, y - u * 0.04, u * 0.13, [[0, '#cdbb8e'], [0.6, '#81714f'], [1, '#2c241a']]);
    ctx.fill();
  }
  ctx.fillStyle = '#c9a75e';
  ctx.fillRect(left, height - 1.5, w, 1.5);
}

export const scene: Scene = { wall, altar, lights, ceiling };

/** Shelf over shelf to the bottom of the page, the wax that has come down them, and the two at the end. */
export function ground({ w, h, door, isSealed, rng }: Chart): string {
  const n = (x: number): string => x.toFixed(1);
  const rows = 9;
  const tall = h / rows;
  let shelves = '';
  let heads = '';
  let shins = '';
  let wax = '';
  for (let row = 0; row < rows; row++) {
    const foot = (row + 1) * tall - 8;
    const count = 4 + (row % 2);
    const bay = w / count;
    shelves += `M0 ${n(foot)}H${w}M0 ${n(foot + 4)}H${w}`;
    for (let i = 0; i < count; i++) {
      const x = i * bay + 7;
      const wide = bay - 14;
      shelves += `M${n(x)} ${n(foot)}V${n(foot - tall * 0.4)}Q${n(x + wide / 2)} ${n(foot - tall * 0.95)} ${n(x + wide)} ${n(foot - tall * 0.4)}V${n(foot)}`;
      for (let k = 0; k < 4; k++) {
        const at = x + (k + 0.5) * (wide / 4);
        if (rng.chance(0.5)) heads += `M${n(at - 5)} ${n(foot - 7)}a5 5.500 0 1 1 10 0l-2 3v3h-6v-3z`;
        else if (rng.chance(0.7)) shins += `M${n(at - 7)} ${n(foot - 3)}h14M${n(at - 6)} ${n(foot - 7)}h13`;
      }
    }
    for (let k = 0; k < 3; k++) {
      const x = rng.float() * w;
      const long = 10 + rng.float() * 34;
      wax += `M${n(x - 4)} ${n(foot)}q2 ${n(long * 0.6)} 1.500 ${n(long)}a2.500 2.500 0 0 0 5 0q-.500 ${n(-long * 0.4)} 1.500 ${n(-long)}z`;
    }
  }
  const glow = isSealed ? 0.5 : 0.08;
  return `
<g fill="none">
  <defs>
    <linearGradient id="catacombs-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a231b"/><stop offset=".5" stop-color="#191511"/><stop offset="1" stop-color="#0a0807"/></linearGradient>
    <radialGradient id="catacombs-lamp" gradientUnits="userSpaceOnUse" cx="${n(door.x)}" cy="${n(door.y)}" r="${n(w * 0.46)}"><stop offset="0" stop-color="#c98a2a" stop-opacity="${glow}"/><stop offset=".5" stop-color="#6b3a12" stop-opacity="${glow * 0.5}"/><stop offset="1" stop-color="#6b3a12" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#catacombs-deep)"/>
  <path stroke="#a8925c" stroke-opacity=".24" fill="#060504" fill-opacity=".34" d="${shelves}"/>
  <path stroke="#c9b98c" stroke-opacity=".2" stroke-width="2.200" stroke-linecap="round" d="${shins}"/>
  <path fill="#c9b98c" fill-opacity=".2" d="${heads}"/>
  <path fill="#d2ab55" fill-opacity=".17" d="${wax}"/>
  <rect width="${w}" height="${h}" fill="url(#catacombs-lamp)"/>
</g>`;
}
