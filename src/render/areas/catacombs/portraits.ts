// The Gloam of the Catacombs: bone, tallow, lead and soot.
import { rngOf } from '../../../core/rng';
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { along, candle, drip, eye, glowing, oval, type Line, type Painter, type PortraitArt, type Stage } from '../../portrait-kit';
import { bone, inked, skull, soft, tallow } from './bones';

const TALLOW_LIGHT = '#ffd66b';

/** Eyes set in a skull `r` across at this place. */
function eyes(s: Stage, x: number, y: number, r: number, colour = TALLOW_LIGHT): void {
  glowing(s, colour, 0.1, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, x + side * 0.42 * r, y + 0.02 * r, 0.15 * r, 0.17 * r);
      ctx.fill();
    }
  });
}

/** Wax over an edge, in runs. */
function runs(ctx: Ctx, from: number[][]): void {
  for (const [x, y, long, wide] of from) {
    drip(ctx, x, y, long, wide);
    inked(ctx, tallow(ctx, y - 0.05, y + long * 1.8), 0.016);
  }
}

/** A niche in the wall, and whoever has it, with their fingers over the sill. */
const shelfmate: Painter = (s) => {
  const { body } = s;
  const arch = (k: number): void => soft(body, [[-0.5 * k, 0.62 * k], [-0.5 * k, -0.2 * k], [-0.42 * k, -0.56 * k], [0.42 * k, -0.56 * k], [0.5 * k, -0.2 * k], [0.5 * k, 0.62 * k]]);
  arch(1);
  inked(body, linear(body, 0, -0.5, 0, 0.5, [[0, '#8d8066'], [0.4, '#574d40'], [1, '#231e1b']]));
  arch(0.76);
  inked(body, '#080606', 0.02);
  // The stones of the arch.
  body.lineWidth = 0.02;
  body.strokeStyle = 'rgba(12,9,8,0.8)';
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.02 + i * 0.16);
    along(body, [[Math.cos(a) * 0.35, Math.sin(a) * 0.36 - 0.06], [Math.cos(a) * 0.52, Math.sin(a) * 0.52]]);
    body.stroke();
  }
  skull(body, 0, -0.03, 0.235, 0.14);
  body.fillStyle = linear(body, 0, 0.26, 0, 0.5, [[0, '#a4967a'], [1, '#3a322a']]);
  body.fillRect(-0.49, 0.29, 0.98, 0.17);
  for (const x of [-0.31, -0.22, -0.13, 0.15, 0.24, 0.33]) bone(body, x, 0.23, x + 0.01, 0.38, 0.075);
  runs(body, [[-0.42, 0.42, 0.09, 0.05], [0.02, 0.43, 0.08, 0.06], [0.4, 0.42, 0.05, 0.04]]);
  eyes(s, 0, -0.03, 0.26, '#bff08a');
};

/** A coffin of lead, soldered, with a slot left at the face. */
const leadlined: Painter = (s) => {
  const { body } = s;
  const lid = (k: number): void => {
    along(body, [[-0.22 * k, -0.52 * k], [0.22 * k, -0.52 * k], [0.46 * k, -0.2 * k], [0.27 * k, 0.52 * k], [-0.27 * k, 0.52 * k], [-0.46 * k, -0.2 * k]]);
    body.closePath();
  };
  lid(1);
  inked(body, linear(body, -0.4, -0.4, 0.4, 0.4, [[0, '#b4bcc2'], [0.35, '#727a82'], [1, '#262a30']]), 0.04);
  lid(0.78);
  inked(body, linear(body, 0.3, 0.4, -0.3, -0.4, [[0, '#8b939a'], [0.5, '#4b5259'], [1, '#30353b']]), 0.02);
  body.fillStyle = '#c8d0d6';
  for (const [x, y] of [[-0.19, -0.46], [0.19, -0.46], [-0.39, -0.19], [0.39, -0.19], [-0.31, 0.15], [0.31, 0.15], [-0.23, 0.45], [0.23, 0.45]]) {
    oval(body, x, y, 0.025, 0.025);
    body.fill();
  }
  // Folded hands, beaten into the metal.
  body.lineWidth = 0.03;
  body.strokeStyle = 'rgba(210,220,226,0.45)';
  for (const side of [-1, 1]) {
    along(body, [[side * 0.23, 0.02], [side * 0.02, 0.17], [side * -0.09, 0.12]]);
    body.stroke();
  }
  along(body, [[0, 0.22], [0, 0.38]]);
  body.stroke();
  body.fillStyle = '#07080a';
  body.fillRect(-0.24, -0.29, 0.48, 0.17);
  glowing(s, '#ff9340', 0.12, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * 0.115, -0.205, 0.08, side * -0.25);
  });
};

