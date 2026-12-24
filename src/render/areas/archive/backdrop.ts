// The Archive behind the field: shelves going back into black water, a reading desk for the sling, two lamps. And the
// Archive on the map: the stacks in section with the water nearly to the top, and the lamp still on at the bottom.
import { rngOf } from '../../../core/rng';
import { COLS } from '../../../sim/types';
import { masonry, type Candle, type Room, type Scene } from '../../backdrop-kit';
import { linear, radial, type Ctx } from '../../canvas';
import { alpha, INK } from '../../palette';
import type { Chart } from '../theme';

const BINDINGS = ['#2c4a40', '#3b3a26', '#24383a', '#4a3626', '#1d3029', '#55503a'];

/** A shelf of books from `x` along `w`, standing on `foot`. `k` is how much of the light reaches it. */
function shelf(ctx: Ctx, x: number, foot: number, w: number, h: number, k: number, rng: ReturnType<typeof rngOf>): void {
  ctx.fillStyle = '#050908';
  ctx.fillRect(x, foot - h, w, h);
  ctx.globalAlpha = k;
  for (let at = x + 1; at < x + w - 2; ) {
    const wide = h * (0.1 + rng.float() * 0.13);
    // Some have been taken out, and some have floated off.
    if (rng.chance(0.2)) at += wide * 1.6;
    if (at + wide > x + w) break;
    const tall = h * (0.6 + rng.float() * 0.28);
    ctx.save();
    ctx.translate(at, foot);
    if (rng.chance(0.14)) ctx.rotate(-0.16);
    ctx.fillStyle = rng.pick(BINDINGS);
    ctx.fillRect(0, -tall, wide - 1, tall);
    ctx.fillStyle = 'rgba(196,232,206,0.16)';
    ctx.fillRect(0, -tall, 1, tall);
    ctx.fillStyle = 'rgba(214,176,96,0.4)';
    ctx.fillRect(1, -tall * 0.82, wide - 3, 1.5);
    ctx.restore();
    at += wide;
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = linear(ctx, 0, foot, 0, foot + h * 0.1, [[0, '#4a4a34'], [1, '#0b0e0b']]);
  ctx.fillRect(x, foot, w, h * 0.1);
}

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const mid = (left + right) / 2;
  const rng = rngOf({ rng: 8 });
  ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [[0, '#0f2a28'], [0.5, '#0a1b1a'], [1, '#050d0c']]);
  ctx.fillRect(left, 0, right - left, ledge);
  // An aisle, narrower and dimmer the further back it goes.
  for (const [out, h, k] of [[1.05, 0.62, 0.3], [2.1, 0.95, 0.55], [3.15, 1.4, 0.95]]) {
    const w = u * (out + 0.02);
    for (const side of [-1, 1]) {
      const x = side < 0 ? left : right - (u * 4.1 - w);
      for (let foot = ledge; foot > -u; foot -= u * h * 1.1) shelf(ctx, x, foot, u * 4.1 - w, u * h, k, rng);
      const edge = side < 0 ? left + u * 4.1 - w : x;
      ctx.fillStyle = linear(ctx, edge, 0, edge - side * u * 0.9, 0, [[0, 'rgba(3,9,8,0.9)'], [1, 'rgba(3,9,8,0)']]);
      ctx.fillRect(side < 0 ? edge - u * 0.9 : edge, 0, u * 0.9, ledge);
    }
  }
  // Light that came down through the water and did not get far.
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, w, a] of [[-2.6, 0.7, 0.1], [-0.7, 1.1, 0.13], [1.5, 0.6, 0.09]]) {
    ctx.fillStyle = linear(ctx, 0, 0, 0, ledge * 0.86, [[0, `rgba(130,220,190,${a})`], [1, 'rgba(130,220,190,0)']]);
    ctx.beginPath();
    ctx.moveTo(mid + x * u, 0);
    ctx.lineTo(mid + (x + w) * u, 0);
    ctx.lineTo(mid + (x + w * 1.7 + 0.8) * u, ledge * 0.86);
    ctx.lineTo(mid + (x + 0.4) * u, ledge * 0.86);
    ctx.fill();
  }
  ctx.fillStyle = radial(ctx, mid, ledge, u * 4.6, [[0, 'rgba(255,205,110,0.13)'], [1, 'rgba(255,205,110,0)']]);
  ctx.fillRect(left, 0, right - left, ledge);
  ctx.globalCompositeOperation = 'source-over';
  // Loose leaves, hanging where they were let go.
  for (let i = 0; i < 11; i++) {
    const size = u * (0.13 + rng.float() * 0.16);
    ctx.save();
    ctx.translate(left + rng.float() * (right - left), ledge * (0.12 + rng.float() * 0.8));
    ctx.rotate(rng.float() * 3);
    ctx.transform(1, 0.3 * rng.float(), 0, 0.5 + 0.5 * rng.float(), 0, 0);
    ctx.fillStyle = `rgba(222,214,180,${0.1 + 0.2 * rng.float()})`;
    ctx.fillRect(-size / 2, -size * 0.7, size, size * 1.4);
    ctx.fillStyle = 'rgba(20,30,24,0.35)';
    for (let k = 0; k < 5; k++) ctx.fillRect(-size * 0.36, size * (k * 0.22 - 0.5), size * 0.7, 1);
    ctx.restore();
  }
}

