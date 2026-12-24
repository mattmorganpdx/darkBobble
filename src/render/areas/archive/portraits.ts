// The Gloam of the Archive: ink, paper, silt, and what looks up from under them. What the names below mean is in ../../portrait-kit.
import { rngOf } from '../../../core/rng';
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { along, drip, eye, glowing, mass, oval, type Line, type Painter, type PortraitArt } from '../../portrait-kit';
import { blob, shade, twofold, writing } from './brush';

const LAMP = '#ffd27a';
const PAPER = ['#efe6c8', '#b9ad87', '#4e4a38'];

/** Two lit points, `x` either side of the middle. */
const eyes = (s: Parameters<Painter>[0], x: number, y: number, r: number, colour = LAMP, slant = 0): void =>
  glowing(s, colour, 0.1, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * x, y, r, side * slant);
  });

/** A bead of ink that learned to hold on: thick at the head, and running at the tail. */
const inkLeech: Painter = (s) => {
  const { body } = s;
  for (const [x, long] of [[-0.3, 0.16], [-0.16, 0.24]]) {
    drip(body, x, 0.24, long, 0.05);
    shade(body, 0.2, 0.5, ['#0c1a1c', '#2c5a58'], 0.02);
  }
  const at = (t: number): [number, number, number] => [0.12 + Math.sin(t * 4.6 + 0.4) * 0.27 - t * 0.2, -0.26 + t * 0.58, 0.2 - 0.09 * t + 0.03 * Math.sin(t * 22)];
  for (const [grow, ink] of [[0.03, '#040708'], [0, '#16302f']] as const) {
    body.fillStyle = ink;
    for (let t = 0; t <= 1; t += 0.03) {
      const [x, y, r] = at(t);
      oval(body, x, y, r + grow, r + grow);
      body.fill();
    }
  }
  // Wet along the back.
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, y, r] = at(t);
    body.fillStyle = `rgba(140,226,205,${0.3 - 0.2 * t})`;
    oval(body, x - r * 0.35, y - r * 0.35, r * 0.34, r * 0.2, -0.7);
    body.fill();
  }
  const [hx, hy] = [0.2, -0.24];
  oval(body, hx, hy, 0.2, 0.19);
  shade(body, -0.44, -0.04, ['#3f7a72', '#0d1c1d']);
  oval(body, hx, hy, 0.13, 0.12);
  body.fillStyle = '#020404';
  body.fill();
  body.fillStyle = PAPER[0];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    along(body, [[hx + Math.cos(a - 0.2) * 0.135, hy + Math.sin(a - 0.2) * 0.125], [hx + Math.cos(a) * 0.07, hy + Math.sin(a) * 0.065], [hx + Math.cos(a + 0.2) * 0.135, hy + Math.sin(a + 0.2) * 0.125]]);
    body.fill();
  }
  // What it has drunk shows through it.
  ['#ff7a4a', '#ffd964', '#8ed65c', '#5fb2ff'].forEach((hue, i) => glowing(s, hue, 0.09, (ctx) => {
    const [x, y] = at(0.28 + i * 0.2);
    oval(ctx, x, y, 0.052 - i * 0.006, 0.052 - i * 0.006);
    ctx.fill();
  }));
};

/** Two leaves of a book, and something between them that has learned to open and close. */
const pageMoth: Painter = (s) => {
  const { body } = s;
  for (const side of [-1, 1]) {
    body.save();
    body.scale(side, 1);
    for (const [leaf, tones] of [[[0.04, 0.02, 0.3, 0.06, 0.46, 0.24, 0.36, 0.46, 0.2, 0.42, 0.04, 0.24], ['#a99c74', '#3d3a2b']], [[0.03, -0.16, 0.2, -0.46, 0.5, -0.44, 0.52, -0.1, 0.42, 0.14, 0.04, 0.12], PAPER]] as const) {
      blob(body, [...leaf]);
      shade(body, -0.44, 0.44, [...tones]);
    }
    body.save();
    body.rotate(-0.2);
    writing(body, 0.12, 0.42, -0.2, 5, 0.058, 'rgba(30,34,26,0.75)');
    body.restore();
    body.lineWidth = 0.018;
    body.strokeStyle = '#8b8464';
    body.beginPath();
    body.moveTo(0.02, -0.24);
    body.quadraticCurveTo(0.06, -0.44, 0.17, -0.47);
    body.stroke();
    body.restore();
  }
  blob(body, twofold([0, -0.3, 0.09, -0.26, 0.07, 0, 0.06, 0.3, 0, 0.42]));
  shade(body, -0.3, 0.4, ['#5a5f4c', '#10140f']);
  eyes(s, 0.045, -0.2, 0.04);
  glowing(s, '#9fe0c0', 0.08, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.35, -0.27, 0.05, 0.06);
      ctx.fill();
    }
  });
  s.lit.fillStyle = '#0a1210';
  for (const side of [-1, 1]) {
    oval(s.lit, side * 0.35, -0.27, 0.02, 0.045);
    s.lit.fill();
  }
};

