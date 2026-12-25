// Marks for rites, items and boons, one glyph each, drawn in a box from -1 to 1 like the ones in ./intents.
import type { Boons, EquippedRite, ItemKind, RiteEffect } from '../sim/types';
import { diamond, sprite, TAU, type Ctx } from './canvas';

const path = (ctx: Ctx, points: Array<[number, number]>): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};
const line = (ctx: Ctx, width: number, points: Array<[number, number]>): void => {
  ctx.lineWidth = width;
  path(ctx, points);
  ctx.stroke();
};
const disc = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
};
/** Drawn as holes in what is already there. */
const cut = (ctx: Ctx, draw: () => void): void => {
  ctx.globalCompositeOperation = 'destination-out';
  draw();
  ctx.globalCompositeOperation = 'source-over';
};
const flameShape = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.moveTo(x + r * 0.1, y - r * 1.5);
  ctx.bezierCurveTo(x + r * 0.25, y - r * 0.7, x + r, y - r * 0.4, x + r * 0.9, y + r * 0.3);
  ctx.bezierCurveTo(x + r * 0.8, y + r * 0.85, x - r * 0.8, y + r * 0.85, x - r * 0.9, y + r * 0.3);
  ctx.bezierCurveTo(x - r * 0.95, y - r * 0.2, x - r * 0.45, y - r * 0.3, x + r * 0.1, y - r * 1.5);
  ctx.closePath();
};

/** `accord` is a `load` of a wild shot; `load` one of ember. `compline` is a `still` of two phases and `vespers` a longer one, and `sentence` a heavy `bolt`. */
type GlyphName = RiteEffect['kind'] | 'accord' | 'vespers' | 'compline' | 'sentence' | ItemKind;

