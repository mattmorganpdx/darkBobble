// The Gloam of the Moth Gardens. What the names below mean is in ../../portrait-kit.
import { rngOf } from '../../../core/rng';
import { diamond, linear, radial, TAU, type Ctx } from '../../canvas';
import { alpha } from '../../palette';
import { along, eye, glowing, oval, type Painter, type PortraitArt, type Stage } from '../../portrait-kit';

const SIDES = [-1, 1] as const;
const INKED = '#0b0810';

const PENS = { M: 'moveTo', L: 'lineTo', C: 'bezierCurveTo', Q: 'quadraticCurveTo' } as const;
/** Begins a path written as in SVG, in the same units: M, L, C, Q and Z, and all numbers from the origin. */
function pen(ctx: Ctx, d: string): void {
  ctx.beginPath();
  for (const [, op, numbers] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    if (op === 'Z') ctx.closePath();
    else (ctx[PENS[op as keyof typeof PENS]] as (...at: number[]) => void)(...(numbers.match(/-?[\d.]+/g) ?? []).map(Number));
  }
}
const fill = (ctx: Ctx, d: string): void => (pen(ctx, d), ctx.fill());
const outline = (ctx: Ctx, d: string, width = 0.03): void => {
  pen(ctx, d);
  ctx.lineWidth = width;
  ctx.strokeStyle = INKED;
  ctx.stroke();
};
/** The same thing at the left and the right. */
const mirrored = (ctx: Ctx, draw: (side: -1 | 1) => void): void => {
  for (const side of SIDES) {
    ctx.save();
    ctx.scale(side, 1);
    draw(side);
    ctx.restore();
  }
};

/** A line with hairs down both sides of it, bent by `bend`: a feeler. */
function feeler(ctx: Ctx, x: number, y: number, long: number, lean: number, bend: number, hair: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const [px, py] = [x + Math.sin(lean + bend * t) * long * t, y - Math.cos(lean + bend * t) * long * t];
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    const h = hair * Math.sin(Math.PI * Math.min(1, t * 1.05));
    ctx.moveTo(px - h, py - h * 0.6);
    ctx.lineTo(px, py);
    ctx.lineTo(px + h, py - h * 0.6);
    ctx.moveTo(px, py);
  }
  ctx.stroke();
}

/** Soft fur: short strokes away from a spine. */
function fur(ctx: Ctx, seed: number, count: number, at: (t: number) => [x: number, y: number, r: number], colours: string[]): void {
  const rng = rngOf({ rng: seed });
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const [x, y, r] = at(i / count);
    const a = rng.float() * TAU;
    const k = 0.35 + rng.float() * 0.75;
    ctx.strokeStyle = rng.pick(colours);
    along(ctx, [[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3], [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k + r * 0.25]]);
    ctx.stroke();
  }
}

const MILLER_WING = 'M.04 -.2C.2 -.42 .42 -.48 .56 -.4C.55 -.16 .5 .1 .36 .3C.24 .42 .1 .4 .03 .24Z';
/** Flour on its wings, and two eyes that shine back. */
const miller: Painter = (s) => {
  const { body } = s;
  const wing = MILLER_WING;
  mirrored(body, (side) => {
    body.fillStyle = linear(body, 0.05, 0, 0.55, -0.2, [[0, '#4a4450'], [0.55, side < 0 ? '#b9b2b6' : '#978f98'], [1, '#e6dfda']]);
    fill(body, wing);
    body.save();
    pen(body, wing);
  body.clip();
    body.lineWidth = 0.025;
    for (const [r, tone] of [[0.2, 'rgba(40,32,48,.7)'], [0.34, 'rgba(255,250,240,.5)'], [0.42, 'rgba(40,32,48,.75)'], [0.55, 'rgba(60,50,66,.6)']] as const) {
      body.strokeStyle = tone;
      body.beginPath();
      body.ellipse(0, -0.02, r * 1.1, r, 0, -1.4, 1.5);
      body.stroke();
    }
    oval(body, 0.35, -0.16, 0.06, 0.055);
    body.fillStyle = '#231a2b';
    body.fill();
    body.restore();
    outline(body, wing);
    body.strokeStyle = '#d8d0c8';
    body.lineWidth = 0.018;
    feeler(body, 0.05, -0.28, 0.26, 0.3, 0.9, 0.05);
  });
  oval(body, 0, 0.06, 0.1, 0.32);
  body.fillStyle = '#2e2733';
  body.fill();
  body.lineWidth = 0.03;
  fur(body, 3, 110, (t) => [0.035 * Math.sin(t * 90), -0.24 + t * 0.56, 0.13 - t * 0.05], ['#efe7de', '#a79ea6', '#6a606e']);
  glowing(s, '#ffb35c', 0.09, (ctx) => {
    for (const side of SIDES) {
      oval(ctx, side * 0.07, -0.26, 0.042, 0.05);
      ctx.fill();
    }
  });
};