/** Collar, spectacles, and a stamp held ready. */
const drownedClerk: Painter = (s) => {
  const { body } = s;
  blob(body, twofold([0, -0.06, 0.24, -0.08, 0.46, 0.08, 0.5, 0.5, 0.2, 0.46, 0, 0.5]));
  shade(body, -0.1, 0.5, ['#41584e', '#1b2a26', '#0a100f']);
  // A collar too large for what is in it.
  for (const side of [-1, 1]) {
    along(body, [[0, 0.24], [side * 0.27, 0.02], [side * 0.21, -0.12], [0, 0.08]]);
    body.closePath();
    shade(body, -0.1, 0.24, PAPER, 0.02);
  }
  blob(body, twofold([0, -0.47, 0.2, -0.46, 0.21, -0.2, 0.13, 0.05, 0, 0.09]));
  shade(body, -0.48, 0.08, ['#c5cdb4', '#7f8d7a', '#38443c']);
  // Hair, still parted, and moving with the water.
  body.fillStyle = '#0c1311';
  blob(body, [-0.24, -0.2, -0.24, -0.5, 0.02, -0.54, 0.28, -0.5, 0.3, -0.3, 0.38, -0.26, 0.22, -0.22, 0.14, -0.4, -0.1, -0.36]);
  body.fill();
  body.lineWidth = 0.03;
  body.strokeStyle = '#a98a4a';
  for (const side of [-1, 1]) {
    oval(body, side * 0.1, -0.2, 0.085, 0.08);
    body.fillStyle = '#050908';
    body.fill();
    body.stroke();
  }
  along(body, [[-0.06, -0.02], [0.07, -0.01]]);
  body.strokeStyle = '#1a211d';
  body.stroke();
  glowing(s, '#bdf0d2', 0.09, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.1, -0.2, 0.055, 0.05);
      ctx.fill();
    }
  });
  // The stamp, wet with red.
  along(body, [[0.2, 0.3], [0.44, 0.3], [0.44, 0.42], [0.2, 0.42]]);
  body.closePath();
  shade(body, 0.28, 0.42, ['#8a6236', '#38220f'], 0.02);
  oval(body, 0.32, 0.2, 0.06, 0.1);
  shade(body, 0.1, 0.3, ['#c39a5a', '#4a3018'], 0.02);
  glowing(s, '#ff6a4a', 0.05, (ctx) => ctx.fillRect(0.21, 0.42, 0.22, 0.025));
  body.save();
  body.translate(-0.24, 0.32);
  body.rotate(0.14);
  along(body, [[-0.15, -0.13], [0.13, -0.13], [0.13, 0.15], [-0.15, 0.15]]);
  body.closePath();
  shade(body, -0.13, 0.15, PAPER, 0.02);
  writing(body, -0.1, 0.09, -0.07, 4, 0.055, '#2a3028');
  body.restore();
};

