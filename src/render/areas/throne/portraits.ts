// The household of the Lightless Throne. What the names below mean is in ../../portrait-kit. All of it is cold iron and cold
// cloth. The only gold is on the First Lampwright, and there is more of it to be seen the nearer it is to its end.
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { along, eye, glowing, oval, type Line, type Painter, type PortraitArt } from '../../portrait-kit';

type Stops = Array<[number, string]>;
const IRON: Stops = [[0, '#c3d0dc'], [0.35, '#59646f'], [1, '#14171c']];
const CLOTH: Stops = [[0, '#7d8894'], [0.4, '#343b45'], [1, '#0e1014']];
const GOLD: Stops = [[0, '#e2c583'], [0.45, '#8b6a34'], [1, '#2a1d0c']];
const INK = '#07080b';
const COLD = '#dcecff';

/** The right side of an outline from the top down, and its mirror. */
const both = (half: Line): Line => [...half, ...half.map(([x, y]): [number, number] => [-x, y]).reverse()];

/** A closed outline with its corners rounded off. */
function soft(ctx: Ctx, p: Line): void {
  const mid = (i: number): [number, number] => [(p[i % p.length][0] + p[(i + 1) % p.length][0]) / 2, (p[i % p.length][1] + p[(i + 1) % p.length][1]) / 2];
  ctx.beginPath();
  ctx.moveTo(...mid(p.length - 1));
  p.forEach((at, i) => ctx.quadraticCurveTo(...at, ...mid(i)));
  ctx.closePath();
}
/** Fills an outline from its top to its foot, and lines it in ink. Rounded, unless it is `hard`. */
function cut(ctx: Ctx, p: Line, stops: Stops, hard = false): void {
  if (hard) along(ctx, p);
  else soft(ctx, p);
  ctx.closePath();
  const ys = p.map(([, y]) => y);
  ctx.fillStyle = linear(ctx, -0.2, Math.min(...ys), 0.2, Math.max(...ys), stops);
  ctx.fill();
  ctx.lineWidth = 0.03;
  ctx.strokeStyle = INK;
  ctx.stroke();
}
function lines(ctx: Ctx, colour: string, width: number, ...all: Line[]): void {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  for (const p of all) {
    along(ctx, p);
    ctx.stroke();
  }
}
const pit = (ctx: Ctx, x: number, y: number, rx: number, ry: number, turn = 0): void => {
  oval(ctx, x, y, rx, ry, turn);
  ctx.fillStyle = INK;
  ctx.fill();
};

/** A door that stands guard: a shut shield as tall as itself, a helm over it, and a blade across the way. */
const doorward: Painter = (s) => {
  const { body } = s;
  lines(body, INK, 0.11, [[-0.46, 0.48], [0.4, -0.5]]);
  lines(body, '#6a7480', 0.05, [[-0.46, 0.48], [0.4, -0.5]]);
  cut(body, [[0.24, -0.5], [0.5, -0.62], [0.56, -0.26], [0.38, -0.36]], [[0, '#dfe8f0'], [1, '#6a7480']], true);
  cut(body, both([[0, -0.5], [0.16, -0.42], [0.22, -0.2], [0.18, 0]]), IRON);
  cut(body, both([[0.3, -0.12], [0.36, 0.3], [0.24, 0.5]]), [[0, '#77828e'], [0.5, '#2c323a'], [1, '#101216']], true);
  lines(body, INK, 0.03, [[0, -0.1], [0, 0.48]], [[-0.33, 0.1], [0.33, 0.1]], [[-0.31, 0.34], [0.31, 0.34]]);
  body.fillStyle = '#aebac6';
  for (const x of [-0.24, 0.24]) for (const y of [0, 0.22, 0.42]) {
    oval(body, x * (1 - y * 0.25), y, 0.024, 0.024);
    body.fill();
  }
  pit(body, 0, -0.25, 0.15, 0.04);
  glowing(s, COLD, 0.1, (ctx) => ctx.fillRect(-0.11, -0.262, 0.22, 0.026));
};