const POD = 'M0 -.42C.3 -.44 .48 -.18 .45 .08C.42 .34 .2 .5 0 .5C-.2 .5 -.42 .34 -.45 .08C-.48 -.18 -.3 -.44 0 -.42Z';
/** Too ripe by a season: it has split, and what is in it looks out. */
const pod: Painter = (s) => {
  const { body, lit } = s;
  const husk = POD;
  body.fillStyle = radial(body, -0.14, -0.18, 0.72, [[0, '#c3c983'], [0.4, '#76834a'], [0.8, '#36402a'], [1, '#1a1c18']]);
  fill(body, husk);
  body.save();
  pen(body, husk);
  body.clip();
  body.lineWidth = 0.022;
  for (const x of [-0.5, -0.3, 0.3, 0.5]) {
    body.strokeStyle = x < 0 ? 'rgba(232,238,170,.4)' : 'rgba(14,16,12,.6)';
    body.beginPath();
    body.moveTo(0, -0.44);
    body.bezierCurveTo(x * 1.5, -0.2, x * 1.5, 0.25, 0, 0.52);
    body.stroke();
  }
  // It is going over: brown spots.
  for (const [x, y, r] of [[-0.3, 0.16, 0.07], [0.33, -0.1, 0.06], [-0.24, -0.24, 0.04], [0.28, 0.27, 0.05]]) {
    oval(body, x, y, r, r * 0.8);
    body.fillStyle = 'rgba(48,24,30,.7)';
    body.fill();
  }
  body.restore();
  const split = 'M.02 -.3C.2 -.16 .22 .16 .02 .42C-.18 .2 -.2 -.12 .02 -.3Z';
  body.fillStyle = '#120a12';
  fill(body, split);
  body.lineWidth = 0.05;
  body.strokeStyle = '#d5d99a';
  pen(body, split);
  body.stroke();
  outline(body, husk);
  // Sepals curled back at the top, and the stalk.
  body.fillStyle = '#4d5a35';
  for (const d of ['M0 -.42C-.12 -.5 -.32 -.5 -.42 -.34C-.28 -.36 -.14 -.3 -.04 -.34Z', 'M0 -.42C.12 -.5 .32 -.5 .42 -.34C.28 -.36 .14 -.3 .04 -.34Z', 'M-.05 -.38L-.09 -.6L.03 -.62L.06 -.38Z']) {
    fill(body, d);
    outline(body, d, 0.022);
  }
  glowing(s, '#c6f04a', 0.12, (ctx) => {
    for (const [x, y, r] of [[0.02, -0.12, 0.06], [-0.045, 0.02, 0.066], [0.075, 0.06, 0.062], [0.01, 0.2, 0.06]]) {
      oval(ctx, x, y, r, r * 1.1);
      ctx.fill();
    }
  });
  lit.fillStyle = '#1d2408';
  for (const [x, y] of [[0.02, -0.11], [-0.04, 0.03], [0.075, 0.07], [0.01, 0.21]]) {
    oval(lit, x, y, 0.022, 0.036);
    lit.fill();
  }
};