/** Up to the eyes in its own work, with the trowel still in its hand. */
const waller: Painter = (s) => {
  const { body } = s;
  soft(body, [[-0.3, -0.5], [0.3, -0.5], [0.42, -0.1], [0.44, 0.3], [-0.44, 0.3], [-0.42, -0.1]]);
  inked(body, linear(body, 0, -0.5, 0, 0.2, [[0, '#7c6a4e'], [1, '#1c1613']]));
  oval(body, 0, -0.17, 0.27, 0.18);
  body.fillStyle = '#080606';
  body.fill();
  const rng = rngOf({ rng: 12 });
  [[-0.5, 0.0, 3], [-0.5, 0.17, 4], [-0.5, 0.34, 3]].forEach(([left, top, n], row) => {
    for (let i = 0; i < n; i++) {
      // The top course is not finished.
      if (row === 0 && i === 1) continue;
      const wide = 1 / n;
      const k = Math.round(90 + rng.float() * 60);
      along(body, [[left + i * wide, top], [left + (i + 1) * wide, top], [left + (i + 1) * wide, top + 0.165], [left + i * wide, top + 0.165]]);
      body.closePath();
      inked(body, linear(body, 0, top, 0, top + 0.17, [[0, `rgb(${k + 34},${k + 22},${k - 4})`], [1, `rgb(${k - 34},${k - 42},${k - 54})`]]), 0.028);
    }
  });
  runs(body, [[-0.27, 0.12, 0.1, 0.05], [0.3, 0.3, 0.1, 0.05]]);
  bone(body, 0.02, 0.12, 0.2, -0.02, 0.08);
  along(body, [[0.14, 0.02], [0.52, -0.26], [0.42, 0.12]]);
  body.closePath();
  inked(body, linear(body, 0.2, -0.2, 0.5, 0.1, [[0, '#d7dde0'], [1, '#4f565c']]), 0.025);
  glowing(s, '#7cc4ff', 0.1, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * 0.12, -0.16, 0.085, side * 0.35);
  });
};

/** A bobbin of linen with a needle through it. It is not known whether there is anyone inside. */
const winder: Painter = (s) => {
  const { body } = s;
  const cloth = (): void => soft(body, [[0, -0.64], [0.12, -0.42], [0.42, -0.14], [0.4, 0.16], [0.13, 0.4], [0, 0.66], [-0.13, 0.4], [-0.4, 0.16], [-0.42, -0.14], [-0.12, -0.42]]);
  cloth();
  inked(body, radial(body, -0.12, -0.16, 0.7, [[0, '#f1e8d2'], [0.45, '#a89a80'], [1, '#2f2823']]));
  body.save();
  cloth();
  body.clip();
  for (let i = -6; i < 8; i++) {
    const y = i * 0.095;
    const lean = i % 2 ? 0.16 : -0.12;
    for (const [off, colour, width] of [[0, 'rgba(30,22,18,0.75)', 0.022], [0.025, 'rgba(255,246,222,0.4)', 0.016]] as const) {
      body.beginPath();
      body.moveTo(-0.5, y - lean + off);
      body.quadraticCurveTo(0, y + 0.1 + off, 0.5, y + lean + off);
      body.lineWidth = width;
      body.strokeStyle = colour;
      body.stroke();
    }
  }
  body.restore();
  soft(body, [[-0.27, -0.16], [0.27, -0.2], [0.25, 0.04], [-0.24, 0.07]]);
  body.fillStyle = '#0b0708';
  body.fill();
  along(body, [[-0.5, 0.36], [0.47, -0.4]]);
  body.lineWidth = 0.075;
  body.strokeStyle = '#0c0908';
  body.stroke();
  body.lineWidth = 0.04;
  body.strokeStyle = '#d9dee2';
  body.stroke();
  glowing(s, '#c88cff', 0.09, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * 0.115, -0.06, 0.07, side * 0.2);
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.moveTo(0.47, -0.4);
    ctx.bezierCurveTo(0.7, -0.1, 0.3, 0.2, 0.46, 0.44);
    ctx.bezierCurveTo(0.3, 0.6, 0.12, 0.5, 0.05, 0.36);
    ctx.stroke();
  });
};