/** All ruff and mask. The mask is held up on a stick, and behind it there is nobody. */
const courtier: Painter = (s) => {
  const { body } = s;
  cut(body, both([[0.1, 0], [0.32, 0.26], [0.42, 0.5]]), CLOTH);
  body.save();
  body.translate(0, 0.02);
  for (const [r, shade] of [[0.5, '#8794a2'], [0.4, '#d6dee6']] as const) {
    body.beginPath();
    for (let i = 0; i < 36; i++) body.lineTo(Math.cos((i / 36) * TAU) * r * (i % 2 ? 0.86 : 1), Math.sin((i / 36) * TAU) * r * 0.52 * (i % 2 ? 0.86 : 1));
    body.closePath();
    body.fillStyle = shade;
    body.fill();
    body.lineWidth = 0.02;
    body.strokeStyle = '#272d35';
    body.stroke();
  }
  body.restore();
  lines(body, '#59646f', 0.035, [[0.1, -0.1], [0.3, 0.46]]);
  cut(body, both([[0, -0.52], [0.2, -0.46], [0.23, -0.2], [0.12, 0.03], [0, 0.07]]), [[0, '#ffffff'], [0.6, '#b4bfca'], [1, '#6a7480']]);
  for (const side of [-1, 1]) pit(body, side * 0.09, -0.24, 0.052, 0.034, side * -0.5);
  lines(body, INK, 0.022, [[-0.07, -0.05], [0, -0.03], [0.09, -0.08]], [[0, -0.2], [0.02, -0.12]]);
  glowing(s, COLD, 0.07, (ctx) => {
    oval(ctx, 0.09, -0.24, 0.016, 0.016);
    ctx.fill();
  });
};

/** The cap from the end of a long pole, come down on something that is still looking out from under it. */
const snuffer: Painter = (s) => {
  const { body } = s;
  lines(body, INK, 0.09, [[0.04, -0.34], [0.34, -0.56]]);
  lines(body, '#8d99a5', 0.04, [[0.04, -0.34], [0.34, -0.56]]);
  for (const x of [-0.24, -0.08, 0.1, 0.26]) cut(body, [[x - 0.05, 0.2], [x + 0.05, 0.2], [x * 1.25 + 0.03, 0.5], [x * 1.25 - 0.03, 0.5]], CLOTH);
  pit(body, 0, 0.24, 0.4, 0.13);
  cut(body, both([[0, -0.46], [0.07, -0.34], [0.16, 0.02], [0.45, 0.22], [0.3, 0.3]]), IRON);
  pit(body, 0, 0.23, 0.31, 0.075);
  lines(body, 'rgba(225,238,250,0.6)', 0.022, [[-0.05, -0.3], [-0.13, 0], [-0.3, 0.17]]);
  glowing(s, COLD, 0.12, (ctx) => {
    for (const side of [-1, 1]) eye(ctx, side * 0.12, 0.235, 0.062, side * 0.3);
  });
  // What it last put out.
  s.lit.save();
  s.lit.globalAlpha = 0.45;
  lines(s.lit, '#aebdca', 0.03, [[-0.02, -0.46], [-0.08, -0.56], [0, -0.64], [-0.05, -0.72]]);
  s.lit.restore();
};

/** A hat, a handbell, and a mouth that has never once been shut. */
const crier: Painter = (s) => {
  const { body } = s;
  cut(body, both([[0.16, 0.2], [0.44, 0.34], [0.5, 0.52]]), CLOTH);
  // The bell, held up.
  lines(body, INK, 0.1, [[0.34, 0.4], [0.42, 0.06]]);
  lines(body, '#59646f', 0.06, [[0.34, 0.4], [0.42, 0.06]]);
  cut(body, [[0.37, -0.22], [0.47, -0.22], [0.5, 0], [0.57, 0.1], [0.27, 0.1], [0.34, 0]], IRON, true);
  pit(body, 0.42, 0.13, 0.045, 0.035);
  cut(body, both([[0, -0.36], [0.26, -0.24], [0.27, 0.12], [0.16, 0.38], [0, 0.42]]), [[0, '#6a7480'], [0.5, '#c3d0dc'], [1, '#59646f']]);
  pit(body, 0, 0.17, 0.155, 0.2);
  for (const side of [-1, 1]) lines(body, INK, 0.035, [[side * 0.19, -0.13], [side * 0.08, -0.09]]);
  cut(body, both([[0, -0.6], [0.2, -0.4], [0.5, -0.34], [0.34, -0.2], [0, -0.24]]), CLOTH);
  lines(body, 'rgba(225,238,250,0.55)', 0.024, [[-0.44, -0.33], [-0.2, -0.37], [-0.03, -0.53]]);
  glowing(s, COLD, 0.1, (ctx) => {
    oval(ctx, 0, 0.23, 0.07, 0.1);
    ctx.fill();
  });
};

