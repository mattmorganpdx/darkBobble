// The slings themselves: what stands still around the cup, and what turns to the aim. Each keeps within an orb diameter
// of the cup's middle to either side, so it never reaches the controls beside it.
import type { BattleSling, ShotKind } from '../sim/types';
import { TWIN_SPREAD } from '../sim/tuning';
import { diamond, linear, radial, TAU, type Ctx } from './canvas';
import { alpha, INK } from './palette';

type Metal = Array<[number, string]>;
const BRONZE: Metal = [[0, INK.goldBright], [0.35, INK.gold], [0.7, INK.goldDark], [1, '#a98645']];
const IRON: Metal = [[0, '#b9b2a8'], [0.35, '#6e6862'], [0.7, '#2a2726'], [1, '#77706a']];
const BONE: Metal = [[0, '#fffaf0'], [0.4, '#cfc6b4'], [0.75, '#7b7264'], [1, '#d8cfc0']];
const SILVER: Metal = [[0, '#eef4fa'], [0.35, '#9fb0bf'], [0.7, '#3c4956'], [1, '#9aa9b6']];
const WOOD: Metal = [[0, '#b98a58'], [0.4, '#7c5430'], [0.75, '#382312'], [1, '#8a6038']];
const LEATHER: Metal = [[0, '#a8573f'], [0.4, '#6b2f24'], [0.75, '#2c100d'], [1, '#7a3b2c']];
const EDGE = '#140d06';

const metal = (ctx: Ctx, r: number, stops: Metal): CanvasGradient => linear(ctx, -r, -r, r, r, stops);
export const bronze = (ctx: Ctx, r: number): CanvasGradient => metal(ctx, r, BRONZE);

/** The well the loaded orb sits in, and the ring around it. */
function cup(ctx: Ctx, u: number, ring: Metal, width: number, notches: number): void {
  ctx.fillStyle = radial(ctx, 0, 0, u * 0.8, [
    [0, 'rgba(10,8,10,0.95)'],
    [1, 'rgba(24,18,14,0.9)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.78, 0, TAU);
  ctx.fill();
  ctx.lineWidth = u * width;
  ctx.strokeStyle = metal(ctx, u * 0.78, ring);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(20,12,4,0.8)';
  ctx.beginPath();
  for (let i = 0; i < notches; i++) {
    const a = (i / notches) * TAU;
    const half = width * 0.4;
    ctx.moveTo(Math.cos(a) * u * (0.78 - half), Math.sin(a) * u * (0.78 - half));
    ctx.lineTo(Math.cos(a) * u * (0.78 + half), Math.sin(a) * u * (0.78 + half));
  }
  ctx.stroke();
}

function shape(ctx: Ctx, u: number, points: Array<[number, number]>): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x * u, y * u) : ctx.moveTo(x * u, y * u)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function knob(ctx: Ctx, u: number, y: number, r: number, core = '#ffdf9a'): void {
  ctx.beginPath();
  ctx.arc(0, y * u, r * u, 0, TAU);
  ctx.fill();
  ctx.stroke();
  diamond(ctx, 0, y * u, r * u * 0.5);
  ctx.save();
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();
}

function pointer(ctx: Ctx, u: number, y: number, size: number, colour: string): void {
  ctx.fillStyle = alpha(colour, 0.85);
  ctx.beginPath();
  ctx.moveTo(0, (y - size) * u);
  ctx.lineTo(size * 0.4 * u, y * u);
  ctx.lineTo(0, (y - size * 0.27) * u);
  ctx.lineTo(-size * 0.4 * u, y * u);
  ctx.fill();
}

interface SlingArt {
  still(ctx: Ctx, u: number): void;
  /** Drawn turned to the aim. */
  turning(ctx: Ctx, u: number): void;
}

/** A brass yoke like a lyre. */
const censer: SlingArt = {
  still: (ctx, u) => cup(ctx, u, BRONZE, 0.1, 24),
  turning(ctx, u) {
    ctx.fillStyle = metal(ctx, u, BRONZE);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.2, u * 0.86);
      ctx.bezierCurveTo(side * u * 0.86, u * 0.66, side * u * 0.98, -u * 0.3, side * u * 0.5, -u * 1.02);
      ctx.bezierCurveTo(side * u * 0.72, -u * 0.34, side * u * 0.64, u * 0.42, side * u * 0.12, u * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * u * 0.5, -u * 1.02, u * 0.075, 0, TAU);
      ctx.fill();
    }
    knob(ctx, u, 0.76, 0.2);
    pointer(ctx, u, -0.9, 0.3, INK.goldBright);
  },
};