/** What was rendered out of the rest of them, with a lid on. */
const fatJar: Painter = (s) => {
  const { body } = s;
  body.lineWidth = 0.07;
  for (const side of [-1, 1]) {
    body.strokeStyle = '#6b4a30';
    oval(body, side * 0.37, -0.1, 0.12, 0.16);
    body.stroke();
  }
  soft(body, [[-0.2, -0.36], [0.2, -0.36], [0.26, -0.24], [0.52, 0], [0.44, 0.4], [0.2, 0.54], [-0.2, 0.54], [-0.44, 0.4], [-0.52, 0], [-0.26, -0.24]]);
  inked(body, radial(body, -0.14, -0.06, 0.66, [[0, '#c98d58'], [0.5, '#7a4a2c'], [1, '#25140f']]));
  runs(body, [[-0.17, -0.28, 0.3, 0.07], [0.02, -0.28, 0.16, 0.07], [0.19, -0.28, 0.38, 0.06]]);
  soft(body, [[-0.34, -0.42], [0, -0.58], [0.34, -0.42], [0.32, -0.27], [-0.32, -0.27]]);
  inked(body, tallow(body, -0.52, -0.12));
  glowing(s, '#ffb02e', 0.13, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.13 + 0.03, 0.15, 0.05, 0.075, side * 0.25);
      ctx.fill();
    }
    ctx.lineWidth = 0.03;
    ctx.lineJoin = 'round';
    for (const crack of [[[-0.06, 0.52], [-0.02, 0.41], [-0.1, 0.33]], [[0.42, -0.02], [0.34, 0.12], [0.4, 0.24], [0.32, 0.36]], [[-0.4, 0.14], [-0.31, 0.22], [-0.36, 0.33]]] as Line[]) {
      along(ctx, crack);
      ctx.stroke();
    }
  });
  s.wicks.push({ x: 0, y: -0.49, size: 0.2 });
};

/** Under a block that was to have been carried by six. Painted for two cells above one. */
const pallBearer: Painter = (s) => {
  const { body } = s;
  // It, first: bowed legs, a coat, and the arms up either side.
  soft(body, [[-0.36, -0.1], [0.36, -0.1], [0.5, 0.3], [0.42, 0.95], [0.12, 0.9], [0, 0.72], [-0.12, 0.9], [-0.42, 0.95], [-0.5, 0.3]]);
  inked(body, linear(body, 0, -0.1, 0, 0.95, [[0, '#6b5c48'], [0.4, '#3a3129'], [1, '#120f0e']]), 0.04);
  body.lineWidth = 0.03;
  body.strokeStyle = 'rgba(214,196,150,0.22)';
  for (const x of [-0.26, -0.12, 0.12, 0.26]) {
    along(body, [[x, 0.42], [x * 1.25, 0.88]]);
    body.stroke();
  }
  along(body, [[-0.97, -0.9], [0.95, -0.92], [1, -0.12], [0.6, -0.06], [-0.55, -0.09], [-1, -0.14]]);
  body.closePath();
  inked(body, linear(body, -0.6, -0.9, 0.5, 0, [[0, '#b3a888'], [0.4, '#776d5a'], [1, '#2d2823']]), 0.045);
  // Whose it is, and that it is chipped.
  body.lineWidth = 0.035;
  for (const [off, colour] of [[0.02, 'rgba(240,228,190,0.4)'], [0, '#1c1714']] as const) {
    body.strokeStyle = colour;
    body.beginPath();
    body.rect(-0.8, -0.78 + off, 1.6, 0.52);
    body.moveTo(0.1, -0.52 + off);
    body.arc(0, -0.52 + off, 0.1, 0, TAU);
    body.moveTo(-0.17, -0.34 + off);
    body.lineTo(0.17, -0.34 + off);
    for (const side of [-1, 1]) for (const y of [-0.64, -0.52, -0.4]) {
      body.moveTo(side * 0.28, y + off);
      body.lineTo(side * (y === -0.4 ? 0.5 : 0.68), y + off);
    }
    body.stroke();
  }
  along(body, [[0.62, -0.92], [0.7, -0.74], [0.6, -0.62], [0.74, -0.44], [0.69, -0.1]]);
  body.lineWidth = 0.025;
  body.stroke();
  runs(body, [[-0.86, -0.14, 0.26, 0.09], [-0.62, -0.1, 0.12, 0.07], [0.68, -0.1, 0.3, 0.08], [0.88, -0.14, 0.14, 0.07]]);
  // The head pressed forward by the weight, and hands that have set where they hold.
  skull(body, 0, 0.13, 0.27, -0.1);
  for (const side of [-1, 1]) {
    bone(body, side * 0.4, 0.34, side * 0.56, 0.06, 0.13);
    for (let i = 0; i < 4; i++) bone(body, side * (0.4 + i * 0.09), 0.0, side * (0.41 + i * 0.095), -0.17 + Math.abs(i - 1.5) * 0.02, 0.075);
  }
  eyes(s, 0, 0.13, 0.32, '#c996ff');
};