/** What sinks to the bottom, and reaches up out of it. */
const settling: Painter = (s) => {
  const { body } = s;
  // Fingers, the far ones first.
  body.lineCap = body.lineJoin = 'round';
  const fingers: Line[] = [[[-0.14, 0.12], [-0.36, -0.06], [-0.4, -0.2]], [[-0.1, 0], [-0.22, -0.3], [-0.16, -0.44]], [[0.02, 0], [0.02, -0.34], [0.09, -0.46]], [[0.12, 0], [0.24, -0.26], [0.32, -0.34]], [[0.16, 0.14], [0.38, 0.04], [0.44, -0.08]]];
  for (const [width, ink] of [[0.15, '#070b09'], [0.1, '#5d6a4e'], [0.035, '#a7b088']] as const) {
    body.lineWidth = width;
    body.strokeStyle = ink;
    for (const finger of fingers) {
      along(body, finger);
      body.stroke();
    }
  }
  blob(body, twofold([0, -0.14, 0.2, -0.1, 0.2, 0.14, 0.34, 0.24, 0.54, 0.34, 0.5, 0.5, 0, 0.48]));
  shade(body, -0.14, 0.5, ['#8a9270', '#47523e', '#121713']);
  const rng = rngOf({ rng: 5 });
  for (let i = 0; i < 26; i++) {
    const x = rng.float() - 0.5;
    oval(body, x * 0.9, 0.46 - rng.float() * (0.3 - Math.abs(x) * 0.4), 0.02 + rng.float() * 0.03, 0.014);
    body.fillStyle = i % 2 ? 'rgba(196,204,160,0.4)' : 'rgba(6,10,8,0.6)';
    body.fill();
  }
  // It has somebody's orb already.
  oval(body, 0.01, 0.06, 0.14, 0.13);
  body.fillStyle = '#050807';
  body.fill();
  glowing(s, '#a8e07a', 0.12, (ctx) => {
    oval(ctx, 0.01, 0.06, 0.08, 0.075);
    ctx.fill();
  });
  s.lit.fillStyle = '#0a1408';
  oval(s.lit, 0.01, 0.06, 0.07, 0.018);
  s.lit.fill();
};

/** Bound in something that was not a calf. It is shut, but not all the way. */
const shutBook: Painter = (s) => {
  const { body } = s;
  body.save();
  body.rotate(-0.1);
  along(body, [[-0.36, -0.44], [0.32, -0.44], [0.4, -0.36], [0.4, 0.44], [-0.36, 0.44]]);
  body.closePath();
  shade(body, -0.44, 0.44, ['#3b2f22', '#14100c']);
  // The edge of the leaves.
  body.fillStyle = PAPER[1];
  body.fillRect(0.3, -0.38, 0.08, 0.76);
  writing(body, 0.3, 0.39, -0.36, 18, 0.042, 'rgba(40,34,20,0.7)', 0.01);
  along(body, [[-0.4, -0.45], [0.3, -0.45], [0.3, 0.45], [-0.4, 0.45]]);
  body.closePath();
  shade(body, -0.45, 0.45, ['#4d7566', '#234338', '#0c1a16']);
  body.fillStyle = '#0a1512';
  body.fillRect(-0.4, -0.45, 0.1, 0.9);
  // Brass at the corners, and a clasp.
  body.fillStyle = '#b58c46';
  for (const y of [-1, 1]) {
    along(body, [[0.3, y * 0.45], [0.12, y * 0.45], [0.3, y * 0.27]]);
    body.fill();
    body.fillRect(-0.4, y * 0.26 - 0.02, 0.1, 0.04);
  }
  body.fillRect(0.2, -0.05, 0.22, 0.1);
  // The lid of an eye, worked in the leather.
  blob(body, [-0.3, 0.02, -0.04, -0.28, 0.22, 0.02, -0.04, 0.24]);
  shade(body, -0.2, 0.2, ['#7fa08a', '#1d332b'], 0.02);
  body.lineWidth = 0.025;
  body.strokeStyle = '#07100d';
  for (let i = 0; i < 5; i++) {
    along(body, [[-0.18 + i * 0.07, 0.07 + 0.03 * Math.sin(i * 0.8)], [-0.22 + i * 0.09, 0.17 + 0.03 * Math.sin(i * 0.8)]]);
    body.stroke();
  }
  body.restore();
  s.lit.save();
  s.lit.rotate(-0.1);
  glowing(s, LAMP, 0.1, (ctx) => {
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(-0.24, 0.03);
    ctx.quadraticCurveTo(-0.04, 0.13, 0.16, 0.03);
    ctx.stroke();
  });
  s.lit.restore();
};