/** One cell, two, one: a long robe and small head, sleeves that meet, a staff, and every key in the house. */
const chamberlain: Painter = (s) => {
  const { body } = s;
  lines(body, INK, 0.12, [[0.74, -0.9], [0.62, 1.2]]);
  lines(body, '#77828e', 0.055, [[0.74, -0.9], [0.62, 1.2]]);
  oval(body, 0.745, -0.98, 0.11, 0.11);
  body.fillStyle = radial(body, 0.71, -1.02, 0.14, [[0, '#ffffff'], [1, '#59646f']]);
  body.fill();
  cut(body, both([[0.12, -0.86], [0.36, -0.62], [0.9, 0], [1, 0.36], [0.56, 0.5], [0.4, 1], [0.52, 1.42], [0.2, 1.34]]), CLOTH);
  // The robe hangs open on nothing.
  cut(body, both([[0.08, -0.6], [0.2, 0.2], [0.16, 1.36]]), [[0, '#1b1f26'], [1, '#050608']]);
  lines(body, 'rgba(5,6,8,0.7)', 0.05, [[0.34, 0.62], [0.3, 1.34]], [[-0.34, 0.62], [-0.3, 1.34]], [[0.62, -0.18], [0.7, 0.36]], [[-0.62, -0.18], [-0.7, 0.36]]);
  lines(body, 'rgba(195,208,220,0.4)', 0.025, [[-0.2, -0.76], [-0.74, -0.14], [-0.94, 0.2]], [[-0.42, 0.7], [-0.44, 1.3]]);
  cut(body, both([[0.1, 0.14], [0.52, 0.06], [0.56, 0.34], [0.12, 0.42]]), IRON);
  // A chain of office, link by link.
  body.lineWidth = 0.032;
  body.strokeStyle = '#c3d0dc';
  for (let i = 0; i <= 12; i++) {
    const t = i / 6 - 1;
    oval(body, t * 0.44, -0.12 - 0.44 * t * t, 0.05, 0.036, t);
    body.stroke();
  }
  // The keys.
  oval(body, 0, 0.6, 0.17, 0.17);
  body.lineWidth = 0.045;
  body.stroke();
  for (const [turn, long] of [[-0.7, 0.4], [-0.3, 0.52], [0.05, 0.46], [0.4, 0.54], [0.8, 0.38]]) {
    body.save();
    body.translate(0, 0.6);
    body.rotate(turn);
    lines(body, INK, 0.07, [[0, 0.16], [0, 0.16 + long]]);
    lines(body, '#aebac6', 0.036, [[0, 0.16], [0, 0.16 + long], [0.09, 0.16 + long]], [[0, 0.07 + long], [0.07, 0.07 + long]]);
    body.restore();
  }
  // A long pale head, and a flat cap.
  cut(body, both([[0, -1.24], [0.17, -1.2], [0.19, -0.94], [0.07, -0.64]]), [[0, '#59646f'], [0.45, '#d6dee6'], [1, '#6a7480']]);
  cut(body, both([[0.26, -1.34], [0.3, -1.18], [0.17, -1.12]]), CLOTH, true);
  for (const side of [-1, 1]) pit(body, side * 0.08, -0.96, 0.045, 0.065, side * 0.3);
  lines(body, INK, 0.02, [[-0.05, -0.76], [0.05, -0.76]]);
  glowing(s, COLD, 0.12, (ctx) => {
    for (const side of [-1, 1]) {
      oval(ctx, side * 0.08, -0.95, 0.02, 0.03);
      ctx.fill();
    }
  });
};