/** Iron arms with a hammer's head on each, over a bell hung mouth down. */
const hammer: SlingArt = {
  still(ctx, u) {
    cup(ctx, u, IRON, 0.17, 12);
  },
  turning(ctx, u) {
    // The bell.
    ctx.fillStyle = metal(ctx, u * 0.7, BRONZE);
    ctx.beginPath();
    ctx.moveTo(-u * 0.2, u * 0.6);
    ctx.bezierCurveTo(-u * 0.3, u * 0.84, -u * 0.34, u * 0.92, -u * 0.5, u * 1.02);
    ctx.lineTo(u * 0.5, u * 1.02);
    ctx.bezierCurveTo(u * 0.34, u * 0.92, u * 0.3, u * 0.84, u * 0.2, u * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = metal(ctx, u, IRON);
    for (const side of [-1, 1]) {
      shape(ctx, u, [[side * 0.3, 0.74], [side * 0.86, 0.36], [side * 0.86, -0.62], [side * 0.68, -0.62], [side * 0.68, 0.26], [side * 0.2, 0.58]]);
      // The head, banded.
      shape(ctx, u, [[side * 0.5, -0.56], [side * 1, -0.56], [side * 1.02, -0.68], [side * 1.02, -0.92], [side * 1, -1.04], [side * 0.5, -1.04], [side * 0.46, -0.92], [side * 0.46, -0.68]]);
      ctx.fillStyle = metal(ctx, u, BRONZE);
      shape(ctx, u, [[side * 0.69, -0.54], [side * 0.82, -0.54], [side * 0.82, -1.06], [side * 0.69, -1.06]]);
      ctx.fillStyle = metal(ctx, u, IRON);
    }
    knob(ctx, u, 0.68, 0.16, '#ffb35c');
    pointer(ctx, u, -0.84, 0.34, '#e8dcc8');
  },
};

/** Two slips of bone, a needle standing between them, and the thread wound on. */
const needle: SlingArt = {
  still(ctx, u) {
    cup(ctx, u, SILVER, 0.055, 40);
    ctx.lineWidth = Math.max(1, u * 0.025);
    ctx.strokeStyle = 'rgba(226,232,240,0.55)';
    for (const [a, b] of [[0.3, 1.1], [0.42, 1.2], [0.54, 1.3]]) {
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.86, a, b);
      ctx.stroke();
    }
  },
  turning(ctx, u) {
    ctx.fillStyle = metal(ctx, u, BONE);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.08, u * 0.94);
      ctx.bezierCurveTo(side * u * 0.78, u * 0.6, side * u * 0.86, -u * 0.2, side * u * 0.3, -u * 1.12);
      ctx.bezierCurveTo(side * u * 0.72, -u * 0.24, side * u * 0.62, u * 0.5, side * u * 0.05, u * 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Its eye below the cup, its point above, and the middle hidden by the orb.
    ctx.fillStyle = metal(ctx, u, SILVER);
    shape(ctx, u, [[0, -1.46], [0.055, -0.7], [-0.055, -0.7]]);
    ctx.beginPath();
    ctx.ellipse(0, u * 0.86, u * 0.1, u * 0.26, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b0a0d';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.86, u * 0.04, u * 0.15, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = Math.max(1, u * 0.03);
    ctx.strokeStyle = '#c4281a';
    ctx.beginPath();
    ctx.moveTo(0, u * 0.8);
    ctx.bezierCurveTo(u * 0.4, u * 1.1, u * 0.66, u * 0.7, u * 0.74, u * 0.24);
    ctx.stroke();
  },
};

/** Two spouts in a narrow V, and a censer hung on a chain at either side. */
const twin: SlingArt = {
  still: (ctx, u) => cup(ctx, u, BRONZE, 0.1, 16),
  turning(ctx, u) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = metal(ctx, u, BRONZE);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.14, u * 0.84);
      ctx.bezierCurveTo(side * u * 0.9, u * 0.72, side * u * 0.88, -u * 0.36, side * u * 0.62, -u * 0.82);
      ctx.bezierCurveTo(side * u * 0.68, -u * 0.3, side * u * 0.62, u * 0.46, side * u * 0.1, u * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Its censer.
      ctx.lineWidth = Math.max(1, u * 0.03);
      ctx.strokeStyle = INK.gold;
      ctx.beginPath();
      ctx.moveTo(side * u * 0.62, -u * 0.82);
      ctx.lineTo(side * u * 0.84, -u * 0.62);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = EDGE;
      ctx.beginPath();
      ctx.arc(side * u * 0.86, -u * 0.46, u * 0.15, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb04a';
      for (const dx of [-0.06, 0.06]) {
        ctx.beginPath();
        ctx.arc((side * 0.86 + dx) * u, -u * 0.45, u * 0.035, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.rotate(side * TWIN_SPREAD * 2.4);
      pointer(ctx, u, -0.94, 0.3, INK.goldBright);
      ctx.restore();
    }
    ctx.fillStyle = metal(ctx, u, BRONZE);
    knob(ctx, u, 0.74, 0.19);
  },
};

/** A wooden arm with a net at the end of it, and a stone to swing it. */
const ladle: SlingArt = {
  still: (ctx, u) => cup(ctx, u, WOOD, 0.13, 8),
  turning(ctx, u) {
    ctx.lineWidth = Math.max(1, u * 0.03);
    ctx.strokeStyle = 'rgba(216,207,192,0.6)';
    for (const k of [-0.5, -0.17, 0.17, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(k * u * 1.2, -u * 0.8);
      ctx.quadraticCurveTo(k * u * 0.8, -u * 0.5, -k * u * 0.4, -u * 0.46);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = EDGE;
    ctx.fillStyle = metal(ctx, u, WOOD);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.12, u * 0.9);
      ctx.bezierCurveTo(side * u * 0.7, u * 0.8, side * u * 1.04, u * 0.1, side * u * 0.86, -u * 0.74);
      ctx.lineTo(side * u * 0.7, -u * 0.74);
      ctx.bezierCurveTo(side * u * 0.8, u * 0.02, side * u * 0.5, u * 0.62, side * u * 0.08, u * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.fillStyle = metal(ctx, u, IRON);
      shape(ctx, u, [[side * 0.66, -0.68], [side * 0.92, -0.68], [side * 0.88, -0.86], [side * 0.7, -0.86]]);
      ctx.restore();
    }
    // The stone.
    ctx.fillStyle = metal(ctx, u * 0.5, IRON);
    shape(ctx, u, [[-0.24, 0.66], [0.2, 0.62], [0.32, 0.84], [0.2, 1.04], [-0.18, 1.04], [-0.32, 0.86]]);
    pointer(ctx, u, -0.94, 0.28, INK.bone);
  },
};

/** The head of a processional staff: two horns, and a light standing between them. */
const staff: SlingArt = {
  still: (ctx, u) => cup(ctx, u, SILVER, 0.07, 12),
  turning(ctx, u) {
    ctx.fillStyle = metal(ctx, u, SILVER);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.07, u * 0.78);
      ctx.bezierCurveTo(side * u * 1.02, u * 0.74, side * u * 1.12, -u * 0.34, side * u * 0.42, -u * 1.2);
      ctx.bezierCurveTo(side * u * 0.8, -u * 0.36, side * u * 0.72, u * 0.44, side * u * 0.07, u * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.fillStyle = '#9cc6e6';
      diamond(ctx, side * u * 0.86, -u * 0.12, u * 0.07);
      ctx.fill();
      ctx.restore();
    }
    // The staff itself, going down out of sight.
    ctx.fillStyle = metal(ctx, u, WOOD);
    shape(ctx, u, [[-0.1, 0.7], [0.1, 0.7], [0.08, 1.3], [-0.08, 1.3]]);
    ctx.fillStyle = metal(ctx, u, SILVER);
    knob(ctx, u, 0.76, 0.17, '#cfe4ff');
    pointer(ctx, u, -0.96, 0.32, '#cfe4ff');
  },
};

/** Two crooked sticks, and a net between them with what it has caught. */
const cradle: SlingArt = {
  still: (ctx, u) => cup(ctx, u, WOOD, 0.08, 0),
  turning(ctx, u) {
    ctx.lineWidth = Math.max(1, u * 0.035);
    ctx.strokeStyle = 'rgba(222,205,160,0.75)';
    for (const [x, foot] of [[0.84, 1.0], [0.62, 1.1], [0.36, 1.16]]) {
      ctx.beginPath();
      ctx.moveTo(-u * x, u * 0.3);
      ctx.quadraticCurveTo(0, u * foot * 1.5 - u * 0.2, u * x, u * 0.3);
      ctx.stroke();
    }
    for (const x of [-0.45, -0.15, 0.15, 0.45]) {
      ctx.beginPath();
      ctx.moveTo(x * u * 1.3, u * 0.62);
      ctx.lineTo(x * u * 0.7, u * 0.98);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = EDGE;
    ctx.fillStyle = metal(ctx, u, WOOD);
    for (const side of [-1, 1]) {
      shape(ctx, u, [[side * 0.6, 0.66], [side * 0.78, 0.7], [side * 0.92, 0.1], [side * 0.84, -0.4], [side * 0.96, -0.98], [side * 0.8, -1.02], [side * 0.68, -0.4], [side * 0.77, 0.1]]);
    }
    ctx.fillStyle = metal(ctx, u * 0.4, BRONZE);
    for (const [x, y, r] of [[-0.24, 0.88, 0.12], [0.06, 0.94, 0.14], [0.3, 0.86, 0.1]]) {
      ctx.beginPath();
      ctx.arc(x * u, y * u, r * u, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    pointer(ctx, u, -0.9, 0.28, INK.goldBright);
  },
};

/** A belt doubled over, with its lacing, and the buckle at the foot of it. */
const strap: SlingArt = {
  still: (ctx, u) => cup(ctx, u, LEATHER, 0.14, 18),
  turning(ctx, u) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = metal(ctx, u, LEATHER);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.14, u * 0.94);
      ctx.bezierCurveTo(side * u * 1.0, u * 0.8, side * u * 1.08, -u * 0.2, side * u * 0.66, -u * 1.06);
      ctx.lineTo(side * u * 0.44, -u * 0.96);
      ctx.bezierCurveTo(side * u * 0.78, -u * 0.2, side * u * 0.7, u * 0.5, side * u * 0.14, u * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = Math.max(1, u * 0.04);
      ctx.strokeStyle = '#d9b08a';
      for (const [x, y] of [[0.52, 0.66], [0.76, 0.34], [0.85, -0.04], [0.8, -0.42], [0.67, -0.76]]) {
        ctx.beginPath();
        ctx.moveTo(side * u * (x - 0.07), u * (y - 0.05));
        ctx.lineTo(side * u * (x + 0.07), u * (y + 0.05));
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = EDGE;
    }
    ctx.fillStyle = metal(ctx, u * 0.5, IRON);
    shape(ctx, u, [[-0.24, 0.62], [0.24, 0.62], [0.24, 1.0], [-0.24, 1.0]]);
    ctx.fillStyle = '#0b0a0d';
    shape(ctx, u, [[-0.13, 0.72], [0.13, 0.72], [0.13, 0.9], [-0.13, 0.9]]);
    pointer(ctx, u, -0.88, 0.3, '#e08a6a');
  },
};

/** A hand, closed about the cup from below. */
const nobody: SlingArt = {
  still: (ctx, u) => cup(ctx, u, IRON, 0.09, 6),
  turning(ctx, u) {
    ctx.fillStyle = metal(ctx, u, BONE);
    // The wrist, then the fingers in three joints each.
    shape(ctx, u, [[-0.3, 0.7], [0.3, 0.7], [0.2, 0.98], [0.24, 1.26], [-0.24, 1.26], [-0.2, 0.98]]);
    for (const side of [-1, 1]) {
      const fingers: Array<Array<[number, number, number, number]>> = [
        [[0.24, 0.82, 0.62, 0.66], [0.66, 0.62, 0.9, 0.3], [0.91, 0.24, 0.86, -0.1]],
        [[0.62, 0.42, 0.8, 0.02], [0.8, -0.04, 0.74, -0.46], [0.72, -0.52, 0.52, -0.84]],
      ];
      for (const joints of fingers) {
        for (const [x0, y0, x1, y1] of joints) {
          const long = Math.hypot(x1 - x0, y1 - y0);
          const [nx, ny] = [(-(y1 - y0) / long) * 0.075, ((x1 - x0) / long) * 0.075];
          shape(ctx, u, [[side * (x0 + nx), y0 + ny], [side * (x1 + nx * 0.8), y1 + ny * 0.8], [side * (x1 - nx * 0.8), y1 - ny * 0.8], [side * (x0 - nx), y0 - ny]]);
        }
      }
    }
    pointer(ctx, u, -0.92, 0.28, INK.bone);
  },
};

const BY_SHOT: Record<ShotKind, SlingArt> = { plain: censer, shatter: hammer, needle, twin, lob: ladle };
/** The ones with a drawing of their own. Any other takes the one for how it throws. */
const BY_ID: Record<string, SlingArt> = {
  'censer-sling': censer,
  'bell-hammer': hammer,
  'shroud-needle': needle,
  'votive-staff': staff,
  'paupers-cradle': cradle,
  'penitents-strap': strap,
  'long-ladle': ladle,
  'twin-thurible': twin,
  'nobodys-sling': nobody,
};

/** Draws a sling with its cup at the origin. `kick` is 1 as it throws, then settles to 0. */
export function drawSlingArt(ctx: Ctx, { id, shot }: Pick<BattleSling, 'id' | 'shot'>, u: number, aim: number, kick: number): void {
  const art = BY_ID[id] ?? BY_SHOT[shot];
  ctx.save();
  art.still(ctx, u);
  ctx.rotate(aim);
  ctx.translate(0, kick * u * (shot === 'shatter' ? 0.32 : 0.22));
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  art.turning(ctx, u);
  ctx.restore();
}
