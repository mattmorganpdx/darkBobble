// The Chapel behind the field: a drowned window a long way back, an altar for the sling, candles, and a carved ceiling. And
// the Chapel on the map: the building in section, and the water it went down into.
import { rngOf } from '../../../core/rng';
import { COLS } from '../../../sim/types';
import { archPath, masonry, type Candle, type Room, type Scene } from '../../backdrop-kit';
import { diamond, linear, radial, TAU, type Ctx } from '../../canvas';
import { alpha, INK } from '../../palette';
import type { Chart } from '../theme';

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const mid = (left + right) / 2;
  masonry(ctx, left, 0, right - left, ledge, u * 0.74, [31, 29, 35], 11);

  // A tall window a long way back: cold light for the glass to stand against.
  const half = u * 2.55;
  const spring = l.field.y + u * 5.6;
  ctx.save();
  ctx.beginPath();
  archPath(ctx, mid, ledge, spring, half);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, spring - half * 1.6, 0, ledge, [
    [0, '#10131b'],
    [0.45, '#27313f'],
    [0.8, '#1a1f29'],
    [1, '#0c0c11'],
  ]);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = radial(ctx, mid, l.field.y + u * 7, u * 4, [
    [0, 'rgba(150,180,205,0.30)'],
    [0.5, 'rgba(100,130,160,0.12)'],
    [1, 'rgba(60,80,110,0)'],
  ]);
  ctx.fillRect(left, 0, right - left, ledge);
  // Shafts of light from high on the left.
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, w] of [[-1.7, 0.5], [-0.6, 0.9], [0.9, 0.4]]) {
    ctx.fillStyle = linear(ctx, 0, spring - half, 0, ledge, [
      [0, 'rgba(150,180,210,0.13)'],
      [1, 'rgba(150,180,210,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(mid + x * u, spring - half * 1.7);
    ctx.lineTo(mid + (x + w) * u, spring - half * 1.7);
    ctx.lineTo(mid + (x + w * 1.8 + 1.7) * u, ledge);
    ctx.lineTo(mid + (x + 1.3) * u, ledge);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Leaded panes, a few of them missing.
  const pane = u * 0.52;
  const rng = rngOf({ rng: 3 });
  for (let row = 0; row * pane * 0.75 < ledge; row++) {
    for (let col = -6; col <= 6; col++) {
      const x = mid + (col + (row % 2) / 2) * pane;
      const y = ledge - row * pane * 0.75;
      ctx.beginPath();
      ctx.moveTo(x, y - pane * 0.75);
      ctx.lineTo(x + pane / 2, y);
      ctx.lineTo(x, y + pane * 0.75);
      ctx.lineTo(x - pane / 2, y);
      ctx.closePath();
      const k = rng.float();
      ctx.fillStyle = k < 0.07 ? 'rgba(4,4,7,0.6)' : k > 0.86 ? 'rgba(170,200,225,0.07)' : `rgba(8,10,16,${k * 0.22})`;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(7,8,12,0.75)';
      ctx.stroke();
    }
  }
  // Tracery.
  for (const [width, colour] of [[0.2, '#08080c'], [0.1, '#26252d'], [0.025, '#45424c']] as const) {
    ctx.lineWidth = u * width;
    ctx.strokeStyle = colour;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      archPath(ctx, mid + side * half * 0.5, ledge, spring + u * 0.5, half * 0.5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(mid, spring - half * 0.62, half * 0.36, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  for (const [width, colour] of [[u * 0.34, '#08080b'], [u * 0.2, '#2a2830'], [u * 0.05, '#4a4650']] as const) {
    ctx.beginPath();
    archPath(ctx, mid, ledge, spring, half);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  // Columns at the shaft's edges, rounded by shading.
  for (const side of [0, 1]) {
    const w = u * 0.62;
    const x = side ? right - w : left;
    masonry(ctx, x, 0, w, ledge, u * 1.5, [40, 37, 42], 23 + side);
    ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [
      [0, 'rgba(0,0,0,0.75)'],
      [side ? 0.4 : 0.6, 'rgba(0,0,0,0.05)'],
      [1, 'rgba(0,0,0,0.75)'],
    ]);
    ctx.fillRect(x, 0, w, ledge);
  }
}

function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  masonry(ctx, left, ledge, right - left, l.height - ledge, u * 0.9, [30, 26, 27], 5);
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [
    [0, 'rgba(0,0,0,0.1)'],
    [1, 'rgba(4,3,5,0.88)'],
  ]);
  ctx.fillRect(left, ledge, right - left, l.height - ledge);
  // Blind arcade along its face.
  const bay = (right - left) / 7;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    archPath(ctx, left + bay * (i + 0.5), l.height + u, ledge + u * 1.3, bay * 0.36);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(201,164,92,0.13)';
    ctx.stroke();
  }
  // Slab with a tarnished gold edge.
  ctx.fillStyle = linear(ctx, 0, ledge - u * 0.14, 0, ledge + u * 0.3, [
    [0, '#4b444a'],
    [0.3, '#2b272c'],
    [1, '#0f0d10'],
  ]);
  ctx.fillRect(left, ledge - u * 0.14, right - left, u * 0.44);
  const gilt = linear(ctx, left, 0, right, 0, [
    [0, alpha(INK.goldDark, 0.3)],
    [0.5, INK.gold],
    [1, alpha(INK.goldDark, 0.3)],
  ]);
  ctx.fillStyle = gilt;
  ctx.fillRect(left, ledge + u * 0.2, right - left, 1.5);
}

function lights({ ctx, l, left, right, ledge }: Room): Candle[] {
  const u = l.unit;
  const foot = ledge - u * 0.1;
  const spots = [
    { x: right - u * 0.5, h: 1.15, w: 0.26 },
    { x: right - u * 0.92, h: 0.66, w: 0.24 },
    { x: right - u * 1.32, h: 0.86, w: 0.2 },
    { x: right - u * 1.68, h: 0.36, w: 0.24 },
    { x: left + u * 0.34, h: 1.25, w: 0.22 },
  ];
  return spots.map(({ x, h, w }) => {
    const top = foot - h * u;
    const half = (w * u) / 2;
    ctx.fillStyle = linear(ctx, x - half, 0, x + half, 0, [
      [0, '#5b4a35'],
      [0.35, '#c4ad86'],
      [1, '#3a2c1d'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - half, foot);
    ctx.lineTo(x - half, top + half * 0.5);
    ctx.quadraticCurveTo(x, top - half * 0.3, x + half, top + half * 0.5);
    ctx.lineTo(x + half, foot);
    ctx.fill();
    // Runs of wax.
    ctx.beginPath();
    ctx.ellipse(x - half * 0.7, top + h * u * 0.35, half * 0.35, h * u * 0.28, 0, 0, TAU);
    ctx.ellipse(x, foot, half * 1.7, half * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = linear(ctx, 0, top, 0, foot, [
      [0, 'rgba(255,190,100,0.35)'],
      [0.4, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.55)'],
    ]);
    ctx.fillRect(x - half, top, half * 2, h * u);
    return { x, y: top - half * 0.2, size: w * u };
  });
}

function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  masonry(ctx, left, 0, w, height, u * 0.8, [46, 42, 47], 31);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
    [0, 'rgba(0,0,0,0.9)'],
    [0.8, 'rgba(0,0,0,0.45)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, 0, w, height);
  const lip = height - u * 0.34;
  ctx.fillStyle = linear(ctx, 0, lip, 0, height, [
    [0, '#5a5258'],
    [0.25, '#332e34'],
    [1, '#120f12'],
  ]);
  ctx.fillRect(left, lip, w, u * 0.34);
  ctx.fillStyle = INK.goldDark;
  ctx.fillRect(left, lip - 2, w, 1.5);
  ctx.fillStyle = alpha(INK.gold, 0.7);
  ctx.fillRect(left, height - 2, w, 1.5);
  for (let i = 0; i < COLS; i++) {
    diamond(ctx, left + (w * (i + 0.5)) / COLS, lip + u * 0.16, u * 0.08);
    ctx.fillStyle = alpha(INK.gold, 0.8);
    ctx.fill();
  }
}

export const scene: Scene = { wall, altar, lights, ceiling };

/** The rock, the drowned chapel cut through the middle, and the light under the last door. */
export function ground({ w, h, door, isSealed, rng }: Chart): string {
  const jitter = (by: number): number => (rng.float() - 0.5) * by;
  // The building, in section: a pointed roof, storeys on pillars, and the water it went down into.
  const left = w * 0.045;
  const right = w - left;
  const storeys = [0.2, 0.4, 0.6, 0.8].map((k) => k * h);
  const arch = (x: number, top: number, base: number, half: number): string =>
    `M${x - half} ${base} V${top + half * 1.3} Q${x - half} ${top + half * 0.35} ${x} ${top} Q${x + half} ${top + half * 0.35} ${x + half} ${top + half * 1.3} V${base}`;
  const bays = storeys
    .map((y, i) => {
      const n = i % 2 === 0 ? 4 : 3;
      const bay = (right - left) / n;
      return Array.from({ length: n }, (_, k) => arch(left + bay * (k + 0.5), y + 8, y + h * 0.2, bay * 0.4)).join(' ');
    })
    .join(' ');
  const cracks = Array.from({ length: 9 }, () => {
    let x = rng.float() * w;
    let y = rng.float() * h;
    let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
    for (let i = 0; i < 5; i++) d += ` L${(x += jitter(34)).toFixed(0)} ${(y += rng.float() * 22).toFixed(0)}`;
    return d;
  }).join(' ');
  const water = h * 0.445;
  const ripple = (y: number, by: number): string => {
    let d = `M0 ${y.toFixed(1)}`;
    for (let x = 0; x < w; x += 28) d += ` q7 ${-by} 14 0 t14 0`;
    return d;
  };
  const glow = isSealed ? 0.5 : 0.08;
  return `
<g fill="none">
  <defs>
    <linearGradient id="chapel-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211d22"/><stop offset=".42" stop-color="#18171e"/><stop offset=".46" stop-color="#101a24"/><stop offset="1" stop-color="#07080c"/></linearGradient>
    <linearGradient id="chapel-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f93b0" stop-opacity=".26"/><stop offset="1" stop-color="#1c3446" stop-opacity="0"/></linearGradient>
    <radialGradient id="chapel-maw" gradientUnits="userSpaceOnUse" cx="${door.x}" cy="${door.y}" r="${w * 0.46}"><stop offset="0" stop-color="#b3301a" stop-opacity="${glow}"/><stop offset=".5" stop-color="#5c1410" stop-opacity="${glow * 0.5}"/><stop offset="1" stop-color="#5c1410" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#chapel-deep)"/>
  <path stroke="#8a744a" stroke-opacity=".17" fill="#050407" fill-opacity=".3" d="${bays}"/>
  <path stroke="#8a744a" stroke-opacity=".32" stroke-width="1.3" d="M${left} ${h} V${h * 0.17} L${w / 2} ${-h * 0.03} L${right} ${h * 0.17} V${h} ${storeys.map((y) => `M${left} ${y} H${right} M${left} ${y + 5} H${right}`).join(' ')}"/>
  <path stroke="#000" stroke-opacity=".45" d="${cracks}"/>
  <rect y="${water}" width="${w}" height="${h * 0.34}" fill="url(#chapel-sheen)"/>
  <path stroke="#8fc3da" stroke-opacity=".42" d="${ripple(water, 4)}"/>
  <path stroke="#8fc3da" stroke-opacity=".16" d="${ripple(water + 9, 3)} ${ripple(water + 22, 2)}"/>
  <rect width="${w}" height="${h}" fill="url(#chapel-maw)"/>
</g>`;
}
