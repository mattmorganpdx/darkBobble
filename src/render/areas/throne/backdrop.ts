// The Throne behind the field: a hall too large for its one light, which falls from somewhere a long way up. On the map: the
// stair, seen from the side, going down past the edge of what the light can reach.
import { COLS } from '../../../sim/types';
import type { Room, Scene } from '../../backdrop-kit';
import { masonry } from '../../backdrop-kit';
import { linear, radial, type Ctx } from '../../canvas';
import type { Chart } from '../theme';

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const mid = (left + right) / 2;
  ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [[0, '#0b0d11'], [0.7, '#0e1116'], [1, '#07080a']]);
  ctx.fillRect(left, 0, right - left, ledge);
  // Pillars, rank behind rank, each narrower and nearer the middle.
  for (const [far, wide, shade] of [[1.5, 0.3, 0.16], [2.2, 0.46, 0.24], [3.1, 0.72, 0.34]]) {
    for (const side of [-1, 1]) {
      const x = mid + side * far * u - (wide * u) / 2;
      const w = wide * u;
      const base = ledge - (3.4 - far) * u * 0.55;
      const lit = `rgba(150,172,194,${shade})`;
      ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [[0, side < 0 ? '#090b0e' : lit], [0.5, `rgba(70,82,96,${shade})`], [1, side < 0 ? lit : '#090b0e']]);
      ctx.fillRect(x, 0, w, base);
      ctx.fillRect(x - w * 0.18, base - u * 0.22, w * 1.36, u * 0.22);
    }
  }
  // The one light, down a shaft in the roof that nobody has found the top of.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [top, foot, a] of [[0.35, 1.9, 0.09], [0.2, 1.1, 0.1], [0.08, 0.4, 0.12]]) {
    ctx.beginPath();
    ctx.moveTo(mid - top * u, 0);
    ctx.lineTo(mid + top * u, 0);
    ctx.lineTo(mid + foot * u, ledge);
    ctx.lineTo(mid - foot * u, ledge);
    ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [[0, `rgba(205,226,247,${a})`], [1, `rgba(205,226,247,${a * 0.35})`]]);
    ctx.fill();
  }
  ctx.fillStyle = radial(ctx, mid, ledge, u * 3.4, [[0, 'rgba(205,226,247,0.26)'], [0.4, 'rgba(150,176,204,0.08)'], [1, 'rgba(150,176,204,0)']]);
  ctx.fillRect(left, ledge - u * 3.4, right - left, u * 3.4);
  ctx.restore();
  // The walls of the shaft the clot hangs in.
  for (const side of [0, 1]) {
    const w = u * 0.5;
    const x = side ? right - w : left;
    masonry(ctx, x, 0, w, ledge, u * 2.4, [30, 34, 40], 61 + side);
    ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [[0, `rgba(0,0,0,${side ? 0.1 : 0.85})`], [1, `rgba(0,0,0,${side ? 0.85 : 0.1})`]]);
    ctx.fillRect(x, 0, w, ledge);
  }
}

/** Broad steps up to where you stand, worn in the middle. */
function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const mid = (left + right) / 2;
  ctx.fillStyle = '#08090c';
  ctx.fillRect(left, ledge, right - left, l.height - ledge);
  for (let i = 0, y = ledge - u * 0.14; y < l.height; i++) {
    const deep = u * (0.3 + i * 0.09);
    ctx.fillStyle = linear(ctx, left, 0, right, 0, [[0, '#0c0e12'], [0.5, i ? '#2c333c' : '#4b5764'], [1, '#0c0e12']]);
    ctx.fillRect(left, y, right - left, deep * 0.5);
    ctx.fillStyle = linear(ctx, left, 0, right, 0, [[0, 'rgba(205,226,247,0)'], [0.5, `rgba(205,226,247,${0.5 / (i + 1)})`], [1, 'rgba(205,226,247,0)']]);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.quadraticCurveTo(mid, y + u * 0.09, right, y);
    ctx.lineTo(right, y + 1.5);
    ctx.quadraticCurveTo(mid, y + u * 0.09 + 1.5, left, y + 1.5);
    ctx.fill();
    y += deep;
  }
}

