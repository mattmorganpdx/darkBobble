/**
 * The app icon: a glass orb with a flame sigil, hung in a tarnished gold lantern ring.
 * Drawn from signed distance fields so every size is rendered sharp rather than scaled.
 *
 * Units: the icon is 1 wide, origin at its centre, y down.
 */

const ORB = { y: 0.055, r: 0.238 };
const RING = { r: 0.279, half: 0.021 };
const LOOP = { y: -0.352, r: 0.04, half: 0.0125 };
/** Rounded slabs of the lantern's crown and foot: centre y, half width, half height, corner radius. */
const SLABS = [
  { y: -0.293, w: 0.05, h: 0.016, r: 0.01 },
  { y: -0.259, w: 0.088, h: 0.017, r: 0.012 },
  { y: -0.222, w: 0.128, h: 0.018, r: 0.014 },
  { y: 0.344, w: 0.098, h: 0.017, r: 0.013 },
  { y: 0.377, w: 0.055, h: 0.014, r: 0.012 },
];
/** Flame sigil outline in orb radii from the orb's centre: a start point, then cubic Bézier segments. */
const FLAME_START = [0.06, -0.66];
const FLAME_CURVES = [
  [0.13, -0.38, 0.38, -0.16, 0.37, 0.18],
  [0.36, 0.42, 0.18, 0.54, 0, 0.54],
  [-0.19, 0.54, -0.35, 0.41, -0.35, 0.19],
  [-0.35, 0.0, -0.22, -0.08, -0.2, -0.27],
  [-0.12, -0.2, -0.09, -0.13, -0.08, -0.05],
  [0.03, -0.2, 0.07, -0.42, 0.06, -0.66],
];
/** The white-hot inner flame is the outline shrunk towards this point. */
const FLAME_HEART = [0.01, 0.4];
const CORNER = 0.21;
const BG = [11, 10, 13];

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
const gauss = (d, width) => Math.exp(-(d * d) / (width * width));

function roundBox(x, y, w, h, r) {
  const qx = Math.abs(x) - w + r;
  const qy = Math.abs(y) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function metalDistance(x, y) {
  let d = Math.abs(Math.hypot(x, y - ORB.y) - RING.r) - RING.half;
  d = Math.min(d, Math.abs(Math.hypot(x, y - LOOP.y) - LOOP.r) - LOOP.half);
  for (const s of SLABS) d = Math.min(d, roundBox(x, y - s.y, s.w, s.h, s.r));
  return d;
}

const flameOutline = (() => {
  const steps = 8;
  const points = [];
  let [x0, y0] = FLAME_START;
  for (const [x1, y1, x2, y2, x3, y3] of FLAME_CURVES) {
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const s = 1 - t;
      const at = (a, b, c, d) => s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
      points.push([at(x0, x1, x2, x3), at(y0, y1, y2, y3)]);
    }
    [x0, y0] = [x3, y3];
  }
  return points;
})();

