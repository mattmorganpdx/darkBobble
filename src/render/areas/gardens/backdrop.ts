// The Moth Gardens behind the field: a glasshouse with no sun over it, and what still grows in it, all leaning one way. And
// the Gardens on the map: the beds from above, in their walls.
import { rngOf } from '../../../core/rng';
import { COLS } from '../../../sim/types';
import { archPath, masonry, type Candle, type Room, type Scene } from '../../backdrop-kit';
import { linear, radial, TAU, type Ctx } from '../../canvas';
import type { Chart } from '../theme';

type Rng = ReturnType<typeof rngOf>;

/** A leaf from its stalk to its point. */
function leaf(ctx: Ctx, x: number, y: number, long: number, turn: number, colour: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(long * 0.45, -long * 0.42, long, 0);
  ctx.quadraticCurveTo(long * 0.45, long * 0.3, 0, 0);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

/** One at rest on the wall, wings flat. */
function moth(ctx: Ctx, x: number, y: number, size: number, turn: number, colour: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(0, -size * 0.3);
    ctx.quadraticCurveTo(side * size * 0.8, -size * 0.7, side * size, size * 0.1);
    ctx.quadraticCurveTo(side * size * 0.5, size * 0.75, 0, size * 0.35);
  }
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

/** A stem from the ground up, bent toward where the light was, with leaves and a head of seed. */
function stem(ctx: Ctx, rng: Rng, x: number, foot: number, tall: number, u: number, tone: string, rim: string): void {
  const lean = tall * (0.16 + rng.float() * 0.12);
  const at = (t: number): [number, number] => [x + lean * t * t, foot - tall * t];
  for (const [width, colour, off] of [[0.09, tone, 0], [0.02, rim, 0.035]] as const) {
    ctx.lineWidth = u * width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) ctx.lineTo(at(i / 14)[0] + off * u, at(i / 14)[1]);
    ctx.stroke();
  }
  for (let i = 2; i < 10; i++) {
    const [lx, ly] = at(i / 11);
    leaf(ctx, lx, ly, u * (0.75 - i * 0.045), i % 2 ? -0.5 - rng.float() * 0.3 : Math.PI + 0.5 + rng.float() * 0.3, i % 2 ? rim : tone);
  }
  const [hx, hy] = at(1);
  ctx.lineWidth = u * 0.025;
  ctx.strokeStyle = rim;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + 0.35 + (i - 4) * 0.26;
    const [ex, ey] = [hx + Math.cos(a) * u * 0.55, hy + Math.sin(a) * u * 0.55];
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, u * 0.055, 0, TAU);
    ctx.fillStyle = rim;
    ctx.fill();
  }
}

/** Ivy over an edge: leaves in heaps, darker behind. */
function ivy(ctx: Ctx, rng: Rng, count: number, u: number, at: () => [number, number], tones: string[]): void {
  for (let i = 0; i < count; i++) {
    const [x, y] = at();
    leaf(ctx, x, y, u * (0.2 + rng.float() * 0.2), rng.float() * TAU, tones[Math.min(tones.length - 1, Math.floor((i / count) * tones.length + rng.float()))]);
  }
}