function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [[0, '#33291a'], [1, '#080a08']]);
  ctx.fillRect(left, ledge, w, l.height - ledge);
  // Its face is card drawers, with brass on them.
  const [wide, tall] = [w / 9, u * 0.62];
  for (let y = ledge + u * 0.44, row = 0; y < l.height; y += tall, row++) {
    for (let i = 0; i < 9; i++) {
      const x = left + i * wide;
      ctx.fillStyle = linear(ctx, 0, y, 0, y + tall, [[0, (i * 5 + row * 3) % 7 ? '#3a2e1c' : '#1a140c'], [1, '#120e08']]);
      ctx.fillRect(x + 2, y + 2, wide - 4, tall - 4);
      ctx.fillStyle = 'rgba(214,176,96,0.34)';
      ctx.fillRect(x + wide * 0.32, y + tall * 0.26, wide * 0.36, 1);
      ctx.fillRect(x + wide * 0.42, y + tall * 0.56, wide * 0.16, tall * 0.1);
    }
  }
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(3,6,5,0.86)']]);
  ctx.fillRect(left, ledge, w, l.height - ledge);
  // The top is baize, in a brass edge.
  ctx.fillStyle = linear(ctx, 0, ledge - u * 0.14, 0, ledge + u * 0.3, [[0, '#2f6a54'], [0.35, '#17382d'], [1, '#07110d']]);
  ctx.fillRect(left, ledge - u * 0.14, w, u * 0.44);
  ctx.fillStyle = linear(ctx, left, 0, right, 0, [[0, alpha(INK.goldDark, 0.3)], [0.5, INK.gold], [1, alpha(INK.goldDark, 0.3)]]);
  ctx.fillRect(left, ledge + u * 0.2, w, 1.5);
}

/** Lamps with a chimney and a green shade, and books they have been stood on. */
function lights({ ctx, l, left, right, ledge }: Room): Candle[] {
  const u = l.unit;
  return [[left + u * 0.62, 2], [right - u * 0.62, 3]].map(([x, books], i) => {
    let foot = ledge - u * 0.08;
    for (let k = 0; k < books; k++) {
      const half = u * (0.5 - k * 0.06);
      ctx.fillStyle = BINDINGS[(k * 2 + i) % 6];
      ctx.fillRect(x - half, foot - u * 0.17, half * 2, u * 0.16);
      ctx.fillStyle = '#b9ad87';
      ctx.fillRect(x + (i ? -half : half - u * 0.05), foot - u * 0.14, u * 0.05, u * 0.1);
      foot -= u * 0.17;
    }
    ctx.fillStyle = linear(ctx, x - u * 0.2, 0, x + u * 0.2, 0, [[0, '#4c3414'], [0.4, '#d8ab58'], [1, '#33220c']]);
    ctx.fillRect(x - u * 0.2, foot - u * 0.09, u * 0.4, u * 0.09);
    ctx.fillRect(x - u * 0.05, foot - u * 0.4, u * 0.1, u * 0.34);
    ctx.fillRect(x - u * 0.12, foot - u * 0.44, u * 0.24, u * 0.09);
    ctx.fillStyle = 'rgba(190,232,206,0.16)';
    ctx.fillRect(x - u * 0.1, foot - u * 0.92, u * 0.2, u * 0.5);
    ctx.beginPath();
    ctx.moveTo(x - u * 0.14, foot - u * 1.08);
    ctx.lineTo(x + u * 0.14, foot - u * 1.08);
    ctx.quadraticCurveTo(x + u * 0.2, foot - u * 0.84, x + u * 0.42, foot - u * 0.74);
    ctx.lineTo(x - u * 0.42, foot - u * 0.74);
    ctx.quadraticCurveTo(x - u * 0.2, foot - u * 0.84, x - u * 0.14, foot - u * 1.08);
    ctx.fillStyle = linear(ctx, 0, foot - u * 1.08, 0, foot - u * 0.74, [[0, '#1c4a39'], [1, '#6fc79c']]);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#07110d';
    ctx.stroke();
    return { x, y: foot - u * 0.44, size: u * 0.15, colours: ['#e8a53c', '#fff2c2'] };
  });
}