/**
 * Head, shoulders and knees, on a high-backed chair, with both hands round a cup in its lap: the cell between the knees,
 * which is not its own and is left clear. It was a lamp once. At first there is nothing under the hood but a glint. Then
 * the gold begins to show, and at the last it is alight.
 */
const lampwright: Painter = (s) => {
  const { body, phase } = s;
  // The chair, whose back runs up past it in spires.
  cut(body, both([[0, -1.62], [0.1, -1.36], [0.42, -1.3], [0.5, -1.74], [0.6, -1.26], [0.92, -1.06], [1, -1.5], [1.1, -0.96], [1.12, 0.3], [1.5, 0.34], [1.5, 0.52], [1.4, 0.56], [1.44, 1.44], [1.18, 1.44]]), [[0, '#4a535e'], [0.4, '#1c2027'], [1, '#0a0b0e']], true);
  lines(body, 'rgba(174,189,202,0.35)', 0.02, ...[-1, 1].flatMap((x): Line[] => [[[x * 0.98, -0.9], [x * 1, 0.28]], [[x * 0.5, -1.2], [x * 0.5, -0.9]], [[x * 1.14, 0.42], [x * 1.46, 0.42]]]));
  // The cloak, over the shoulders and down over the knees.
  const cloak = both([[0, -1.3], [0.3, -1.2], [0.44, -0.72], [0.86, -0.34], [1.02, 0.2], [1.36, 0.62], [1.4, 1.2], [1.12, 1.42], [0.72, 1.34], [0.58, 0.9], [0.44, 0.44], [0, 0.3]]);
  cut(body, cloak, [[0, '#6b727b'], [0.3, '#363c45'], [0.7, '#1a1d23'], [1, '#0c0d11']]);
  lines(body, 'rgba(4,5,7,0.65)', 0.05, ...[-1, 1].flatMap((x): Line[] => [[[x * 0.4, -0.6], [x * 0.66, 0], [x * 0.74, 0.5]], [[x * 0.9, 0], [x * 1.06, 0.6], [x * 1.02, 1.3]], [[x * 0.8, 0.6], [x * 0.84, 1.26]]]));
  lines(body, 'rgba(195,208,220,0.4)', 0.022, [[-0.32, -1.14], [-0.44, -0.74], [-0.84, -0.32], [-1, 0.18], [-1.32, 0.62]]);
  // Its hem, and the clasp of the trade.
  lines(body, '#8b6a34', 0.045, ...[-1, 1].map((x): Line => [[x * 0.1, -0.52], [x * 0.24, -0.1], [x * 0.5, 0.36], [x * 0.64, 0.9], [x * 0.76, 1.3]]));
  cut(body, both([[0, -0.62], [0.12, -0.5], [0, -0.36]]), GOLD, true);
  // The dark of the hood, and a lamp's cage in it where a face would be.
  cut(body, both([[0, -1.18], [0.24, -1.04], [0.25, -0.78], [0, -0.58]]), [[0, '#0b0c0f'], [1, '#000000']]);
  const flame = (ctx: Ctx, k: number): void => {
    ctx.beginPath();
    ctx.moveTo(0, -0.86 - 0.2 * k);
    ctx.quadraticCurveTo(0.17 * k, -0.84, 0, -0.86 + 0.13 * k);
    ctx.quadraticCurveTo(-0.17 * k, -0.84, 0, -0.86 - 0.2 * k);
    ctx.fill();
  };
  if (phase === 0) {
    glowing(s, COLD, 0.12, (ctx) => {
      for (const side of [-1, 1]) eye(ctx, side * 0.09, -0.88, 0.045, side * 0.25);
    });
  } else {
    glowing(s, phase > 1 ? '#ffc45a' : '#a8761e', 0.14 + 0.1 * phase, (ctx) => flame(ctx, 0.55 + 0.28 * phase));
    glowing(s, phase > 1 ? '#fffbe6' : '#ffdf9a', 0.05, (ctx) => flame(ctx, 0.22 + 0.2 * phase));
  }
  // The bars stand before the light, so they are on its layer too.
  for (const ctx of phase > 0 ? [body, s.lit] : [body]) lines(ctx, '#5d4522', 0.028, ...[-0.15, 0, 0.15].map((x): Line => [[x * 0.5, -1.1], [x, -0.86], [x * 0.7, -0.64]]));
  // Light finds its way out through the seams.
  const seams: Line[] = [[[0.36, -0.5], [0.52, -0.26], [0.46, -0.04], [0.66, 0.2]], [[-0.4, -0.44], [-0.62, -0.14], [-0.54, 0.12]], [[0.98, 0.5], [1.14, 0.74], [1.06, 1.02], [1.2, 1.24]], [[-0.94, 0.3], [-1.12, 0.6], [-1.02, 0.88], [-1.16, 1.18]], [[0.12, -0.2], [0.02, 0], [0.14, 0.2]], [[-0.78, 0.7], [-0.72, 0.96], [-0.86, 1.2]]];
  if (phase > 0) glowing(s, '#ffce74', 0.1, (ctx) => lines(ctx, '#ffce74', 0.014 + 0.01 * phase, ...seams.slice(0, phase * 3)));
  // Arms come forward out of the sleeves. Its own sling hangs from a wrist.
  for (const side of [-1, 1]) cut(body, [[side * 0.5, 0.2], [side * 0.9, 0.36], [side * 0.92, 0.8], [side * 0.6, 0.86], [side * 0.56, 0.5]], [[0, '#4b5561'], [1, '#16191f']]);
  body.lineWidth = 0.024;
  body.strokeStyle = '#b08a48';
  for (let i = 0; i < 9; i++) {
    oval(body, 0.78 + Math.sin(i * 0.5) * 0.1, 0.62 + i * 0.09, i % 2 ? 0.018 : 0.038, 0.05);
    body.stroke();
  }
  // The cup, open in the middle for what is in it.
  body.globalCompositeOperation = 'destination-out';
  oval(body, 0, 0.866, 0.49, 0.49);
  body.fill();
  body.globalCompositeOperation = 'source-over';
  body.beginPath();
  body.arc(0, 0.866, 0.52, -0.1, Math.PI + 0.1);
  body.lineWidth = 0.075;
  body.strokeStyle = linear(body, -0.5, 0, 0.5, 0, [[0, '#2a1d0c'], [0.35, '#e2c583'], [1, '#3a2912']]);
  body.stroke();
  // The hands go round it, over the rim.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 2 - side * (1.42 - i * 0.24);
      oval(body, Math.cos(a) * 0.6, 0.866 + Math.sin(a) * 0.6, 0.15, 0.056, a + side * 0.25);
      body.fillStyle = linear(body, 0, 0.7, 0, 1.5, [[0, '#e6dfcd'], [1, '#8b8371']]);
      body.fill();
      body.lineWidth = 0.02;
      body.strokeStyle = INK;
      body.stroke();
    }
  }
  if (phase > 1) s.wicks.push({ x: -0.5, y: -1.72, size: 0.2 }, { x: 0.5, y: -1.72, size: 0.2 }, { x: 0, y: -1.6, size: 0.26 });
};

const ONE = { x: 0.5, y: 0.5 };
export const portraits: Record<string, PortraitArt> = {
  doorward: { paint: doorward, reach: ONE, aura: 'pale' },
  courtier: { paint: courtier, reach: ONE, aura: 'white' },
  snuffer: { paint: snuffer, reach: ONE, aura: 'ash' },
  crier: { paint: crier, reach: ONE, aura: 'pale' },
  chamberlain: { paint: chamberlain, reach: { x: 1, y: 1.366 }, aura: 'pale' },
  'first-lampwright': { paint: lampwright, reach: { x: 1.5, y: 1.366 }, aura: 'gold' },
};