function wall({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  const mid = (left + right) / 2;
  const rng = rngOf({ rng: 14 });
  ctx.fillStyle = linear(ctx, 0, 0, 0, ledge, [[0, '#17111f'], [0.45, '#2c2140'], [0.8, '#33304a'], [1, '#1d2426']]);
  ctx.fillRect(left, 0, w, ledge);
  // What light there is comes from the right, and from nothing in particular.
  ctx.fillStyle = radial(ctx, right - u, l.field.y + u * 5.5, u * 6.5, [[0, 'rgba(190,160,220,.3)'], [0.5, 'rgba(130,100,170,.12)'], [1, 'rgba(90,60,130,0)']]);
  ctx.fillRect(left, 0, w, ledge);

  // The house: an iron arch, its ribs, and the panes that are left.
  const half = w * 0.44;
  const spring = l.field.y + u * 4.8;
  ctx.save();
  ctx.beginPath();
  archPath(ctx, mid, ledge, spring, half);
  ctx.closePath();
  ctx.clip();
  const bar = (half * 2) / 7;
  const pane = u * 1.5;
  for (let i = 0; i < 7; i++) {
    for (let y = ledge - pane, j = 0; y > -pane; y -= pane, j++) {
      const k = rng.float();
      // Nothing bright behind the clot.
      const edge = Math.abs(i - 3) / 3;
      ctx.fillStyle = k < 0.22 ? 'rgba(6,4,10,.55)' : `rgba(196,176,226,${(0.02 + 0.075 * edge) * k})`;
      ctx.fillRect(mid - half + i * bar, y, bar, pane);
      if (k > 0.8) {
        ctx.fillStyle = 'rgba(116,140,86,.12)';
        ctx.beginPath();
        ctx.ellipse(mid - half + (i + k - 0.4) * bar, y + pane, bar * 0.5, pane * 0.45, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (const [width, tone] of [[0.12, '#0b0910'], [0.035, '#544a66']] as const) {
    ctx.lineWidth = u * width;
    ctx.strokeStyle = tone;
    ctx.beginPath();
    for (let i = 1; i < 7; i++) {
      ctx.moveTo(mid - half + i * bar, ledge);
      ctx.lineTo(mid - half + i * bar, spring);
      ctx.quadraticCurveTo(mid - half + i * bar, spring - half * 0.9, mid, spring - half * 1.65);
    }
    for (let y = ledge - pane; y > 0; y -= pane) {
      ctx.moveTo(mid - half, y);
      ctx.lineTo(mid + half, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  for (const [width, tone] of [[0.3, '#0b0910'], [0.16, '#2f2839'], [0.04, '#6a5d80']] as const) {
    ctx.beginPath();
    archPath(ctx, mid, ledge, spring, half);
    ctx.lineWidth = u * width;
    ctx.strokeStyle = tone;
    ctx.stroke();
  }

  // Taller at the sides, so that the middle is left to the glass.
  for (const [x, tall] of [[0.3, 6.4], [1.15, 4.1], [2.1, 2.2], [5.4, 1.9], [6.35, 3.6], [7.2, 5.6]]) {
    stem(ctx, rng, left + x * u, ledge + u * 0.2, tall * u, u, '#121a17', '#40523f');
  }
  const tones = ['#0f1613', '#1b2820', '#2c4030', '#4a6344'];
  for (const side of [0, 1]) {
    const x = side ? right : left;
    masonry(ctx, side ? right - u * 0.3 : left, 0, u * 0.3, ledge, u * 0.6, [44, 37, 50], 41 + side);
    ivy(ctx, rng, 150, u, () => [x + (rng.float() - 0.5) * u * (0.7 + 0.5 * Math.sin(rng.float() * 6)), rng.float() * ledge], tones);
  }
  for (const [x, y, k] of [[0.75, 5.1, 0.2], [1.3, 7.6, 0.16], [7.25, 6.2, 0.22], [6.7, 8.4, 0.15], [0.5, 9.2, 0.17], [7.4, 3.4, 0.16], [6.9, 10.1, 0.18]]) {
    moth(ctx, left + x * u, l.field.y + y * u, k * u, rng.float() * 2 - 1, 'rgba(208,196,204,.42)');
  }
}

function altar({ ctx, l, left, right, ledge }: Room): void {
  const u = l.unit;
  const w = right - left;
  const rng = rngOf({ rng: 6 });
  masonry(ctx, left, ledge, w, l.height - ledge, u * 0.42, [52, 36, 44], 8);
  ctx.fillStyle = linear(ctx, 0, ledge, 0, l.height, [[0, 'rgba(10,6,14,.2)'], [1, 'rgba(6,4,9,.88)']]);
  ctx.fillRect(left, ledge, w, l.height - ledge);
  // A coping of moss, let hang.
  ctx.fillStyle = linear(ctx, 0, ledge - u * 0.16, 0, ledge + u * 0.3, [[0, '#6f7d55'], [0.3, '#36452f'], [1, '#10150f']]);
  ctx.fillRect(left, ledge - u * 0.14, w, u * 0.4);
  ivy(ctx, rng, 120, u, () => {
    const x = rng.float();
    return [left + x * w, ledge + u * (0.12 + rng.float() * (0.25 + 1.3 * Math.abs(x - 0.5) ** 1.5))];
  }, ['#141d15', '#24332a', '#3d5238', '#66794c']);
}

/** Flowers that burn, after a fashion, on stalks that lean the way of everything else. */
function lights({ ctx, l, left, right, ledge }: Room): Candle[] {
  const u = l.unit;
  return [[0.36, 1.2, 0.27], [0.95, 0.6, 0.2], [6.35, 0.5, 0.2], [6.95, 1.15, 0.26], [7.4, 0.75, 0.22]].map(([at, h, w]) => {
    const x = Math.min(right - u * 0.45, left + at * u);
    const [tx, ty] = [x + h * u * 0.14, ledge - h * u];
    ctx.lineWidth = u * 0.07;
    ctx.strokeStyle = '#3c5138';
    ctx.beginPath();
    ctx.moveTo(x, ledge);
    ctx.quadraticCurveTo(x, ledge - h * u * 0.6, tx, ty);
    ctx.stroke();
    leaf(ctx, x, ledge - h * u * 0.25, u * 0.4, -0.7, '#4a6344');
    for (const [turn, tone] of [[-2.35, '#5a3a78'], [-0.8, '#5a3a78'], [-1.95, '#8d62b4'], [-1.2, '#8d62b4']] as const) leaf(ctx, tx, ty + u * 0.06, w * u * 1.6, turn, tone);
    return { x: tx, y: ty - u * 0.04, size: w * u * 0.75, colours: ['#a25cf0', '#f3dcff'] };
  });
}

/** The underside of the beds above: earth, what roots have come through, and the laths that hold it up. */
function ceiling(ctx: Ctx, u: number, left: number, w: number, height: number): void {
  const rng = rngOf({ rng: 31 });
  masonry(ctx, left, 0, w, height, u * 0.5, [44, 33, 38], 17);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [[0, 'rgba(6,4,9,.92)'], [0.75, 'rgba(10,7,14,.6)'], [1, 'rgba(10,7,14,.15)']]);
  ctx.fillRect(left, 0, w, height);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    let x = left + rng.float() * w;
    let y = height * (0.35 + rng.float() * 0.4);
    ctx.lineWidth = u * (0.02 + rng.float() * 0.05);
    ctx.strokeStyle = rng.pick(['#5d4a4a', '#3c2e34', '#7c675c']);
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y < height - u * 0.3) ctx.lineTo((x += (rng.float() - 0.45) * u * 0.3), (y += u * 0.25));
    ctx.stroke();
  }
  const lip = height - u * 0.3;
  ctx.fillStyle = linear(ctx, 0, lip, 0, height, [[0, '#7a6a5c'], [0.3, '#463a38'], [1, '#17121a']]);
  ctx.fillRect(left, lip, w, u * 0.3);
  ctx.fillStyle = '#8f7fa8';
  ctx.fillRect(left, height - 2, w, 1.5);
  for (let i = 0; i <= COLS; i++) {
    ctx.fillStyle = '#0c0910';
    ctx.fillRect(left + (w * i) / COLS - 1, lip, 2, u * 0.3);
    ctx.beginPath();
    ctx.arc(left + (w * (i + 0.5)) / COLS, lip + u * 0.14, u * 0.04, 0, TAU);
    ctx.fillStyle = '#c2b6a0';
    ctx.fill();
  }
  ivy(ctx, rng, 40, u, () => [left + rng.float() * w, lip - rng.float() * u * 0.25], ['#1b2820', '#3d5238']);
}

export const scene: Scene = { wall, altar, lights, ceiling };

/** The beds from above, dug in rows, a wall round them, and the light under the last door. */
export function ground({ w, h, door, isSealed, rng }: Chart): string {
  const f = (n: number): string => n.toFixed(1);
  const between = (a: number, b: number): number => a + rng.float() * (b - a);
  let furrows = '';
  let edges = '';
  let leaves = '';
  // Two beds to a terrace, never quite square.
  for (let row = 0; row < 6; row++) {
    const cut = between(0.36, 0.64);
    for (const [from, to] of [[0.04, cut - 0.03], [cut + 0.03, 0.96]]) {
      const [x0, x1, y0, y1] = [from * w, to * w, (0.015 + row * 0.165) * h, (0.15 + row * 0.165) * h];
      const sag = between(-9, 9);
      edges += `M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2)} ${f(y0 + sag)} ${f(x1)} ${f(y0)}V${f(y1)}Q${f((x0 + x1) / 2)} ${f(y1 + sag)} ${f(x0)} ${f(y1)}Z`;
      for (let y = y0 + 11; y < y1 - 5; y += 11) furrows += `M${f(x0 + 7)} ${f(y)}Q${f((x0 + x1) / 2)} ${f(y + sag)} ${f(x1 - 7)} ${f(y)}`;
      // What came up, and the way it leans.
      for (let i = 0; i < 13; i++) leaves += `M${f(between(x0 + 8, x1 - 16))} ${f(between(y0 + 14, y1))}q1 -8 7 -11q0 7 -7 11`;
    }
  }
  const moths = Array.from({ length: 16 }, () => `M${f(rng.float() * w)} ${f(rng.float() * h)}q5 -6 9 -1q-3 6 -9 4q-6 2 -9 -4q4 -5 9 1`).join('');
  const glow = isSealed ? 0.5 : 0.08;
  return `
<g fill="none">
  <defs>
    <linearGradient id="gardens-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2338"/><stop offset=".5" stop-color="#1e1a2b"/><stop offset="1" stop-color="#0c0a12"/></linearGradient>
    <radialGradient id="gardens-far" cx="1" cy=".3" r=".8"><stop offset="0" stop-color="#b79ad8" stop-opacity=".26"/><stop offset="1" stop-color="#6b4f94" stop-opacity="0"/></radialGradient>
    <radialGradient id="gardens-maw" gradientUnits="userSpaceOnUse" cx="${door.x}" cy="${door.y}" r="${w * 0.46}"><stop offset="0" stop-color="#d23a78" stop-opacity="${glow}"/><stop offset=".5" stop-color="#5e1f6a" stop-opacity="${glow * 0.6}"/><stop offset="1" stop-color="#5e1f6a" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#gardens-dusk)"/>
  <path fill="#0a0c0b" fill-opacity=".38" stroke="#8a7ba6" stroke-opacity=".26" stroke-width="1.6" d="${edges}"/>
  <path stroke="#000" stroke-opacity=".42" stroke-width="3" d="${furrows}"/>
  <path fill="#7f9a5c" fill-opacity=".34" d="${leaves}"/>
  <rect width="${w}" height="${h}" fill="url(#gardens-far)"/>
  <path fill="#d6cad2" fill-opacity=".3" d="${moths}"/>
  <rect width="${w}" height="${h}" fill="url(#gardens-maw)"/>
</g>`;
}
