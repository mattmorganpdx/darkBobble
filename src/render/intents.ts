// The mark over a Gloam that says what it does next, one glyph for each kind of action, drawn in a box from -1 to 1.
import { ENEMIES } from '../data/enemies';
import type { ActionKind, EnemyAction } from '../sim/types';
import { diamond, sprite, TAU, type Ctx } from './canvas';

const line = (ctx: Ctx, width: number, points: Array<[number, number]>): void => {
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
};

/** Traits that make something of their own out of an action with an `amount` of 0, and have a mark of their own for it. */
const OWN_MARKS = ['refile', 'rewrite'] as const;
type Mark = ActionKind | (typeof OWN_MARKS)[number];

/** The mark for what this enemy means to do. */
export function markOf(def: string, { kind, amount }: Pick<EnemyAction, 'kind' | 'amount'>): Mark {
  return (amount === 0 && OWN_MARKS.find((mark) => ENEMIES[def]?.traits?.includes(mark))) || kind;
}

const GLYPHS: Record<Mark, (ctx: Ctx) => void> = {
  /** Three claw marks. */
  strike(ctx) {
    for (const [x, long] of [[-0.56, 0.72], [0, 0.95], [0.56, 0.72]]) {
      ctx.beginPath();
      ctx.moveTo(x + 0.34, -long);
      ctx.quadraticCurveTo(x + 0.2, 0.1, x - 0.34, long);
      ctx.quadraticCurveTo(x - 0.16, -0.1, x + 0.34, -long);
      ctx.lineWidth = 0.16;
      ctx.stroke();
      ctx.fill();
    }
  },
  /** A lid coming down. */
  press(ctx) {
    ctx.fillRect(-0.92, -0.95, 1.84, 0.34);
    for (const y of [-0.3, 0.34]) line(ctx, 0.28, [[-0.62, y], [0, y + 0.5], [0.62, y]]);
  },
  /** A cracked block. */
  petrify(ctx) {
    ctx.beginPath();
    for (const [x, y] of [[-0.5, -0.86], [0.46, -0.9], [0.95, -0.1], [0.6, 0.86], [-0.52, 0.88], [-0.95, 0.06]]) ctx.lineTo(x, y);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    line(ctx, 0.2, [[0.1, -1], [-0.16, -0.3], [0.26, 0.12], [-0.06, 1]]);
    line(ctx, 0.16, [[0.26, 0.12], [0.95, 0.2]]);
    ctx.globalCompositeOperation = 'source-over';
  },
  /** A bank of fog. */
  shroud(ctx) {
    ctx.beginPath();
    ctx.arc(-0.42, -0.28, 0.4, 0, TAU);
    ctx.arc(0.22, -0.42, 0.5, 0, TAU);
    ctx.arc(0.62, -0.08, 0.34, 0, TAU);
    ctx.rect(-0.78, -0.26, 1.62, 0.46);
    ctx.fill();
    line(ctx, 0.2, [[-0.86, 0.48], [0.5, 0.48]]);
    line(ctx, 0.2, [[-0.4, 0.86], [0.86, 0.86]]);
  },
  /** A drop with a closed eye in it. */
  taint(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.bezierCurveTo(0.2, -0.45, 0.76, -0.1, 0.76, 0.32);
    ctx.bezierCurveTo(0.76, 0.76, 0.4, 1, 0, 1);
    ctx.bezierCurveTo(-0.4, 1, -0.76, 0.76, -0.76, 0.32);
    ctx.bezierCurveTo(-0.76, -0.1, -0.2, -0.45, 0, -1);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.arc(0, 0.08, 0.42, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  },
  /** Three orbs where there was one. */
  grow(ctx) {
    ctx.beginPath();
    ctx.arc(0, -0.48, 0.42, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 0.18;
    for (const x of [-0.5, 0.5]) {
      ctx.beginPath();
      ctx.arc(x, 0.42, 0.36, 0, TAU);
      ctx.stroke();
    }
  },
  mend(ctx) {
    ctx.fillRect(-0.26, -0.9, 0.52, 1.8);
    ctx.fillRect(-0.9, -0.26, 1.8, 0.52);
  },
  /** Eyes in a ring of dark. */
  summon(ctx) {
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, 0.82, 0, TAU);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 0.56, -0.24);
      ctx.quadraticCurveTo(side * 0.46, 0.34, side * 0.1, 0.14);
      ctx.closePath();
      ctx.fill();
    }
  },
  /** Fingers closing over what you hold. */
  snatch(ctx) {
    ctx.lineWidth = 0.24;
    for (const [x, y] of [[-0.78, -0.42], [-0.28, -0.88], [0.28, -0.88], [0.78, -0.42]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x * 1.25, y + 0.62, x * 0.6, y * 0.2 + 0.3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0.6, 0.36, 0, TAU);
    ctx.fill();
  },
  /** One humour chasing another. */
  recolour(ctx) {
    ctx.lineWidth = 0.24;
    for (const turn of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.arc(0, 0, 0.7, -2.6, -0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1, -0.44);
      ctx.lineTo(0.62, 0.16);
      ctx.lineTo(0.24, -0.4);
      ctx.fill();
      ctx.restore();
    }
    diamond(ctx, 0, 0, 0.26);
    ctx.fill();
  },
  /** Put in order, the shortest first. */
  refile(ctx) {
    ctx.lineCap = 'butt';
    [0.42, 0.9, 1.38, 1.86].forEach((long, i) => line(ctx, 0.32, [[-0.93, -0.75 + i * 0.5], [-0.93 + long, -0.75 + i * 0.5]]));
  },
  /** A nib, and the line it is on. */
  rewrite(ctx) {
    ctx.beginPath();
    for (const [x, y] of [[-0.5, 0.5], [-0.3, -0.2], [0.5, -1], [0.95, -0.55], [0.15, 0.25]]) ctx.lineTo(x, y);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    line(ctx, 0.12, [[-0.5, 0.5], [0.1, -0.12]]);
    ctx.globalCompositeOperation = 'source-over';
    line(ctx, 0.22, [[-0.9, 0.86], [0.9, 0.86]]);
  },
};

export const INTENT_COLOURS: Record<Mark, string> = {
  strike: '#ff8f5e',
  press: '#e0d2ba',
  petrify: '#bdb6aa',
  shroud: '#bccbdc',
  taint: '#cf96ff',
  grow: '#f0cf8c',
  mend: '#a9e88c',
  summon: '#ff9d7a',
  snatch: '#ffd97e',
  recolour: '#9fd8ff',
  refile: '#9fd8ff',
  rewrite: '#9fd8ff',
};

export interface IntentIcons {
  /** In its own colour, for a dark tag. */
  calm: Record<Mark, HTMLCanvasElement>;
  /** Dark, for the bright tag of an action about to land. */
  hot: Record<Mark, HTMLCanvasElement>;
}

export function makeIntentIcons(px: number): IntentIcons {
  const kinds = Object.keys(GLYPHS) as Mark[];
  const set = (colourOf: (k: Mark) => string) =>
    Object.fromEntries(
      kinds.map((k) => [
        k,
        sprite(px, (ctx, half) => {
          ctx.scale(half * 0.9, half * 0.9);
          ctx.fillStyle = ctx.strokeStyle = colourOf(k);
          ctx.lineCap = ctx.lineJoin = 'round';
          GLYPHS[k](ctx);
        }),
      ]),
    ) as Record<Mark, HTMLCanvasElement>;
  return { calm: set((k) => INTENT_COLOURS[k]), hot: set(() => '#2a0a04') };
}