function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  masonry(ctx, left, 0, w, height, u * 1.7, [34, 38, 45], 67);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [[0, 'rgba(0,0,0,0.92)'], [0.8, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0.1)']]);
  ctx.fillRect(left, 0, w, height);
  ctx.fillStyle = linear(ctx, 0, height - u * 0.3, 0, height, [[0, '#4a5460'], [0.3, '#23282f'], [1, '#0b0d10']]);
  ctx.fillRect(left, height - u * 0.3, w, u * 0.3);
  ctx.fillStyle = 'rgba(205,226,247,0.55)';
  ctx.fillRect(left, height - 1.5, w, 1.5);
  // Rings that lamps hung from.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(159,178,196,0.4)';
  for (let i = 1; i < COLS; i += 2) {
    ctx.beginPath();
    ctx.arc(left + (w * i) / COLS, height - u * 0.36, u * 0.12, 0, Math.PI, true);
    ctx.stroke();
  }
}

/** Nothing burns here. */
export const scene: Scene = { wall, altar, lights: () => [], ceiling };

export function ground({ w, h, door, isSealed, rng }: Chart): string {
  // The stair goes from side to side and down, in flights. Every step is drawn, until the light gives out.
  const flights = 7;
  const tall = h / flights;
  let steps = '';
  let rails = '';
  for (let f = 0; f < flights; f++) {
    const [from, to] = f % 2 ? [w * 0.92, w * 0.08] : [w * 0.08, w * 0.92];
    const n = 15;
    let d = `M${from.toFixed(0)} ${(f * tall).toFixed(0)}`;
    for (let i = 1; i <= n; i++) d += ` H${(from + ((to - from) * i) / n).toFixed(0)} V${((f + i / n) * tall).toFixed(0)}`;
    const a = (0.34 * (1 - f / (flights + 1))).toFixed(2);
    steps += `<path stroke="#a9bccd" stroke-opacity="${a}" d="${d}"/>`;
    rails += `M${from.toFixed(0)} ${(f * tall - 16).toFixed(0)} L${to.toFixed(0)} ${((f + 1) * tall - 16).toFixed(0)} `;
  }
  const pillars = [0.2, 0.4, 0.6, 0.8].map((x) => `M${(x * w - 7).toFixed(0)} 0 V${h.toFixed(0)} M${(x * w + 7).toFixed(0)} 0 V${h.toFixed(0)}`).join(' ');
  const motes = Array.from({ length: 34 }, () => {
    const y = rng.float() ** 1.6 * h;
    return `<circle cx="${(w * (0.5 + (rng.float() - 0.5) * (0.2 + (0.5 * y) / h))).toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.5 + rng.float()).toFixed(1)}"/>`;
  }).join('');
  const glow = isSealed ? 0.34 : 0.07;
  return `
<g fill="none">
  <defs>
    <linearGradient id="throne-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2028"/><stop offset=".5" stop-color="#0d0f13"/><stop offset="1" stop-color="#050608"/></linearGradient>
    <linearGradient id="throne-shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9ebff" stop-opacity=".3"/><stop offset=".85" stop-color="#d9ebff" stop-opacity=".02"/></linearGradient>
    <radialGradient id="throne-seat" gradientUnits="userSpaceOnUse" cx="${door.x}" cy="${door.y}" r="${w * 0.3}"><stop offset="0" stop-color="#d9ab54" stop-opacity="${glow}"/><stop offset="1" stop-color="#6b4a1c" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#throne-deep)"/>
  <path stroke="#8596a8" stroke-opacity=".08" d="${pillars}"/>
  ${steps}
  <path stroke="#8596a8" stroke-opacity=".1" d="${rails}"/>
  <path fill="url(#throne-shaft)" d="M${w * 0.47} 0 H${w * 0.53} L${w * 0.82} ${h} H${w * 0.18} Z"/>
  <g fill="#e4f0fb" fill-opacity=".4">${motes}</g>
  <rect width="${w}" height="${h}" fill="url(#throne-seat)"/>
</g>`;
}