/** A broad hat, a veil to the chin, and moths on the inside of it. */
const mothKeeper: Painter = (s) => {
  const { body } = s;
  const smock = 'M-.2 .12C-.42 .2 -.5 .36 -.48 .52L.48 .52C.5 .36 .42 .2 .2 .12Z';
  body.fillStyle = linear(body, -0.4, 0.1, 0.4, 0.5, [[0, '#8d8698'], [0.5, '#4d465a'], [1, '#211c2b']]);
  fill(body, smock);
  outline(body, smock);
  const veil = 'M-.33 -.2C-.4 .06 -.36 .28 -.24 .36C-.1 .43 .1 .43 .24 .36C.36 .28 .4 .06 .33 -.2Z';
  body.fillStyle = radial(body, 0, 0.02, 0.42, [[0, '#17101f'], [0.7, '#2a2036'], [1, '#6c6180']]);
  fill(body, veil);
  body.save();
  pen(body, veil);
  body.clip();
  body.lineWidth = 0.01;
  body.strokeStyle = 'rgba(214,204,232,.32)';
  for (let i = -9; i < 10; i++) {
    along(body, [[i * 0.07 - 0.35, -0.3], [i * 0.07 + 0.35, 0.45]]);
    body.stroke();
    along(body, [[i * 0.07 + 0.35, -0.3], [i * 0.07 - 0.35, 0.45]]);
    body.stroke();
  }
  body.restore();
  outline(body, veil);
  const hat = 'M-.56 -.14C-.5 -.24 -.34 -.27 -.25 -.28C-.24 -.44 -.14 -.52 0 -.52C.14 -.52 .24 -.44 .25 -.28C.34 -.27 .5 -.24 .56 -.14C.36 -.07 -.36 -.07 -.56 -.14Z';
  body.fillStyle = linear(body, 0, -0.52, 0, -0.08, [[0, '#d8cdb0'], [0.5, '#978a76'], [1, '#463c40']]);
  fill(body, hat);
  body.lineWidth = 0.05;
  body.strokeStyle = '#352a41';
  along(body, [[-0.25, -0.28], [0, -0.245], [0.25, -0.28]]);
  body.stroke();
  outline(body, hat);
  glowing(s, '#d9a4ff', 0.1, (ctx) => {
    for (const side of SIDES) eye(ctx, side * 0.115, 0.01, 0.07, side * 0.3);
  });
  // The ones inside.
  glowing(s, alpha('#efe6d8', 0.8), 0.04, (ctx) => {
    for (const [x, y, k, turn] of [[-0.2, 0.2, 0.075, -0.4], [0.17, 0.24, 0.085, 0.5], [0.24, -0.06, 0.06, 1], [-0.02, 0.3, 0.055, 0]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.scale(k, k);
      along(ctx, [[0, 0.3], [-1, -0.5], [-0.8, 0.5], [0, 0.6], [0.8, 0.5], [1, -0.5]]);
      ctx.fill();
      ctx.restore();
    }
  });
};

/** A knot with arms, and one eye that runs. */
const weepingRoot: Painter = (s) => {
  const { body } = s;
  const rng = rngOf({ rng: 12 });
  body.lineCap = 'round';
  const arms = Array.from({ length: 11 }, (_, i) => {
    const a = -0.35 + (i / 10) * (Math.PI + 0.7);
    const r = 0.5 + rng.float() * 0.1;
    return { a, r, bend: (rng.float() - 0.5) * 1.3 };
  });
  for (const [grow, tone] of [[0.035, INKED], [0, '#5d4a50'], [-0.045, '#a18b80']] as const) {
    body.strokeStyle = tone;
    for (const { a, r, bend } of arms) {
      for (let i = 0; i < 6; i++) {
        const at = (t: number): [number, number] => [Math.cos(a + bend * t * t) * r * t, 0.02 + Math.sin(a + bend * t * t) * r * t];
        body.lineWidth = Math.max(0.012, 0.15 * (1 - i / 6) + 0.02 + grow);
        along(body, [at(0.25 + i / 8), at(0.25 + (i + 1) / 8)]);
        body.stroke();
      }
    }
  }
  const knot = 'M-.3 -.08C-.36 -.3 -.18 -.44 -.06 -.5C-.02 -.42 .04 -.44 .12 -.54C.18 -.42 .36 -.32 .33 -.08C.34 .16 .18 .28 0 .28C-.2 .28 -.32 .14 -.3 -.08Z';
  body.fillStyle = radial(body, -0.1, -0.2, 0.55, [[0, '#b49d8c'], [0.45, '#6b5555'], [1, '#231a24']]);
  fill(body, knot);
  body.save();
  pen(body, knot);
  body.clip();
  body.lineWidth = 0.02;
  for (let i = 1; i < 7; i++) {
    body.strokeStyle = i % 2 ? 'rgba(20,12,20,.6)' : 'rgba(230,208,186,.25)';
    oval(body, 0.01, -0.06, 0.14 + i * 0.035, 0.1 + i * 0.042, 0.2);
    body.stroke();
  }
  body.restore();
  outline(body, knot);
  oval(body, 0.01, -0.06, 0.17, 0.115);
  body.fillStyle = '#0d0712';
  body.fill();
  glowing(s, '#b06cff', 0.12, (ctx) => {
    oval(ctx, 0.01, -0.06, 0.085, 0.085);
    ctx.fill();
    // It runs down to where the arms begin.
    fill(ctx, 'M-.02 .02C-.05 .12 -.07 .24 -.06 .32Q-.015 .39 .03 .32C.03 .24 .02 .12 .03 .02ZM.13 -.02C.15 .06 .15 .12 .15 .17Q.125 .21 .1 .17C.1 .12 .1 .06 .1 0Z');
  });
  s.lit.fillStyle = '#12061f';
  oval(s.lit, 0.01, -0.06, 0.024, 0.066);
  s.lit.fill();
};

/** What a cache of motes turns out to be: fruit, with a mouth where it bruised. */
const windfall: Painter = (s) => {
  const { body } = s;
  const fruit = 'M.02 -.3C.2 -.44 .5 -.32 .47 .04C.45 .32 .24 .5 .04 .46C-.2 .52 -.46 .32 -.48 .04C-.5 -.3 -.2 -.44 .02 -.3Z';
  body.fillStyle = radial(body, -0.16, -0.16, 0.72, [[0, '#f0c06a'], [0.35, '#a8583a'], [0.75, '#4e2436'], [1, '#20101f']]);
  fill(body, fruit);
  body.save();
  pen(body, fruit);
  body.clip();
  for (const [x, y, r] of [[0.3, 0.2, 0.24], [-0.36, 0.3, 0.16]]) {
    body.fillStyle = radial(body, x, y, r, [[0, 'rgba(24,12,26,.85)'], [0.7, 'rgba(38,24,32,.6)'], [1, 'rgba(38,24,32,0)']]);
    body.fillRect(-0.6, -0.6, 1.2, 1.2);
  }
  body.restore();
  outline(body, fruit);
  body.lineWidth = 0.05;
  body.lineCap = 'round';
  body.strokeStyle = '#3a2a22';
  along(body, [[0.02, -0.28], [0, -0.42], [-0.05, -0.54]]);
  body.stroke();
  const leaf = 'M0 -.4C.1 -.62 .34 -.6 .42 -.46C.3 -.36 .12 -.34 0 -.4Z';
  body.fillStyle = '#6d7c42';
  fill(body, leaf);
  outline(body, leaf, 0.022);
  // It has come open along the bruise, and the bruise has teeth.
  const grin = 'M-.4 .1C-.22 .2 .1 .24 .4 .06C.34 .24 .2 .36 0 .37C-.2 .37 -.34 .26 -.4 .1Z';
  body.fillStyle = '#14060e';
  fill(body, grin);
  body.fillStyle = '#d9c9b4';
  for (let i = 0; i < 13; i++) {
    const x = -0.33 + i * 0.055;
    const top = 0.135 + 0.055 * Math.cos((x + 0.05) * 3.6);
    along(body, [[x - 0.016, top - 0.02], [x + 0.016, top - 0.02], [x + 0.006, top + 0.085 + 0.02 * Math.sin(i * 2.6)]]);
    body.fill();
  }
  // What it passed for, still showing.
  glowing(s, '#ffe9b0', 0.09, (ctx) => {
    for (const [x, y, k] of [[0, -0.08, 0.1], [-0.24, 0, 0.045], [0.25, -0.03, 0.05], [0.16, -0.24, 0.042], [-0.19, -0.2, 0.05]]) {
      diamond(ctx, x, y, k);
      ctx.fill();
    }
  });
};

/** A blade of the shears, down from the pin, and its handle up from it. */
const BLADE = 'M-.03 -.06C.1 .05 .19 .5 .07 .98C-.02 .7 -.09 .3 -.08 0Z';
const HANDLE = 'M.03 .02C-.12 -.1 -.2 -.26 -.22 -.44L-.13 -.46C-.1 -.3 -.02 -.16 .09 -.06Z';
/** Clipped to a shape itself, on one side. Painted for one cell, two under it, and one under them. */
const pleacher: Painter = (s) => {
  const { body } = s;
  const rng = rngOf({ rng: 21 });
  // The coat is hedge: straight down the left, let go on the right.
  const coat = 'M-.3 -.55C-.62 -.45 -.84 -.2 -.86 .1L-.84 .62C-.6 .78 -.4 .84 -.2 .84L.3 .86C.6 .84 .86 .66 .92 .4C1.02 .1 .8 -.36 .3 -.55Z';
  body.fillStyle = '#141b14';
  fill(body, coat);
  outline(body, coat, 0.05);
  for (let i = 0; i < 230; i++) {
    const [x, y] = [rng.float() * 1.96 - 0.92, rng.float() * 1.45 - 0.56];
    const wild = x > 0.1;
    const edge = wild ? 0.98 - Math.abs(y - 0.12) * 0.55 : 0.84 - Math.max(0, -y - 0.1) * 0.75;
    if (Math.abs(x) > edge || y > 0.86 - x * x * 0.28) continue;
    body.save();
    body.translate(x, y);
    body.rotate(wild ? rng.float() * TAU : 0.6 + rng.float() * 0.5);
    const light = Math.max(0, 0.7 - y * 0.5 - x * 0.35) * (0.5 + rng.float() * 0.6);
    body.fillStyle = `rgb(${Math.round(38 + 90 * light)},${Math.round(52 + 104 * light)},${Math.round(40 + 40 * light)})`;
    const k = wild ? 0.1 + rng.float() * 0.05 : 0.075;
    body.beginPath();
    body.moveTo(-k, 0);
    body.quadraticCurveTo(0, -k * 0.75, k, 0);
    body.quadraticCurveTo(0, k * 0.75, -k, 0);
    body.fill();
    body.restore();
  }
  // Under the hat there is nobody much.
  oval(body, 0, -0.62, 0.27, 0.3);
  body.fillStyle = '#090a0b';
  body.fill();
  const hat = 'M-.8 -.66C-.62 -.84 -.36 -.9 -.28 -.92C-.26 -1.18 -.14 -1.32 .02 -1.32C.2 -1.32 .28 -1.16 .3 -.92C.42 -.9 .66 -.84 .82 -.62C.5 -.76 -.5 -.8 -.8 -.66Z';
  body.fillStyle = linear(body, -0.6, -1.3, 0.5, -0.6, [[0, '#e0cf96'], [0.5, '#9a8450'], [1, '#43361f']]);
  fill(body, hat);
  body.save();
  pen(body, hat);
  body.clip();
  body.lineWidth = 0.014;
  body.strokeStyle = 'rgba(40,28,12,.5)';
  for (let i = -8; i < 9; i++) {
    along(body, [[i * 0.04, -1.34], [i * 0.115, -0.6]]);
    body.stroke();
  }
  body.lineWidth = 0.09;
  body.strokeStyle = '#4b2f58';
  along(body, [[-0.32, -0.95], [0, -0.9], [0.34, -0.94]]);
  body.stroke();
  body.restore();
  outline(body, hat);
  glowing(s, '#c9f27a', 0.14, (ctx) => {
    for (const side of SIDES) eye(ctx, side * 0.11, -0.57, 0.085, side * -0.35);
  });
  // The shears, a little open.
  body.save();
  body.translate(0, 0.38);
  mirrored(body, (side) => {
    body.rotate(-0.2);
    body.fillStyle = linear(body, -0.08, 0, 0.16, 0, side < 0 ? [[0, '#5f6670'], [0.6, '#dfe6e8'], [1, '#8b949c']] : [[0, '#3c424b'], [0.6, '#aab4ba'], [1, '#59626b']]);
    fill(body, BLADE);
    outline(body, BLADE, 0.028);
    body.fillStyle = '#7a4f2c';
    fill(body, HANDLE);
    outline(body, HANDLE, 0.028);
  });
  oval(body, 0, 0, 0.055, 0.055);
  body.fillStyle = '#c9a45c';
  body.fill();
  body.lineWidth = 0.02;
  body.stroke();
  body.restore();
  // Twig fingers.
  body.lineCap = 'round';
  mirrored(body, () => {
    for (const [width, tone] of [[0.075, INKED], [0.045, '#a08a68']] as const) {
      body.lineWidth = width;
      body.strokeStyle = tone;
      for (let i = 0; i < 4; i++) {
        along(body, [[0.46, -0.08 + i * 0.035], [0.3, -0.07 + i * 0.05], [0.14, -0.05 + i * 0.06]]);
        body.stroke();
      }
    }
  });
};

const FOREWING = 'M.08 -.5C.5 -1.02 1.4 -1.52 2.62 -1.44C2.7 -1.1 2.5 -.86 2.44 -.6C2.36 -.3 2.2 -.02 1.86 .14C1.3 .26 .6 .2 .1 .12Z';
const HINDWING = 'M.1 -.1C.7 .02 1.5 -.02 1.98 .08C2.1 .36 1.92 .7 1.6 .84C1.42 .92 1.4 1.06 1.46 1.3C1.5 1.5 1.36 1.62 1.24 1.5C1.1 1.34 1.12 1.1 .94 .98C.62 .92 .3 .7 .08 .4Z';

/** An eye that is not one. `open` is 0 to 1. */
function spot(s: Stage, side: number, x: number, y: number, r: number, open: number): void {
  for (const [k, tone] of [[1.28, '#1a0f22'], [1.12, '#f0c35a'], [0.94, '#7d1f5c'], [0.76, '#e0417f']] as const) {
    oval(s.body, side * x, y, r * k, r * k);
    s.body.fillStyle = tone;
    s.body.fill();
  }
  glowing(s, '#25c9c0', 0.06 + 0.1 * open, (ctx) => {
    ctx.globalAlpha = 0.55 + 0.45 * open;
    oval(ctx, side * x, y, r * 0.58, r * 0.58);
    ctx.fill();
  });
  s.lit.fillStyle = '#0a0612';
  oval(s.lit, side * x, y, r * (0.4 - 0.22 * open), r * 0.44);
  s.lit.fill();
  s.lit.fillStyle = 'rgba(255,255,255,.9)';
  oval(s.lit, side * x - r * 0.24, y - r * 0.26, r * 0.1, r * 0.13);
  s.lit.fill();
}

/** All the colour there is down here, on one pair of wings. It opens as she is hurt. */
const mother: Painter = (s) => {
  const { body, phase } = s;
  const open = phase / 2;
  /** The same outline, smaller and smaller toward the shoulder. */
  const banded = (d: string, [x, y]: [number, number], bands: Array<[number, string]>): void => {
    outline(body, d, 0.07);
    for (const [k, tone] of bands) {
      body.save();
      body.translate(x * (1 - k), y * (1 - k));
      body.scale(k, k);
      body.fillStyle = tone;
      fill(body, d);
      body.restore();
    }
    body.save();
    pen(body, d);
  body.clip();
    const rng = rngOf({ rng: 5 });
    // Scales, in rows across the wing, and the veins they lie between.
    for (let i = 0; i < 190; i++) {
      const a = -0.75 + rng.float() * 2;
      const r = 0.35 + rng.float() * 2.4;
      body.strokeStyle = i % 3 ? 'rgba(255,244,226,.13)' : 'rgba(14,6,20,.26)';
      body.lineWidth = 0.02;
      body.beginPath();
      body.arc(x, y, r, a, a + 0.05 + rng.float() * 0.09);
      body.stroke();
    }
    body.lineWidth = 0.022;
    body.strokeStyle = 'rgba(16,8,22,.55)';
    for (let i = 0; i < 9; i++) {
      const a = -0.62 + i * 0.22;
      body.beginPath();
      body.moveTo(x, y);
      body.quadraticCurveTo(x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4 + 0.08, x + Math.cos(a) * 3, y + Math.sin(a) * 3);
      body.stroke();
    }
    body.restore();
  };
  mirrored(body, () => {
    banded(HINDWING, [0.1, 0.1], [[1, '#cfc3b4'], [0.95, '#3b1d46'], [0.87, '#e8893a'], [0.77, '#b52f62'], [0.58, '#5c2a74'], [0.34, '#8d7f8c']]);
    banded(FOREWING, [0.1, -0.2], [[1, '#d9cfc2'], [0.96, '#4a3a54'], [0.89, '#f0b04c'], [0.84, '#cf4260'], [0.76, '#7c2f7c'], [0.6, '#2c6f86'], [0.44, '#5d4f70'], [0.26, '#a89ca2']]);
  });
  // Still under dust, to begin with, and always darker toward her.
  body.globalCompositeOperation = 'source-atop';
  body.fillStyle = `rgba(74,64,82,${0.42 * (1 - open)})`;
  body.fillRect(-3.2, -2.1, 6.4, 4.2);
  body.fillStyle = radial(body, 0, -0.1, 1.7, [[0, 'rgba(18,8,26,.85)'], [0.45, 'rgba(18,8,26,.4)'], [1, 'rgba(18,8,26,0)']]);
  body.fillRect(-3.2, -2.1, 6.4, 4.2);
  body.globalCompositeOperation = 'source-over';
  for (const side of SIDES) {
    spot(s, side, 1.62, -0.72, 0.27, open);
    spot(s, side, 1.24, 0.42, 0.19, open);
  }
  // Colour comes up through the bands.
  if (phase > 0) {
    for (const [colour, d, k] of [['#ff9a4a', 'M2.62 -1.44C2.7 -1.1 2.5 -.86 2.44 -.6C2.36 -.3 2.2 -.02 1.86 .14', 0.865], ['#ff4f86', 'M1.98 .08C2.1 .36 1.92 .7 1.6 .84C1.42 .92 1.4 1.06 1.46 1.3C1.5 1.5 1.36 1.62 1.24 1.5', 0.82]] as const) {
        glowing(s, alpha(colour, 0.35 + 0.4 * open), 0.1 + 0.1 * open, (ctx) => {
        ctx.lineWidth = 0.025 + 0.02 * open;
        mirrored(ctx, () => {
          ctx.translate(0.1 * (1 - k), -0.05 * (1 - k));
          ctx.scale(k, k);
          pen(ctx, d);
          ctx.stroke();
        });
      });
    }
  }

  // Her body: rings of fur, down to a point below.
  const width = (t: number): number => (t < 0.35 ? 0.4 - t * 0.2 : 0.35 * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.68) ** 2)));
  body.fillStyle = '#1c1424';
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    oval(body, 0, -0.6 + t * 1.95, width(t) + 0.05, 0.12);
    body.fill();
  }
  body.lineWidth = 0.034;
  for (let ring = 0; ring < 9; ring++) {
    const t = ring / 9;
    fur(body, 40 + ring, 90, (k) => [(k - 0.5) * 1.7 * width(t), -0.6 + t * 1.95 + 0.06 * Math.cos(k * 9), 0.16], ring % 2 ? ['#6d5a78', '#4a3a58', '#8a7690'] : ['#f3e9da', '#cdbfb4', '#a99aa0']);
  }
  // A ruff, and the face in it: shut like a cradle doll's.
  fur(body, 70, 260, (t) => [Math.cos(t * TAU * 2) * 0.27, -0.7 + Math.sin(t * TAU * 2) * 0.22, 0.24], ['#fff6e6', '#dccfc2', '#b4a5aa']);
  oval(body, 0, -0.76, 0.215, 0.25);
  body.fillStyle = linear(body, -0.2, -1, 0.2, -0.5, [[0, '#fffaf0'], [0.6, '#d3c7c0'], [1, '#85768a']]);
  body.fill();
  body.lineWidth = 0.022;
  body.strokeStyle = INKED;
  body.stroke();
  body.lineCap = 'round';
  body.strokeStyle = '#efe4d4';
  body.lineWidth = 0.032;
  mirrored(body, () => feeler(body, 0.1, -0.96, 0.62, 0.5, 0.75, 0.13));
  for (const side of SIDES) {
    // Lids, until the end.
    if (phase < 2) {
      body.strokeStyle = '#2a1a30';
      body.lineWidth = 0.026;
      body.beginPath();
      body.arc(side * 0.095, -0.8, 0.055, 0.15, Math.PI - 0.15);
      body.stroke();
    } else {
      oval(body, side * 0.095, -0.77, 0.07, 0.09);
      body.fillStyle = '#120818';
      body.fill();
    }
  }
  oval(body, 0, -0.6, 0.026 + 0.022 * phase, 0.018 + 0.03 * phase);
  body.fillStyle = '#4a1530';
  body.fill();
  if (phase > 0) {
    glowing(s, '#ff5f9a', 0.09, (ctx) => {
      for (const side of SIDES) {
        if (phase === 2) oval(ctx, side * 0.095, -0.76, 0.036, 0.05);
        else oval(ctx, side * 0.095, -0.742, 0.04, 0.009);
        ctx.fill();
      }
    });
  }
  // Small hands, folded, then not.
  mirrored(body, () => {
    body.strokeStyle = '#e9ddd0';
    body.lineWidth = 0.04;
    along(body, [[0.22, -0.42], [0.36 + 0.1 * phase, -0.24], [0.08 + 0.3 * open, -0.12 + 0.12 * phase]]);
    body.stroke();
  });
};

const one = { x: 0.5, y: 0.5 };
export const portraits: Record<string, PortraitArt> = {
  miller: { paint: miller, reach: one, aura: 'ash' },
  pod: { paint: pod, reach: one, aura: 'green' },
  'moth-keeper': { paint: mothKeeper, reach: one, aura: 'violet' },
  'weeping-root': { paint: weepingRoot, reach: one, aura: 'violet' },
  windfall: { paint: windfall, reach: one, aura: 'red' },
  pleacher: { paint: pleacher, reach: { x: 1, y: 1.366 }, aura: 'green' },
  'mother-of-moths': { paint: mother, reach: { x: 2.5, y: 1.366 }, aura: 'violet' },
};