const GLYPHS: Record<GlyphName, (ctx: Ctx) => void> = {
  /** A flame standing in a cup. */
  load(ctx) {
    flameShape(ctx, 0, -0.12, 0.52);
    ctx.fill();
    cut(ctx, () => {
      flameShape(ctx, 0.04, 0.08, 0.22);
      ctx.fill();
    });
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.arc(0, 0.1, 0.82, 0.25, Math.PI - 0.25);
    ctx.stroke();
  },
  /** A star for every humour at once, in a ring. */
  accord(ctx) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(0.1, -0.1, 0.24, -0.24);
      ctx.lineTo(-0.24, -0.24);
      ctx.quadraticCurveTo(-0.1, -0.1, 0, -1);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillRect(-0.24, -0.24, 0.48, 0.48);
    ctx.lineWidth = 0.12;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 0.78, (i * TAU) / 4 + 0.3, ((i + 1) * TAU) / 4 - 0.3);
      ctx.stroke();
    }
  },
  /** A shackle sprung open, and what it held going up. */
  unbind(ctx) {
    ctx.lineWidth = 0.24;
    ctx.beginPath();
    ctx.arc(0, 0.3, 0.6, -0.75, Math.PI + 0.75);
    ctx.stroke();
    line(ctx, 0.2, [[-0.64, 0], [-0.86, -0.26]]);
    line(ctx, 0.2, [[0.64, 0], [0.86, -0.26]]);
    for (const [x, y, r] of [[0, 0.16, 0.2], [-0.2, -0.38, 0.17], [0.16, -0.82, 0.14]]) {
      disc(ctx, x, y, r);
      ctx.fill();
    }
  },
  /** An hourglass with its sand stopped halfway. */
  still(ctx) {
    line(ctx, 0.2, [[-0.68, -0.88], [0.68, -0.88]]);
    line(ctx, 0.2, [[-0.68, 0.88], [0.68, 0.88]]);
    ctx.lineWidth = 0.15;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 0.52, -0.84);
      ctx.bezierCurveTo(side * 0.52, -0.2, side * 0.1, -0.2, side * 0.1, 0);
      ctx.bezierCurveTo(side * 0.1, 0.2, side * 0.52, 0.2, side * 0.52, 0.84);
    }
    ctx.stroke();
    path(ctx, [[-0.36, -0.44], [0.36, -0.44], [0, -0.06]]);
    ctx.fill();
    path(ctx, [[-0.4, 0.76], [0, 0.46], [0.4, 0.76]]);
    ctx.fill();
    disc(ctx, 0, 0.2, 0.08);
    ctx.fill();
  },
  /** A smaller hourglass, and a bead for each turn it holds. */
  vespers(ctx) {
    ctx.save();
    ctx.translate(0, -0.3);
    ctx.scale(0.66, 0.66);
    GLYPHS.still(ctx);
    ctx.restore();
    for (const [x, y] of [[-0.62, 0.68], [0, 0.8], [0.62, 0.68]]) {
      disc(ctx, x, y, 0.17);
      ctx.fill();
    }
    for (const side of [-1, 1]) line(ctx, 0.12, [[side * 0.66, -0.7], [side * 0.82, -0.3], [side * 0.8, 0.14]]);
  },
  /** The same with two. */
  compline(ctx) {
    ctx.save();
    ctx.translate(0, -0.3);
    ctx.scale(0.66, 0.66);
    GLYPHS.still(ctx);
    ctx.restore();
    for (const x of [-0.34, 0.34]) {
      disc(ctx, x, 0.76, 0.19);
      ctx.fill();
    }
  },
  /** A lantern and its rays. */
  lamplight(ctx) {
    line(ctx, 0.14, [[-0.2, -0.62], [0, -0.92], [0.2, -0.62]]);
    ctx.fillRect(-0.42, -0.6, 0.84, 0.18);
    path(ctx, [[-0.34, -0.36], [0.34, -0.36], [0.42, 0.56], [-0.42, 0.56]]);
    ctx.fill();
    ctx.fillRect(-0.5, 0.62, 1, 0.2);
    cut(ctx, () => {
      flameShape(ctx, 0, 0.24, 0.22);
      ctx.fill();
    });
    for (const side of [-1, 1]) for (const [y, dy] of [[-0.3, -0.18], [0.1, 0], [0.5, 0.18]]) line(ctx, 0.13, [[side * 0.66, y], [side * 0.95, y + dy]]);
  },
  /** The lid going back up. */
  reprieve(ctx) {
    ctx.fillRect(-0.92, -0.95, 1.84, 0.24);
    for (const y of [0, 0.62]) line(ctx, 0.26, [[-0.6, y + 0.22], [0, y - 0.28], [0.6, y + 0.22]]);
  },
  /** A lance of light. */
  bolt(ctx) {
    path(ctx, [[0.36, -1], [-0.52, 0.12], [-0.06, 0.12], [-0.34, 1], [0.56, -0.26], [0.08, -0.26]]);
    ctx.closePath();
    ctx.fill();
  },
  /** The same, passed down from a bench. */
  sentence(ctx) {
    ctx.fillRect(-0.9, -0.96, 1.8, 0.22);
    ctx.save();
    ctx.translate(0, 0.2);
    ctx.scale(0.76, 0.76);
    GLYPHS.bolt(ctx);
    ctx.restore();
    for (const side of [-1, 1]) line(ctx, 0.15, [[side * 0.66, -0.42], [side * 0.84, 0.36]]);
  },
  ward(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.96);
    ctx.quadraticCurveTo(0.4, -0.66, 0.82, -0.66);
    ctx.bezierCurveTo(0.84, 0.16, 0.56, 0.68, 0, 0.98);
    ctx.bezierCurveTo(-0.56, 0.68, -0.84, 0.16, -0.82, -0.66);
    ctx.quadraticCurveTo(-0.4, -0.66, 0, -0.96);
    ctx.fill();
    cut(ctx, () => {
      line(ctx, 0.12, [[0, -0.62], [0, 0.66]]);
      line(ctx, 0.12, [[-0.52, -0.1], [0.52, -0.1]]);
    });
  },
  mend(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 0.9);
    ctx.bezierCurveTo(-1.2, 0.1, -0.96, -0.82, -0.46, -0.82);
    ctx.bezierCurveTo(-0.16, -0.82, 0, -0.56, 0, -0.4);
    ctx.bezierCurveTo(0, -0.56, 0.16, -0.82, 0.46, -0.82);
    ctx.bezierCurveTo(0.96, -0.82, 1.2, 0.1, 0, 0.9);
    ctx.fill();
    // Stitched.
    cut(ctx, () => {
      line(ctx, 0.1, [[-0.3, -0.36], [0.26, 0.34]]);
      for (const k of [0.15, 0.5, 0.85]) line(ctx, 0.1, [[-0.3 + 0.56 * k + 0.17, -0.36 + 0.7 * k - 0.13], [-0.3 + 0.56 * k - 0.17, -0.36 + 0.7 * k + 0.13]]);
    });
  },
  /** A clean orb under a light. */
  absolve(ctx) {
    disc(ctx, 0, 0.42, 0.52);
    ctx.fill();
    cut(ctx, () => {
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.arc(0, 0.42, 0.32, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    });
    for (const a of [-0.95, -0.48, 0, 0.48, 0.95]) {
      const [x, y] = [Math.sin(a), -Math.cos(a)];
      line(ctx, 0.14, [[x * 0.74, 0.42 + y * 0.74], [x * 1.2, 0.42 + y * (a === 0 ? 1.38 : 1.2)]]);
    }
  },
  /** A squat flask with a lit rag. */
  pitch(ctx) {
    disc(ctx, 0, 0.36, 0.6);
    ctx.fill();
    ctx.fillRect(-0.22, -0.5, 0.44, 0.4);
    cut(ctx, () => {
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.arc(0, 0.36, 0.4, 2.5, 3.9);
      ctx.stroke();
      ctx.fillRect(-0.3, -0.24, 0.6, 0.1);
    });
    flameShape(ctx, 0.1, -0.66, 0.24);
    ctx.fill();
  },
  /** A corked vial with a leaf in it. */
  cure(ctx) {
    ctx.lineWidth = 0.15;
    ctx.beginPath();
    ctx.moveTo(-0.24, -0.6);
    ctx.lineTo(-0.24, -0.24);
    ctx.bezierCurveTo(-0.7, 0, -0.62, 0.9, -0.3, 0.9);
    ctx.lineTo(0.3, 0.9);
    ctx.bezierCurveTo(0.62, 0.9, 0.7, 0, 0.24, -0.24);
    ctx.lineTo(0.24, -0.6);
    ctx.stroke();
    ctx.fillRect(-0.34, -0.96, 0.68, 0.32);
    ctx.beginPath();
    ctx.moveTo(0.3, 0.02);
    ctx.bezierCurveTo(0.42, 0.5, 0.1, 0.8, -0.26, 0.7);
    ctx.bezierCurveTo(-0.4, 0.3, -0.12, 0.04, 0.3, 0.02);
    ctx.fill();
  },
  /** A candle end, burning, on the way out. */
  wick(ctx) {
    flameShape(ctx, -0.3, -0.42, 0.28);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.62, 0.02);
    ctx.quadraticCurveTo(-0.3, -0.12, 0.02, 0.02);
    ctx.lineTo(0.02, 0.9);
    ctx.lineTo(-0.62, 0.9);
    ctx.fill();
    line(ctx, 0.17, [[0.24, 0.3], [0.9, 0.3]]);
    line(ctx, 0.17, [[0.62, 0], [0.92, 0.3], [0.62, 0.6]]);
  },
};