/** A cabinet of small drawers that has been filing for so long it has grown arms to do it with. One cell, two, and one. */
const indexer: Painter = (s) => {
  const { body } = s;
  // Cards it has not got to yet.
  const rng = rngOf({ rng: 12 });
  const card = (x: number, y: number, turn: number, size = 0.15): void => {
    body.save();
    body.translate(x, y);
    body.rotate(turn);
    along(body, [[-size, -size * 0.65], [size, -size * 0.65], [size, size * 0.65], [-size, size * 0.65]]);
    body.closePath();
    shade(body, -size, size, PAPER, 0.018);
    writing(body, -size * 0.75, size * 0.7, -size * 0.3, 3, size * 0.32, '#2c3129', 0.012);
    body.restore();
  };
  for (const [x, y] of [[-0.62, -0.66], [0.62, -0.62], [0.4, -1.04]]) card(x, y, rng.float() * 2 - 1);
  // The case: shoulders, and a narrow foot.
  along(body, [[-0.32, -0.72], [0.32, -0.72], [0.82, -0.36], [0.86, 0.42], [0.42, 0.86], [0.36, 1.32], [-0.36, 1.32], [-0.42, 0.86], [-0.86, 0.42], [-0.82, -0.36]]);
  body.closePath();
  shade(body, -0.72, 1.32, ['#8a6a40', '#4a3520', '#17110b'], 0.04);
  const drawers: Array<[number, number, number]> = [];
  for (let row = 0; row < 6; row++) {
    const n = [3, 4, 4, 4, 2, 2][row];
    for (let i = 0; i < n; i++) drawers.push([(i - (n - 1) / 2) * 0.38, -0.42 + row * 0.3, row]);
  }
  for (const [x, y] of drawers) {
    along(body, [[x - 0.16, y - 0.115], [x + 0.16, y - 0.115], [x + 0.16, y + 0.115], [x - 0.16, y + 0.115]]);
    body.closePath();
    shade(body, y - 0.12, y + 0.12, ['#7d5c36', '#33230f'], 0.022);
    body.fillStyle = PAPER[1];
    body.fillRect(x - 0.08, y - 0.07, 0.16, 0.06);
    body.fillStyle = '#d2a558';
    oval(body, x, y + 0.05, 0.035, 0.025);
    body.fill();
  }
  // Three stand open, and something in them has the light on.
  for (const [i, long] of [[4, 0.2], [9, 0.26], [15, 0.16]]) {
    const [x, y] = drawers[i];
    body.fillStyle = '#060504';
    body.fillRect(x - 0.16, y - 0.115, 0.32, 0.23);
    glowing(s, '#ffc45c', 0.12, (ctx) => ctx.fillRect(x - 0.13, y - 0.09, 0.26, 0.05));
    card(x - 0.03, y - 0.08, -0.1, 0.12);
    along(body, [[x - 0.18, y + long - 0.1], [x + 0.18, y + long - 0.1], [x + 0.18, y + long + 0.12], [x - 0.18, y + long + 0.12]]);
    body.closePath();
    shade(body, y + long - 0.1, y + long + 0.12, ['#a37c49', '#4a3319'], 0.024);
  }
  // Arms, jointed once too often, each with a card.
  body.lineCap = body.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const arm: Line = side < 0 ? [[-0.7, -0.24], [-1.02, 0.02], [-0.86, 0.42], [-0.56, 0.56]] : [[0.7, -0.24], [1, -0.4], [0.94, 0.1], [0.72, 0.5]];
    for (const [width, ink] of [[0.14, '#070605'], [0.08, '#8f9a80'], [0.025, '#d8dcc0']] as const) {
      body.lineWidth = width;
      body.strokeStyle = ink;
      along(body, arm);
      body.stroke();
    }
    const [x, y] = arm[3];
    card(x, y + 0.08, side * 0.4, 0.17);
  }
  // The head: a face that is mostly lens.
  blob(body, twofold([0, -1.36, 0.27, -1.3, 0.3, -0.98, 0.16, -0.64, 0, -0.62]));
  shade(body, -1.36, -0.62, ['#c9cbb0', '#7c8570', '#2b322a'], 0.035);
  oval(body, 0, -1.03, 0.23, 0.23);
  shade(body, -1.26, -0.8, ['#d8ac60', '#4c3312'], 0.02);
  oval(body, 0, -1.03, 0.175, 0.175);
  body.fillStyle = '#040605';
  body.fill();
  glowing(s, LAMP, 0.16, (ctx) => {
    ctx.beginPath();
    ctx.arc(0, -1.03, 0.13, 0, TAU);
    ctx.fill();
  });
  s.lit.fillStyle = '#2a1604';
  oval(s.lit, 0, -1.03, 0.03, 0.1);
  s.lit.fill();
};