/** The floor above: its joists, and the shelf that hangs from it. */
function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  masonry(ctx, left, 0, w, height, u * 0.5, [40, 40, 30], 17);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [[0, 'rgba(0,4,3,0.92)'], [0.8, 'rgba(0,6,5,0.5)'], [1, 'rgba(0,0,0,0)']]);
  ctx.fillRect(left, 0, w, height);
  const lip = height - u * 0.34;
  const rng = rngOf({ rng: 6 });
  shelf(ctx, left, lip, w, u * 1.05, 0.8, rng);
  ctx.fillStyle = linear(ctx, 0, lip, 0, height, [[0, '#6a5a38'], [0.3, '#38301e'], [1, '#0d0f0a']]);
  ctx.fillRect(left, lip, w, u * 0.34);
  ctx.fillStyle = alpha(INK.gold, 0.7);
  ctx.fillRect(left, height - 2, w, 1.5);
  // A card in a brass frame over each place.
  for (let i = 0; i < COLS; i++) {
    const x = left + (w * (i + 0.5)) / COLS;
    ctx.fillStyle = INK.goldDark;
    ctx.fillRect(x - u * 0.17, lip + u * 0.07, u * 0.34, u * 0.18);
    ctx.fillStyle = '#cfc49a';
    ctx.fillRect(x - u * 0.13, lip + u * 0.1, u * 0.26, u * 0.12);
  }
}

export const scene: Scene = { wall, altar, lights, ceiling };

/** The stacks, floor under floor, a well through them, and an eye where the lowest floor should be. */
export function ground({ w, h, door, isSealed, rng }: Chart): string {
  const water = h * 0.085;
  const floors = Array.from({ length: 9 }, (_, i) => h * (0.06 + i * 0.115));
  const books: string[][] = [[], [], []];
  for (const y of floors) {
    for (let x = w * 0.03; x < w * 0.97; ) {
      const wide = 3 + rng.float() * 6;
      if (rng.chance(0.07)) x += 14 + rng.float() * 40;
      const tall = h * (0.03 + rng.float() * 0.03);
      rng.pick(books).push(`M${x.toFixed(1)} ${y.toFixed(1)}v${(-tall).toFixed(1)}h${wide.toFixed(1)}v${tall.toFixed(1)}z`);
      x += wide + 1.2;
    }
  }
  const boards = floors.map((y) => `M0 ${y.toFixed(1)}H${w}M0 ${(y + 4).toFixed(1)}H${w}`).join('');
  const ripple = (y: number, by: number): string => `M0 ${y.toFixed(1)}${` q8 ${-by} 16 0 t16 0`.repeat(Math.ceil(w / 32))}`;
  const leaves = Array.from({ length: 16 }, () => `M${(rng.float() * w).toFixed(0)} ${(water + rng.float() * (h - water)).toFixed(0)}l${(5 + rng.float() * 5).toFixed(1)} ${(rng.float() * 6 - 3).toFixed(1)}l2 8l-8 1z`).join('');
  const glow = isSealed ? 0.6 : 0.1;
  const [ex, ey] = [door.x, door.y];
  const r = w * 0.3;
  const lid = (k: number): string => `M${ex - r} ${ey}Q${ex} ${ey - r * k} ${ex + r} ${ey}Q${ex} ${ey + r * k} ${ex - r} ${ey}Z`;
  return `
<g fill="none">
  <defs>
    <linearGradient id="archive-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26302a"/><stop offset=".09" stop-color="#173430"/><stop offset=".5" stop-color="#0a1a18"/><stop offset="1" stop-color="#030706"/></linearGradient>
    <linearGradient id="archive-murk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc7ac" stop-opacity=".2"/><stop offset=".35" stop-color="#06110f" stop-opacity=".45"/><stop offset="1" stop-color="#030706" stop-opacity=".8"/></linearGradient>
    <radialGradient id="archive-lamp" gradientUnits="userSpaceOnUse" cx="${ex}" cy="${ey}" r="${w * 0.5}"><stop offset="0" stop-color="#ffc85a" stop-opacity="${glow}"/><stop offset=".35" stop-color="#8a6a24" stop-opacity="${glow * 0.45}"/><stop offset="1" stop-color="#2c4a30" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#archive-deep)"/>
  ${books.map((d, i) => `<path fill="${BINDINGS[i]}" fill-opacity=".62" d="${d.join('')}"/>`).join('')}
  <path stroke="#8f8458" stroke-opacity=".4" d="${boards}"/>
  <rect y="${water}" width="${w}" height="${h - water}" fill="url(#archive-murk)"/>
  <path stroke="#a5e6cf" stroke-opacity=".5" d="${ripple(water, 4)}"/>
  <path stroke="#a5e6cf" stroke-opacity=".18" d="${ripple(water + 10, 3)}"/>
  <path fill="#ded6b4" fill-opacity=".17" d="${leaves}"/>
  <rect width="${w}" height="${h}" fill="url(#archive-lamp)"/>
  <path stroke="#d8b45e" stroke-opacity="${glow * 0.6}" stroke-width="1.5" d="${lid(isSealed ? 1 : 0.16)}"/>
  <path stroke="#d8b45e" stroke-opacity="${glow * 0.35}" d="${lid(isSealed ? 1.3 : 0.4)}"/>
</g>`;
}