/** Signed distance to the flame, in orb radii. `grow` below 1 shrinks it towards its heart. */
function flameDistance(u, v, grow = 1) {
  const x = FLAME_HEART[0] + (u - FLAME_HEART[0]) / grow;
  const y = FLAME_HEART[1] + (v - FLAME_HEART[1]) / grow;
  let nearest = Infinity;
  let inside = false;
  let [ax, ay] = flameOutline[flameOutline.length - 1];
  for (const [bx, by] of flameOutline) {
    const ex = bx - ax;
    const ey = by - ay;
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
    nearest = Math.min(nearest, (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2);
    if (ay > y !== by > y && x < ax + ((y - ay) / ey) * ex) inside = !inside;
    [ax, ay] = [bx, by];
  }
  return Math.sqrt(nearest) * grow * (inside ? -1 : 1);
}

/** Smooth value noise in 0..1, for the tarnish. */
function noise(x, y) {
  const hash = (ix, iy) => {
    const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(0, 1, x - ix);
  const fy = smooth(0, 1, y - iy);
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const bottom = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

function backdrop(x, y) {
  const d = Math.hypot(x, y - ORB.y);
  const halo = 0.5 * gauss(d, 0.3) + 0.1 * gauss(d, 0.48);
  const lift = 5 * smooth(0.5, -0.5, y);
  return [BG[0] + lift + 190 * halo, BG[1] + lift + 74 * halo, BG[2] + lift * 1.3 + 22 * halo];
}

function metal(x, y, d) {
  const e = 0.0015;
  const gx = metalDistance(x + e, y) - metalDistance(x - e, y);
  const gy = metalDistance(x, y + e) - metalDistance(x, y - e);
  const len = Math.hypot(gx, gy) || 1;
  const edge = 1 - clamp(-d / 0.017);
  const nx = (gx / len) * edge;
  const ny = (gy / len) * edge;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

  const key = Math.max(0, nx * -0.48 + ny * -0.68 + nz * 0.55);
  const shine = key ** 14;
  const ox = -x;
  const oy = ORB.y - y;
  const od = Math.hypot(ox, oy) || 1;
  const fromOrb = Math.max(0, (nx * ox + ny * oy) / od) * gauss(od - ORB.r, 0.13);

  const tarnish = 0.68 + 0.42 * noise(x * 34 + 7, y * 34 + 3) * (0.6 + 0.4 * noise(x * 90, y * 90));
  const body = 0.2 + 0.85 * key;
  return [
    201 * body * tarnish + 95 * shine + 190 * fromOrb,
    164 * body * tarnish + 88 * shine + 92 * fromOrb,
    92 * body * tarnish + 66 * shine + 24 * fromOrb,
  ];
}

function glass(u, v, px) {
  const r = Math.min(1, Math.hypot(u, v));
  const z = Math.sqrt(1 - r * r);

  let c = mix([44, 9, 9], [150, 36, 14], smooth(0.05, 0.95, z));
  const heart = gauss(Math.hypot(u, (v - 0.08) * 0.86), 0.62);
  c = [c[0] + 118 * heart, c[1] + 82 * heart, c[2] + 18 * heart];
  // Light pooling at the bottom of the sphere, then the bright refracted rim.
  const pool = smooth(0.62, 0.97, r) * smooth(0, 1, v) * smooth(1, 0.93, r);
  c = [c[0] + 125 * pool, c[1] + 62 * pool, c[2] + 18 * pool];

  const flame = flameDistance(u, v);
  const bloom = Math.exp(-Math.max(0, flame) / 0.13);
  c = [c[0] + 70 * bloom, c[1] + 58 * bloom, c[2] + 14 * bloom];
  const rise = smooth(-0.6, 0.5, v);
  c = mix(c, mix([255, 176, 70], [255, 206, 112], rise), clamp(0.5 - flame / px));
  if (flame < 0) c = mix(c, [255, 246, 218], smooth(0.035, -0.07, flameDistance(u, v, 0.62)));

  // A crescent of reflected light hugging the upper left of the sphere.
  const angle = Math.atan2(v, u) + 2.36;
  const crescent = gauss(r - 0.79, 0.055 * Math.max(0.15, Math.cos(angle * 1.7))) * smooth(0.62, 0.1, Math.abs(angle));
  c = mix(c, [255, 232, 204], 0.6 * crescent);
  return mix(c, [14, 5, 7], 0.72 * smooth(0.9, 1, r) * smooth(0.75, -0.35, v));
}

/**
 * Render the icon to RGBA pixels.
 * @param {number} size in pixels
 * @param {{ scale?: number, rounded?: boolean }} [options]
 *   `scale` shrinks the art about the centre (the background always fills); `rounded` cuts transparent corners.
 */
export function renderIcon(size, { scale = 1, rounded = false } = {}) {
  const rgba = new Uint8ClampedArray(size * size * 4);
  const px = 1 / (size * scale);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const sx = (i + 0.5) / size - 0.5;
      const sy = (j + 0.5) / size - 0.5;
      const x = sx / scale;
      const y = sy / scale;

      let c = backdrop(x, y);
      const orb = Math.hypot(x, y - ORB.y) - ORB.r;
      const md = metalDistance(x, y);
      // A dark seat where the glass meets the ring, so the two read as separate things.
      c = mix(c, [16, 7, 7], 0.75 * smooth(0.03, 0.0, Math.abs(orb - 0.01)));
      if (orb < px) c = mix(c, glass(x / ORB.r, (y - ORB.y) / ORB.r, px / ORB.r), clamp(0.5 - orb / px));
      if (md < px) c = mix(c, metal(x, y, md), clamp(0.5 - md / px));

      const o = (j * size + i) * 4;
      rgba.set(c, o);
      rgba[o + 3] = rounded ? 255 * clamp(0.5 - roundBox(sx, sy, 0.5, 0.5, CORNER) * size) : 255;
    }
  }
  return rgba;
}

/** The same lantern as a vector, simplified to stay legible in a 16 px tab. */
export function iconSvg() {
  const n = (v) => String(Math.round(v * 1000) / 10);
  const c = (v) => n(v + 0.5);
  const slabs = SLABS.map(
    (s) => `<rect x="${c(-s.w)}" y="${c(s.y - s.h)}" width="${n(2 * s.w)}" height="${n(2 * s.h)}" rx="${n(s.r)}"/>`,
  ).join('');
  const point = (u, v) => `${c(u * ORB.r)} ${c(ORB.y + v * ORB.r)}`;
  const curve = ([x1, y1, x2, y2, x3, y3]) => `C${point(x1, y1)} ${point(x2, y2)} ${point(x3, y3)}`;
  const flame = `M${point(...FLAME_START)}${FLAME_CURVES.map(curve).join('')}Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs>
<radialGradient id="h"><stop offset="0" stop-color="#e0702a" stop-opacity=".6"/><stop offset="1" stop-color="#e0702a" stop-opacity="0"/></radialGradient>
<radialGradient id="o" cy=".56"><stop offset="0" stop-color="#ffa040"/><stop offset=".6" stop-color="#b8401a"/><stop offset="1" stop-color="#4a0f0c"/></radialGradient>
<linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#e6c57a"/><stop offset="1" stop-color="#8a6a34"/></linearGradient>
</defs>
<rect width="100" height="100" rx="${n(CORNER)}" fill="#0b0a0d"/>
<g transform="translate(-8 -8) scale(1.16)">
<circle cx="50" cy="${c(ORB.y)}" r="38" fill="url(#h)"/>
<circle cx="50" cy="${c(ORB.y)}" r="${n(ORB.r)}" fill="url(#o)"/>
<path d="${flame}" fill="#fff0c4"/>
<g fill="none" stroke="#c9a45c"><circle cx="50" cy="${c(ORB.y)}" r="${n(RING.r)}" stroke-width="${n(2 * RING.half)}"/><circle cx="50" cy="${c(LOOP.y)}" r="${n(LOOP.r)}" stroke-width="${n(2 * LOOP.half)}"/></g>
<g fill="url(#g)">${slabs}</g>
</g>
</svg>
`;
}
