// The Gloam of the Foundry: black iron, what is molten in it, and verdigris. What the names below mean is in ../../portrait-kit.
import { rngOf } from '../../../core/rng';
import { linear, radial, TAU, type Ctx } from '../../canvas';
import { along, eye, glowing, oval, type Line, type Painter, type PortraitArt, type Stage } from '../../portrait-kit';

const BLACK = '#08080a';
const HOT = '#ff7a22';
const WHITE_HOT = '#ffe2a4';
/** From the light above to the dark under it. */
type Metal = readonly [light: string, middle: string, dark: string];
const IRON: Metal = ['#7f8890', '#343a42', '#101216'];
const BRONZE: Metal = ['#c49a5c', '#5d4527', '#17110d'];
const HIDE: Metal = ['#86603f', '#3d2a20', '#130d0c'];

/** Points down the right side from the top, and the same back up the left. */
const both = (right: Line): Line => [...right, ...right.map(([x, y]): [number, number] => [-x, y]).reverse()];

/** A closed outline with its corners worn off: it runs through the middles of the sides. */
function worn(ctx: Ctx, points: Line): void {
  const middle = (i: number): [number, number] => {
    const [a, b] = [points[i % points.length], points[(i + 1) % points.length]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  ctx.beginPath();
  ctx.moveTo(...middle(points.length - 1));
  points.forEach((p, i) => ctx.quadraticCurveTo(...p, ...middle(i)));
  ctx.closePath();
}

/** Fills the path there is with metal lit from above, and edges it. */
function cast(ctx: Ctx, top: number, foot: number, [light, middle, dark]: Metal, edge = 0.03): void {
  ctx.fillStyle = linear(ctx, 0, top, 0, foot, [[0, light], [0.38, middle], [1, dark]]);
  ctx.fill();
  ctx.lineWidth = edge;
  ctx.strokeStyle = BLACK;
  ctx.stroke();
}

const line = (ctx: Ctx, colour: string, width: number, points: Line): void => {
  along(ctx, points);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
};

function rivets(ctx: Ctx, at: Line, r = 0.028): void {
  for (const [x, y] of at) {
    for (const [dy, k, colour] of [[0.01, 1.3, BLACK], [0, 1, '#949da6']] as const) {
      ctx.fillStyle = colour;
      oval(ctx, x, y + dy, r * k, r * k);
      ctx.fill();
    }
  }
}

/** Something molten: a wide glow and a pale heart, of the same path. `k` is how much smaller the heart is. */
function molten(s: Stage, draw: (ctx: Ctx, k: number) => void, blur = 0.12): void {
  glowing(s, HOT, blur, (ctx) => draw(ctx, 1));
  glowing(s, WHITE_HOT, blur / 3, (ctx) => draw(ctx, 0.5));
}

const eyes = (s: Stage, x: number, y: number, r: number, slant = 0.35): void =>
  molten(s, (ctx, k) => {
    for (const side of [-1, 1]) eye(ctx, side * x, y, r * k, side * -slant);
  }, 0.08);

/** Bent double under a crucible that is too full. */
const slagBearer: Painter = (s) => {
  const { body } = s;
  // Legs, back, and the arms that hold it up.
  for (const side of [-1, 1]) {
    worn(body, [[side * 0.06, 0.2], [side * 0.3, 0.2], [side * 0.36, 0.5], [side * 0.08, 0.5]]);
    cast(body, 0.1, 0.5, HIDE);
  }
  worn(body, both([[0, -0.12], [0.34, -0.1], [0.4, 0.2], [0.24, 0.38], [0, 0.4]]));
  cast(body, -0.12, 0.42, HIDE);
  for (const side of [-1, 1]) {
    const arm: Line = [[side * 0.28, 0.16], [side * 0.47, 0.04], [side * 0.42, -0.24]];
    line(body, BLACK, 0.18, arm);
    line(body, '#5b4130', 0.12, arm);
  }
  oval(body, 0, 0.1, 0.2, 0.15);
  body.fillStyle = '#070506';
  body.fill();
  // The crucible.
  worn(body, both([[0, -0.4], [0.52, -0.42], [0.46, -0.16], [0.26, -0.02], [0, 0]]));
  cast(body, -0.44, 0.02, IRON);
  oval(body, 0, -0.36, 0.45, 0.115);
  cast(body, -0.48, -0.2, ['#9aa3ab', '#4a525b', '#22262c']);
  molten(s, (ctx, k) => {
    oval(ctx, 0, -0.36, 0.37 * (0.4 + 0.6 * k), 0.075 * k);
    ctx.fill();
  });
  glowing(s, '#ff9a3c', 0.07, (ctx) => {
    ctx.lineCap = 'round';
    for (const [x, long, wide] of [[-0.3, 0.3, 0.05], [-0.16, 0.14, 0.04], [0.25, 0.22, 0.055]]) {
      ctx.lineWidth = wide;
      along(ctx, [[x, -0.29], [x * 0.98, -0.29 + long]]);
      ctx.stroke();
    }
  });
  eyes(s, 0.08, 0.11, 0.06);
};

/** The armour came first. A bell for a helm, plate for shoulders, and a slot to look out of. */
const bellWright: Painter = (s) => {
  const { body } = s;
  worn(body, both([[0, 0.02], [0.44, -0.04], [0.56, 0.16], [0.42, 0.52], [0, 0.5]]));
  cast(body, -0.05, 0.52, IRON);
  for (const side of [-1, 1]) {
    worn(body, [[side * 0.2, 0.02], [side * 0.44, -0.12], [side * 0.6, 0.06], [side * 0.54, 0.26], [side * 0.26, 0.2]]);
    cast(body, -0.1, 0.26, ['#a5adb5', '#4a525b', '#1a1d22']);
  }
  line(body, 'rgba(190,200,210,0.35)', 0.02, [[0, 0.2], [0, 0.48]]);
  // The helm, green where the wet has been at it.
  worn(body, both([[0, -0.52], [0.16, -0.5], [0.22, -0.3], [0.27, 0], [0.4, 0.15], [0, 0.18]]));
  cast(body, -0.52, 0.2, BRONZE);
  body.save();
  body.clip();
  for (const [x, y, long] of [[-0.2, -0.24, 0.3], [-0.08, -0.45, 0.2], [0.13, -0.4, 0.42], [0.24, -0.1, 0.24]]) line(body, 'rgba(92,176,150,0.55)', 0.045, [[x, y], [x * 1.12, y + long]]);
  body.restore();
  line(body, 'rgba(240,205,140,0.6)', 0.02, [[-0.24, -0.02], [0, 0.01], [0.24, -0.02]]);
  body.fillStyle = '#050406';
  body.fillRect(-0.2, -0.2, 0.4, 0.11);
  body.fillRect(-0.025, -0.2, 0.05, 0.28);
  rivets(body, [[-0.44, 0.06], [0.44, 0.06], [-0.3, 0.38], [0.3, 0.38], [-0.14, 0.3], [0.14, 0.3]]);
  eyes(s, 0.1, -0.145, 0.07, 0.1);
};

/** Two boards, a skin between them, and a snout. It breathes for the others. */
const bellows: Painter = (s) => {
  const { body } = s;
  for (const side of [-1, 1]) {
    line(body, BLACK, 0.14, [[side * 0.12, -0.2], [side * 0.27, -0.5]]);
    line(body, '#8a6238', 0.085, [[side * 0.12, -0.2], [side * 0.27, -0.5]]);
  }
  // The skin, in folds past the boards.
  const folds: Line = Array.from({ length: 9 }, (_, i) => [(0.3 + 0.2 * Math.sin((Math.PI * (i + 1)) / 10)) * (i % 2 ? 0.86 : 1.06), -0.3 + i * 0.065]);
  along(body, both(folds));
  body.closePath();
  cast(body, -0.34, 0.3, ['#a0583a', '#54271f', '#1b0d0e']);
  for (const side of [-1, 1]) folds.forEach(([x, y], i) => i % 2 && line(body, 'rgba(8,4,5,0.8)', 0.02, [[side * x, y], [side * 0.2, y + 0.02]]));
  worn(body, both([[0, -0.4], [0.27, -0.38], [0.36, -0.12], [0.24, 0.14], [0.1, 0.32], [0, 0.32]]));
  cast(body, -0.4, 0.34, ['#a87a48', '#4f361f', '#1a100b']);
  along(body, both([[0.09, 0.26], [0.13, 0.38], [0.08, 0.52]]));
  body.closePath();
  cast(body, 0.22, 0.52, IRON);
  rivets(body, both([[0.2, -0.3], [0.26, -0.12], [0.15, 0.12]]));
  // The valve is its eye.
  oval(body, 0, -0.12, 0.155, 0.155);
  cast(body, -0.28, 0.04, IRON);
  oval(body, 0, -0.12, 0.115, 0.115);
  body.fillStyle = '#0a0405';
  body.fill();
  molten(s, (ctx, k) => {
    oval(ctx, 0, -0.12, 0.08 * k, 0.08 * k);
    ctx.fill();
    oval(ctx, 0, 0.5, 0.075 * k, 0.05 * k);
    ctx.fill();
  });
};

/** A bell's tongue that has come away and kept swinging. */
const clapper: Painter = (s) => {
  const { body } = s;
  // Where it was a moment ago, twice.
  for (const [turn, a] of [[0.62, 0.16], [0.38, 0.32]]) {
    body.save();
    body.translate(0, -0.42);
    body.rotate(turn);
    line(body, `rgba(196,154,92,${a})`, 0.09, [[0, 0], [0, 0.3]]);
    oval(body, 0, 0.44, 0.21, 0.21);
    body.fillStyle = `rgba(196,154,92,${a})`;
    body.fill();
    body.restore();
  }
  body.save();
  body.translate(0.1, -0.42);
  body.rotate(0.12);
  oval(body, 0, 0, 0.1, 0.1);
  for (const [width, colour] of [[0.09, BLACK], [0.05, '#a9803f']] as const) {
    body.lineWidth = width;
    body.strokeStyle = colour;
    body.stroke();
  }
  along(body, [[-0.05, 0.08], [0.05, 0.08], [0.1, 0.3], [-0.1, 0.3]]);
  body.closePath();
  cast(body, 0.05, 0.5, BRONZE);
  oval(body, 0, 0.46, 0.31, 0.3);
  body.fillStyle = radial(body, -0.09, 0.34, 0.44, [[0, '#e0b672'], [0.45, '#7a5a30'], [1, '#1c130d']]);
  body.fill();
  body.lineWidth = 0.03;
  body.strokeStyle = BLACK;
  body.stroke();
  // Worn flat and bright where it struck, and a mouth where it cracked.
  oval(body, -0.26, 0.48, 0.045, 0.12, 0.1);
  body.fillStyle = 'rgba(255,232,180,0.75)';
  body.fill();
  along(body, [[-0.17, 0.52], [-0.08, 0.56], [-0.02, 0.51], [0.05, 0.57], [0.12, 0.51], [0.19, 0.54], [0.08, 0.64], [-0.08, 0.64]]);
  body.closePath();
  body.fillStyle = '#0a0506';
  body.fill();
  body.restore();
  s.lit.save();
  s.lit.translate(0.05, -0.01);
  eyes(s, 0.095, 0, 0.07, 0.5);
  s.lit.restore();
};

/** An apron, a grate for a chest, and a ladle that is never empty. Painted for two cells above three. */
const founder: Painter = (s) => {
  const { body } = s;
  worn(body, both([[0, -0.62], [0.5, -0.66], [0.98, -0.4], [1.12, 0.1], [1.32, 0.9], [0.7, 0.98], [0, 0.94]]));
  cast(body, -0.66, 0.96, ['#6b7178', '#2c3036', '#0f1013'], 0.04);
  // The apron, scorched, over the boiler of it.
  along(body, both([[0.36, -0.46], [0.6, 0.1], [0.78, 0.92]]));
  body.closePath();
  cast(body, -0.5, 0.95, HIDE);
  for (const x of [-0.62, -0.3, 0.34, 0.6]) line(body, 'rgba(8,5,5,0.55)', 0.035, [[x * 0.7, 0.4], [x, 0.9]]);
  rivets(body, both([[0.5, -0.36], [0.74, -0.24], [0.88, 0.02], [1, 0.36], [1.1, 0.68]]), 0.04);
  // The grate.
  along(body, both([[0.26, -0.28], [0.34, 0], [0.26, 0.28]]));
  body.closePath();
  cast(body, -0.3, 0.3, IRON);
  glowing(s, HOT, 0.14, (ctx) => {
    along(ctx, both([[0.19, -0.2], [0.26, 0], [0.19, 0.2]]));
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, -0.2, 0, 0.2, [[0, '#a82c0c'], [0.6, HOT], [1, WHITE_HOT]]);
    ctx.fill();
  });
  for (const x of [-0.16, -0.055, 0.055, 0.16]) line(s.lit, '#120d0c', 0.045, [[x, -0.24], [x * 1.1, 0.24]]);
  // A mask with a slot in it, under a cowl.
  worn(body, both([[0, -1.02], [0.24, -1.02], [0.38, -0.7], [0.3, -0.42], [0, -0.36]]));
  cast(body, -1.02, -0.36, HIDE);
  worn(body, both([[0, -0.86], [0.24, -0.84], [0.24, -0.56], [0.1, -0.4], [0, -0.4]]));
  cast(body, -0.86, -0.4, ['#aab2b9', '#565e67', '#20242a']);
  body.fillStyle = '#050406';
  body.fillRect(-0.19, -0.74, 0.38, 0.11);
  rivets(body, both([[0.13, -0.5], [0.17, -0.8]]), 0.022);
  eyes(s, 0.09, -0.685, 0.07, 0.15);
  // Arms, the ladle across, and what runs out of it.
  const pole: Line = [[1.3, -0.5], [-0.86, 0.3]];
  line(body, BLACK, 0.13, pole);
  line(body, '#6d757e', 0.075, pole);
  for (const [from, elbow, hand] of [[[-0.8, -0.28], [-1.04, 0.24], [-0.5, 0.17]], [[0.8, -0.3], [1.14, 0.06], [0.72, -0.28]]] as Line[]) {
    line(body, BLACK, 0.31, [from, elbow, hand]);
    line(body, '#4a525b', 0.23, [from, elbow, hand]);
    line(body, 'rgba(190,200,208,0.3)', 0.05, [[from[0], from[1] - 0.06], [elbow[0], elbow[1] - 0.06]]);
    oval(body, hand[0], hand[1], 0.14, 0.12);
    cast(body, hand[1] - 0.12, hand[1] + 0.12, HIDE);
  }
  worn(body, [[-1.36, 0.14], [-0.8, 0.14], [-0.84, 0.46], [-1.06, 0.56], [-1.3, 0.46]]);
  cast(body, 0.14, 0.56, IRON);
  molten(s, (ctx, k) => {
    oval(ctx, -1.08, 0.2, 0.2 * (0.4 + 0.6 * k), 0.055 * k);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.1 * k;
    along(ctx, [[-1.27, 0.22], [-1.33, 0.4], [-1.33, 0.98]]);
    ctx.stroke();
  }, 0.14);
};

/** Half the width of the bell so far down it, from its crown at 0 to its lip at 1. */
const flare = (t: number): number => 1.32 + 0.62 * t ** 0.6 + 0.98 * t ** 5;
const CROWN = -1.86;
const LIP = 1.1;
/** Half the height of its mouth. */
const GAPE = 0.5;

/** Painted for rows of three, four, five and six cells, with the clapper under them. */
const bell: Painter = (s) => {
  const { body, lit, phase } = s;
  const rng = rngOf({ rng: 5 });
  const down = (t: number): number => CROWN + (LIP - CROWN) * t;
  const side: Line = Array.from({ length: 25 }, (_, i) => [flare(i / 24), down(i / 24)]);

  // What it was hung by, and has pulled loose.
  for (const x of [-0.72, 0, 0.72]) {
    oval(body, x, CROWN - 0.12, 0.27, 0.27);
    for (const [width, colour] of [[0.23, BLACK], [0.15, '#7d5e33'], [0.04, '#d9b06c']] as const) {
      body.lineWidth = width;
      body.strokeStyle = colour;
      body.stroke();
    }
  }
  // The mouth of it, seen from below: the rim, the dark, and the fire a long way up.
  const mouth = (ctx: Ctx, k: number): void => oval(ctx, 0, LIP, flare(1) * k, GAPE * k);
  mouth(body, 1);
  cast(body, LIP - GAPE, LIP + GAPE, ['#2a1c12', '#8a6535', '#d0a562'], 0.05);
  mouth(body, 0.92);
  body.fillStyle = '#0a0405';
  body.fill();
  mouth(lit, 0.92);
  lit.globalAlpha = 0.55 + phase * 0.2;
  lit.fillStyle = radial(lit, 0, LIP - 0.1, 2.6, [[0, phase > 1 ? WHITE_HOT : '#ff8a30'], [0.3, '#c83a0c'], [1, 'rgba(50,8,4,0)']]);
  lit.fill();
  lit.globalAlpha = 1;

  // The wall of it.
  body.beginPath();
  body.moveTo(0, CROWN - 0.2);
  body.quadraticCurveTo(1.1, CROWN - 0.2, ...side[0]);
  for (const p of side.slice(1)) body.lineTo(...p);
  body.ellipse(0, LIP, flare(1), GAPE, 0, 0, Math.PI, true);
  for (const [x, y] of [...side].reverse()) body.lineTo(-x, y);
  body.quadraticCurveTo(-1.1, CROWN - 0.2, 0, CROWN - 0.2);
  body.closePath();
  body.fillStyle = linear(body, -2.9, 0, 2.9, 0, [[0, '#120d0b'], [0.2, '#5f4526'], [0.36, '#c19352'], [0.52, '#6e5130'], [0.8, '#2b1d14'], [1, '#0e0a0a']]);
  body.fill();
  body.save();
  body.clip();
  body.fillStyle = linear(body, 0, CROWN - 0.2, 0, LIP + 0.2, [[0, 'rgba(8,7,9,0.72)'], [0.4, 'rgba(8,7,9,0.12)'], [0.8, 'rgba(8,7,9,0)'], [1, 'rgba(255,120,40,0.3)']]);
  body.fillRect(-3.1, -2.3, 6.2, 4);
  // Verdigris, run down from every ledge. The heat has it off by the end.
  for (let i = 0; i < 80 - phase * 24; i++) {
    const t = rng.pick([0.08, 0.18, 0.55, 0.72]) + rng.float() * 0.03;
    const x = (rng.float() * 2 - 1) * flare(t);
    const long = 0.12 + rng.float() * 0.62;
    body.strokeStyle = linear(body, 0, down(t), 0, down(t) + long, [[0, `rgba(96,186,158,${0.25 + rng.float() * 0.4})`], [1, 'rgba(60,130,112,0)']]);
    body.lineWidth = 0.03 + rng.float() * 0.08;
    along(body, [[x, down(t)], [x * 1.04, down(t) + long]]);
    body.stroke();
  }
  // Mouldings, and between two of them a row of small figures with their hands up.
  const ring = (t: number, width: number, colour: string): void => {
    body.beginPath();
    body.ellipse(0, down(t), flare(t), 0.1 + (GAPE - 0.1) * t ** 2, 0, Math.PI, TAU);
    body.lineWidth = width;
    body.strokeStyle = colour;
    body.stroke();
  };
  for (const t of [0.1, 0.2, 0.64, 0.8, 0.97]) {
    ring(t + 0.012, 0.09, 'rgba(8,6,6,0.75)');
    ring(t, 0.045, '#b98d50');
  }
  for (let i = -5; i <= 5; i++) {
    const a = (i / 6) * (Math.PI / 2);
    const [x, y] = [Math.sin(a) * flare(0.7), down(0.7) - 0.3 * Math.cos(a)];
    const w = 0.75 * Math.cos(a);
    for (const [shift, colour] of [[0.02, BLACK], [0, '#a57c46']] as const) {
      line(body, colour, 0.05, [[x - 0.11 * w, y - 0.13 + shift], [x, y + shift], [x + 0.11 * w, y - 0.13 + shift]]);
      line(body, colour, 0.05, [[x, y + shift], [x, y + 0.13 + shift]]);
      oval(body, x, y - 0.1 + shift, 0.045 * w, 0.045);
      body.fillStyle = colour;
      body.fill();
    }
  }
  body.restore();

  // Two flaws in the casting, which are where it looks out.
  const flaw = (dir: number): Line => [[dir * 0.34, -0.42], [dir * 0.62, -0.8 - phase * 0.05], [dir * 1.12, -0.78 - phase * 0.06], [dir * 1.3, -0.4], [dir * 1.02, -0.14], [dir * 0.62, -0.16]];
  for (const dir of [-1, 1]) {
    worn(body, flaw(dir));
    body.fillStyle = '#070405';
    body.fill();
    body.lineWidth = 0.07;
    body.strokeStyle = linear(body, 0, -0.85, 0, -0.1, [[0, '#1b120c'], [1, '#c99c5c']]);
    body.stroke();
    molten(s, (ctx, k) => {
      eye(ctx, dir * 0.8, -0.42, (0.2 + phase * 0.05) * (k + 0.1), dir * -0.35);
      // It weeps metal.
      if (k === 1) line(ctx, HOT, 0.045, [[dir * 0.86, -0.36], [dir * 0.92, 0.02 + phase * 0.26]]);
    }, 0.16);
  }
  // Teeth all round it, the near ones long. They stand in front of the fire, so they are on its layer too.
  for (const ctx of [body, lit]) {
    for (const [dir, long] of [[1, 0.2], [-1, 0.36]]) {
      for (let i = -8; i <= 8; i++) {
        const a = (i / 9) * (Math.PI / 2);
        const [x, y] = [Math.sin(a) * flare(1) * 0.95, LIP + dir * GAPE * 0.95 * Math.cos(a)];
        const w = 0.14 * Math.cos(a) + 0.03;
        along(ctx, [[x - w, y], [x + w, y], [x * 0.97, y - dir * (i % 2 ? long * 0.7 : long + phase * 0.03)]]);
        ctx.closePath();
        cast(ctx, y - 0.36, y + 0.3, ['#7d5c33', '#d8b06c', '#7d5c33'], 0.025);
      }
    }
  }
  // It splits from the lip as it is worn down.
  const cracks: Line[] = [
    [[1.5, 0.66], [1.3, 0.4], [1.5, 0.14], [1.32, -0.1]],
    [[-0.5, 0.58], [-0.36, 0.3], [-0.54, 0.06], [-0.34, -0.12]],
    [[-2, 0.72], [-1.78, 0.4], [-1.74, 0.1], [-1.48, -0.3], [-1.54, -0.7]],
    [[0.4, 0.58], [0.5, 0.2], [0.12, -0.2], [0.2, -0.8], [0, -1.2], [0.14, -1.8]],
  ];
  for (const [colour, blur, width] of [[HOT, 0.14, 0.06], [WHITE_HOT, 0.03, 0.02]] as const) {
    glowing(s, colour, blur, (ctx) => {
      for (const crack of cracks.slice(0, phase * 2)) line(ctx, colour, width * (0.7 + phase * 0.3), crack);
    });
  }

  // The tongue: the one part of it that can be stopped.
  for (const ctx of [body, lit]) {
    line(ctx, BLACK, 0.28, [[0, LIP - 0.3], [0, 1.6]]);
    line(ctx, '#6d757e', 0.17, [[0, LIP - 0.3], [0, 1.6]]);
    oval(ctx, 0, 1.74, 0.44, 0.43);
    ctx.fillStyle = radial(ctx, -0.14, 1.54, 0.66, [[0, '#ffe0a0'], [0.4, '#b0843f'], [1, '#2a1a0e']]);
    ctx.fill();
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = BLACK;
    ctx.stroke();
  }
  glowing(s, '#ffc25a', 0.12, (ctx) => {
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.ellipse(0, 1.74, 0.35, 0.34, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1.74, 0.09, 0, TAU);
    ctx.fill();
  });
};

const ONE = { x: 0.5, y: 0.5 };
export const portraits: Record<string, PortraitArt> = {
  'slag-bearer': { paint: slagBearer, reach: ONE, aura: 'warm' },
  'bell-wright': { paint: bellWright, reach: ONE, aura: 'green' },
  bellows: { paint: bellows, reach: ONE, aura: 'red' },
  clapper: { paint: clapper, reach: ONE, aura: 'gold' },
  founder: { paint: founder, reach: { x: 1.5, y: 0.933 }, aura: 'warm' },
  'bell-that-eats': { paint: bell, reach: { x: 3, y: 2.232 }, aura: 'red', outline: [18] },
};