/** Ten cells, four across: an eye the width of a table, lidded in bindings, that has not looked away from the page in a long time. */
const reader: Painter = (s) => {
  const { body, lit, phase } = s;
  const rng = rngOf({ rng: 21 });
  // All but the iris is drawn too wide, and drawn in.
  const narrow = 0.83;
  body.save();
  body.scale(narrow, 1);
  // Leaves stand round it for lashes, longer as it is hurt.
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 30; i++) {
      const a = ((i + ring / 2) / 30) * TAU;
      const [x, y] = [Math.cos(a) * 2.28, Math.sin(a) * 1.16];
      body.save();
      body.translate(x, y);
      body.rotate(Math.atan2(y * 2.2, x) + (rng.float() - 0.5) * 0.4);
      const long = 0.28 + rng.float() * (0.18 + phase * 0.05);
      blob(body, [-0.3, -0.13, long, -0.1, long + 0.05, 0.08, -0.3, 0.13]);
      const pale = ring ? PAPER : ['#8f8765', '#2c2b20'];
      body.fillStyle = linear(body, -0.3, 0, long, 0, [[0, pale.at(-1)!], [1, pale[0]]]);
      body.fill();
      body.lineWidth = 0.02;
      body.strokeStyle = '#0a0f0c';
      body.stroke();
      writing(body, -0.1, long - 0.02, -0.03, 2, 0.055, 'rgba(24,30,24,0.6)', 0.012);
      body.restore();
    }
  }
  // The lids: old green leather, over every cell it holds.
  body.strokeStyle = '#050a08';
  mass(body, s.cells.map(({ x, y }) => ({ x: x / narrow, y })), 0.4);
  const lids = twofold([0, -1.42, 1.3, -1.34, 2.5, -0.5, 2.62, 0.06, 2.3, 0.6, 1.3, 1.34, 0, 1.44]);
  blob(body, lids);
  shade(body, -1.36, 1.36, ['#5f8a74', '#264a3d', '#10231d', '#1d3a30'], 0.05);
  body.save();
  body.clip();
  for (let i = 0; i < 5; i++) {
    for (const [dy, ink] of [[0, 'rgba(3,8,6,0.6)'], [0.03, 'rgba(160,214,186,0.2)']] as const) {
      body.lineWidth = 0.035;
      body.strokeStyle = ink;
      for (const up of [-1, 1]) {
        body.beginPath();
        body.moveTo(-2.4, up * 0.1 + dy);
        body.bezierCurveTo(-1.2, up * (0.98 + i * 0.17) + dy, 1.2, up * (0.98 + i * 0.17) + dy, 2.4, up * 0.1 + dy);
        body.stroke();
      }
    }
  }
  body.restore();
  // Studs along the binding.
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) / 22) * TAU;
    oval(body, Math.cos(a) * 2.22, Math.sin(a) * 1.12, 0.05, 0.05);
    body.fillStyle = radial(body, Math.cos(a) * 2.22 - 0.015, Math.sin(a) * 1.12 - 0.02, 0.06, [[0, '#ffe2a0'], [1, '#6b4a1c']]);
    body.fill();
  }
  // The white of it is a page, written on right round.
  const open = 0.84 + phase * 0.05;
  const almond = (ctx: Ctx, k = 1): void => {
    ctx.beginPath();
    ctx.moveTo(-2.02 * k, 0.04);
    ctx.bezierCurveTo(-1.1, -open * 1.32 * k, 1.1, -open * 1.32 * k, 2.02 * k, 0.04);
    ctx.bezierCurveTo(1.1, open * 1.3 * k, -1.1, open * 1.3 * k, -2.02 * k, 0.04);
    ctx.closePath();
  };
  almond(body);
  body.fillStyle = radial(body, 0, 0, 2, [[0, '#f6ecc9'], [0.5, '#d8cb9d'], [0.8, '#8c835d'], [1, '#2f3323']]);
  body.fill();
  body.save();
  body.clip();
  body.strokeStyle = 'rgba(38,40,28,0.62)';
  for (let r = 0.86; r < 2.05; r += 0.115) {
    body.lineWidth = 0.032;
    body.setLineDash([0.05 + rng.float() * 0.05, 0.03, 0.13, 0.05]);
    oval(body, 0, 0, r, r * 0.86);
    body.stroke();
  }
  body.setLineDash([]);
  // Ink comes up through the page as it is hurt.
  for (let i = 0; i < phase * 9; i++) {
    const a = rng.float() * TAU;
    let [x, y] = [Math.cos(a) * 2, Math.sin(a) * 0.9];
    const vein: Line = [[x, y]];
    for (let k = 0; k < 4; k++) vein.push([(x = x * 0.82 + (rng.float() - 0.5) * 0.16), (y = y * 0.82 + (rng.float() - 0.5) * 0.16)]);
    along(body, vein);
    body.lineWidth = 0.03 + 0.02 * phase * rng.float();
    body.strokeStyle = i % 3 ? '#0c1614' : '#5a1a14';
    body.stroke();
  }
  // The upper lid keeps the light off.
  body.fillStyle = linear(body, 0, -1, 0, 0.1, [[0, 'rgba(4,10,8,0.85)'], [1, 'rgba(4,10,8,0)']]);
  body.fillRect(-2.2, -1.2, 4.4, 1.4);
  body.restore();
  almond(body);
  body.lineWidth = 0.09;
  body.strokeStyle = '#0a1410';
  body.stroke();
  almond(body, 1.03);
  body.lineWidth = 0.03;
  body.strokeStyle = '#9a7a40';
  body.stroke();
  body.restore();

  // The iris is a lamp somebody left on.
  const wide = 0.7 + phase * 0.03;
  oval(body, 0, 0, wide + 0.05, wide + 0.05);
  body.fillStyle = '#120c04';
  body.fill();
  lit.save();
  lit.scale(narrow, 1);
  almond(lit);
  lit.scale(1 / narrow, 1);
  lit.clip();
  oval(lit, 0, 0, wide, wide);
  lit.shadowColor = '#ffb640';
  lit.shadowBlur = s.px * (0.25 + phase * 0.12);
  lit.fillStyle = radial(lit, 0, 0.1, wide, [[0, '#fff3c4'], [0.45, '#ffc858'], [0.8, phase > 1 ? '#e0641c' : '#b9761c'], [1, '#3e2408']]);
  lit.fill();
  lit.shadowBlur = 0;
  lit.lineWidth = 0.022;
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    along(lit, [[Math.cos(a) * 0.34, Math.sin(a) * 0.34], [Math.cos(a + 0.05) * (0.5 + rng.float() * 0.2), Math.sin(a + 0.05) * (0.5 + rng.float() * 0.2)]]);
    lit.strokeStyle = i % 2 ? 'rgba(80,40,6,0.6)' : 'rgba(255,246,206,0.55)';
    lit.stroke();
  }
  // The pupil is a keyhole at first, and then a door.
  lit.fillStyle = '#030504';
  const gape = 0.17 + phase * 0.07;
  oval(lit, 0, -0.1, gape, gape * (1.1 + phase * 0.12));
  lit.fill();
  along(lit, [[-gape * 0.5, -0.05], [gape * 0.5, -0.05], [gape * 0.95, 0.4 + phase * 0.05], [-gape * 0.95, 0.4 + phase * 0.05]]);
  lit.fill();
  lit.fillStyle = 'rgba(255,255,240,0.9)';
  oval(lit, -0.26, -0.3, 0.1, 0.06, -0.6);
  lit.fill();
  lit.restore();
  // It weeps what it has read.
  for (const [x, long] of [[-1.05, 0.5], [0.7, 0.62], [-0.3, 0.42], [1.4, 0.4], [-1.6, 0.36]].slice(0, 1 + phase * 2)) {
    drip(body, x * narrow, Math.sqrt(1 - (x / 2.2) ** 2) * 0.84, long + phase * 0.08, 0.1);
    shade(body, 0.6, 1.5, ['#020404', '#2b5a52'], 0.02);
  }
  if (phase > 1) {
    glowing(s, '#ff8a3c', 0.14, (ctx) => {
      ctx.lineWidth = 0.04;
      for (const crack of [[[-2.3, -0.3], [-1.9, -0.62], [-1.96, -0.86], [-1.5, -1.1]], [[1.2, -1.24], [1.5, -0.94], [1.86, -0.8], [2.2, -0.36]], [[1.7, 0.92], [1.36, 0.94], [1.16, 1.2]]] as Line[]) {
        along(ctx, crack.map(([x, y]) => [x * narrow, y]));
        ctx.stroke();
      }
    });
  }
};

const one = { x: 0.5, y: 0.5 };
export const portraits: Record<string, PortraitArt> = {
  'ink-leech': { paint: inkLeech, reach: one, aura: 'green' },
  'page-moth': { paint: pageMoth, reach: one, aura: 'pale' },
  'drowned-clerk': { paint: drownedClerk, reach: one, aura: 'ash' },
  settling: { paint: settling, reach: one, aura: 'green' },
  'shut-book': { paint: shutBook, reach: one, aura: 'gold' },
  indexer: { paint: indexer, reach: { x: 1, y: 1.366 }, aura: 'gold' },
  reader: { paint: reader, reach: { x: 2, y: 1.366 }, aura: 'gold' },
};