const COLOURS: Record<GlyphName, string> = {
  load: '#ffab6b',
  accord: '#f4f0ff',
  unbind: '#ffe08a',
  still: '#b9dcf5',
  vespers: '#b9dcf5',
  compline: '#b9dcf5',
  lamplight: '#ffd58a',
  reprieve: '#d9e6c8',
  bolt: '#cfe4ff',
  sentence: '#cfe4ff',
  ward: '#e8d9a8',
  mend: '#aee89a',
  absolve: '#ffffff',
  pitch: '#ff9a5a',
  cure: '#b8f0c8',
  wick: '#ffd98f',
};

type RiteMark = Pick<EquippedRite, 'effect'>;
/** Harm at which a bolt is drawn as a sentence. */
const HEAVY = 6;
function nameOf({ effect }: RiteMark): GlyphName {
  if (effect.kind === 'load' && effect.shot === 'wild') return 'accord';
  if (effect.kind === 'still' && effect.phases > 1) return effect.phases === 2 ? 'compline' : 'vespers';
  if (effect.kind === 'bolt' && effect.power >= HEAVY) return 'sentence';
  return effect.kind;
}
/** The colour a rite is known by, on its button and in what it does. */
export const riteColour = (rite: RiteMark): string => COLOURS[nameOf(rite)];

export interface GearIcons {
  rite(rite: RiteMark, lit: boolean): HTMLCanvasElement;
  item: Record<ItemKind, HTMLCanvasElement>;
  boon: Record<keyof Boons, HTMLCanvasElement>;
}

export function makeGearIcons(px: number): GearIcons {
  const draw = (name: GlyphName, colour: string): HTMLCanvasElement =>
    sprite(px, (ctx, half) => {
      ctx.scale(half * 0.86, half * 0.86);
      ctx.fillStyle = ctx.strokeStyle = colour;
      ctx.lineCap = ctx.lineJoin = 'round';
      GLYPHS[name](ctx);
    });
  const names = Object.keys(GLYPHS) as GlyphName[];
  const lit = Object.fromEntries(names.map((n) => [n, draw(n, COLOURS[n])])) as Record<GlyphName, HTMLCanvasElement>;
  const dim = Object.fromEntries(names.map((n) => [n, draw(n, '#a0968a')])) as Record<GlyphName, HTMLCanvasElement>;
  return {
    rite: (rite, on) => (on ? lit : dim)[nameOf(rite)],
    item: { pitch: lit.pitch, cure: lit.cure, wick: lit.wick },
    boon: { still: lit.still, ward: lit.ward, mend: lit.mend, pitch: lit.pitch },
  };
}

/** Pitch run over the orb it was poured on, alight along its edge. `size` is the orb's diameter. */
export function drawPitch(ctx: Ctx, x: number, y: number, size: number, time: number): void {
  const r = size * 0.49;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 1.08, Math.PI * 1.92);
  for (const [dx, drop] of [[0.9, 0.16], [0.74, -0.42], [0.46, -0.1], [0.2, -0.56], [-0.2, -0.6], [-0.44, -0.22], [-0.66, -0.46], [-0.88, 0.34]]) ctx.lineTo(dx * r, drop * r);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(14,9,10,0.9)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.1);
  ctx.strokeStyle = `rgba(255,${130 + Math.round(40 * Math.sin(time * 7))},50,0.95)`;
  ctx.stroke();
  for (const [dx, dy, k] of [[-0.46, -0.6, 0], [0.24, -0.76, 2], [0.62, -0.5, 4]]) {
    diamond(ctx, dx * r, dy * r, r * (0.09 + 0.04 * Math.sin(time * 9 + k)));
    ctx.fillStyle = '#ffc46a';
    ctx.fill();
  }
  ctx.restore();
}