/**
 * One of two, stood up in the wall when there was no more room to lie down. It is painted reaching to the right. Heads from
 * the shelves have set about its feet, its ribs are open, and what is sewn there runs along its arm to the other.
 */
const twin = (elder: boolean): Painter => (s) => {
  const { body, lit, phase } = s;
  for (const ctx of [body, lit]) if (!elder) ctx.scale(-1, 1);
  const tilt = elder ? 0.1 : 0.24;
  // Bones laid in a fan behind the head: a saint's, once.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.02 + i * 0.12);
    bone(body, Math.cos(a) * 0.36, -0.82 + Math.sin(a) * 0.3, Math.cos(a) * (i % 2 ? 0.94 : 0.8), -0.76 + Math.sin(a) * (i % 2 ? 0.64 : 0.54), 0.12, i % 2 ? '#a8946a' : '#cdb988');
  }
  const crown: number[][] = elder ? [[-0.56, -0.98, 0.3, 0.13], [0, -1.12, 0.3, 0.15], [0.54, -0.98, 0.24, 0.13]] : [[-0.3, -1.08, 0.2, 0.14], [0.3, -1.08, 0.34, 0.12]];
  const wicks = crown.map(([x, foot, tall, wide]) => candle(body, x, foot, tall, wide));
  // The robe, run together with the wall and the shelf.
  soft(body, [[-0.62, -0.62], [0.62, -0.62], [0.74, -0.3], [0.44, 0.1], [0.62, 0.5], [1.06, 0.9], [0.98, 1.4], [0.4, 1.34], [0, 1.42], [-0.4, 1.34], [-0.98, 1.4], [-1.06, 0.9], [-0.62, 0.5], [-0.44, 0.1], [-0.74, -0.3]]);
  inked(body, tallow(body, -0.8, 1.3), 0.045);
  body.save();
  body.clip();
  const rng = rngOf({ rng: elder ? 5 : 8 });
  for (let i = 0; i < 26; i++) {
    const x = (rng.float() - 0.5) * 2;
    const y = -0.7 + rng.float() * 1.5;
    drip(body, x, y, 0.3 + rng.float() * 0.5, 0.03 + rng.float() * 0.05);
    body.fillStyle = i % 3 ? 'rgba(255,232,170,0.16)' : 'rgba(24,14,10,0.34)';
    body.fill();
  }
  body.restore();
  // The heads at its feet.
  for (const [x, y, r, turn] of [[-0.7, 0.86, 0.2, -0.3], [0.68, 0.9, 0.2, 0.35], [-0.27, 0.98, 0.23, 0.12], [0.26, 0.78, 0.18, -0.2], [0.28, 1.18, 0.19, 0.1], [-0.72, 1.24, 0.17, 0.2]]) skull(body, x, y, r, turn, 0.62);
  runs(body, [[-0.86, 1.2, 0.3, 0.08], [-0.42, 1.24, 0.22 + phase * 0.05, 0.09], [0.06, 1.24, 0.3, 0.08], [0.5, 1.26, 0.18, 0.07], [0.84, 1.18, 0.34, 0.08]]);
  // Ribs, and the dark behind them.
  soft(body, [[-0.34, -0.5], [0.34, -0.5], [0.4, -0.1], [0.22, 0.4], [-0.22, 0.4], [-0.4, -0.1]]);
  inked(body, '#0c0707');
  bone(body, 0, -0.46, 0, 0.5, 0.1, '#a8946a');
  for (let i = 0; i < 5; i++) {
    const y = -0.4 + i * 0.16;
    const wide = 0.4 - Math.abs(i - 1) * 0.055;
    for (const [width, colour] of [[0.085, '#0c0908'], [0.05, '#d9c99e']] as const) {
      body.lineWidth = width;
      body.strokeStyle = colour;
      for (const side of [-1, 1]) {
        body.beginPath();
        body.moveTo(0, y);
        body.quadraticCurveTo(side * wide * 1.2, y - 0.03, side * wide * 0.72, y + 0.15);
        body.stroke();
      }
    }
  }
  // One arm across itself, and one held out. The nearer the end, the further.
  bone(body, -0.52, -0.42, -0.66, 0.08, 0.14);
  bone(body, -0.66, 0.08, -0.16, 0.22, 0.12);
  const [hx, hy] = [0.98 + phase * 0.12, -0.12 - phase * 0.07];
  bone(body, 0.5, -0.42, 0.68, 0.08, 0.14);
  bone(body, 0.68, 0.08, hx, hy, 0.12);
  for (let i = 0; i < 4; i++) bone(body, hx + 0.02, hy, hx + 0.2 - Math.abs(i - 1.2) * 0.03, hy - 0.16 + i * 0.1, 0.055);
  skull(body, 0, -0.78, 0.36, tilt);
  // The younger one's brow is bound, and the elder's is split.
  if (elder) {
    along(body, [[-0.1, -1.14], [-0.02, -1.0], [-0.09, -0.92], [0.01, -0.84]]);
    body.lineWidth = 0.035;
    body.strokeStyle = '#120c0a';
    body.stroke();
  } else {
    soft(body, [[-0.36, -1.06], [0.44, -0.92], [0.38, -0.78], [-0.42, -0.93]]);
    inked(body, '#cfc2a4', 0.025);
  }
  glowing(s, elder ? '#b9ee7c' : '#cc93ff', 0.14, (ctx) => {
    ctx.save();
    ctx.translate(0, -0.78);
    ctx.rotate(tilt);
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.15, 0.01, 0.042 + phase * 0.009, 0.05 + phase * 0.009);
      ctx.fill();
    }
    ctx.restore();
  });
  // Soot, thickest on the side of the wall it was stood against.
  body.globalCompositeOperation = 'source-atop';
  body.fillStyle = radial(body, 0.25, -0.35, 1.9, [[0, 'rgba(14,9,8,0)'], [0.4, 'rgba(14,9,8,0.06)'], [0.75, 'rgba(14,9,8,0.42)'], [1, 'rgba(14,9,8,0.72)']]);
  body.fillRect(-2, -2.2, 4, 4.4);
  body.globalCompositeOperation = 'source-over';
  // The thread: from what is sewn behind the ribs, down the arm, and out.
  glowing(s, '#ff5a3c', 0.1, (ctx) => {
    oval(ctx, 0.02, -0.08, 0.1 + phase * 0.03, 0.12 + phase * 0.03);
    ctx.fill();
    ctx.lineWidth = 0.022 + phase * 0.01;
    ctx.beginPath();
    ctx.moveTo(0.05, -0.08);
    ctx.bezierCurveTo(0.3, 0.3, 0.6, 0.34, 0.72, 0.1);
    ctx.quadraticCurveTo(0.84, -0.16, hx + 0.16, hy);
    ctx.stroke();
  });
  // Ribs go over what is lit behind them.
  lit.lineWidth = 0.045;
  lit.strokeStyle = '#8f7e58';
  for (const y of [-0.24, -0.08, 0.08]) {
    lit.beginPath();
    lit.moveTo(-0.2, y + 0.03);
    lit.quadraticCurveTo(0, y - 0.03, 0.2, y + 0.03);
    lit.stroke();
  }
  // It has begun to run, from the inside.
  glowing(s, '#ffb648', 0.08, (ctx) => {
    ctx.lineWidth = 0.02 + phase * 0.008;
    ctx.lineJoin = 'round';
    const seams: Line[] = [[[-0.5, 0.5], [-0.42, 0.68], [-0.52, 0.82]], [[0.46, 0.44], [0.4, 0.62], [0.5, 0.7]], [[-0.9, 1.0], [-0.84, 1.14], [-0.94, 1.26]], [[0.02, 0.6], [-0.06, 0.74], [0.04, 0.86]], [[-0.56, -0.5], [-0.5, -0.3], [-0.58, -0.16]], [[0.9, 1.04], [0.8, 1.12], [0.86, 1.28]]];
    for (const seam of seams.slice(0, phase * 3)) {
      along(ctx, seam);
      ctx.stroke();
    }
  });
  s.wicks.push(...wicks.map((w) => ({ ...w, x: elder ? w.x : -w.x })));
};

const ONE = { x: 0.5, y: 0.5 };
const TWO = { x: 1, y: 1.366 };

export const portraits: Record<string, PortraitArt> = {
  shelfmate: { paint: shelfmate, reach: ONE, aura: 'green' },
  leadlined: { paint: leadlined, reach: ONE, aura: 'red' },
  waller: { paint: waller, reach: ONE, aura: 'ash' },
  winder: { paint: winder, reach: ONE, aura: 'pale' },
  'fat-jar': { paint: fatJar, reach: ONE, aura: 'warm' },
  'pall-bearer': { paint: pallBearer, reach: { x: 1, y: 0.933 }, aura: 'ash' },
  'ossuary-elder': { paint: twin(true), reach: TWO, aura: 'gold' },
  'ossuary-younger': { paint: twin(false), reach: TWO, aura: 'gold' },
};
