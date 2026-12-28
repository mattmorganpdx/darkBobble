// Orbs, stones and relics, each drawn once per screen size and then stamped (see ./things.ts).
import { HUMOURS, type Cell, type Humour, type OrbMod, type RelicKind, type Shot } from '../sim/types';
import { drawBoldGlass } from './bold';
import { diamond, linear, radial, sprite, TAU, type Ctx } from './canvas';
import { look } from './look';
import { drawChain, drawCoal, drawCurse, drawFogged, drawVeil } from './mods';
import { alpha, GLASS, type Glass } from './palette';
import { drawRelic } from './relics';

/** Sigils are drawn in a box from -1 to 1 with the current fill and stroke. */
const SIGILS: Record<Humour | 'wild', (ctx: Ctx) => void> = {
  ember(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.08, -1);
    ctx.bezierCurveTo(0.2, -0.45, 0.78, -0.2, 0.7, 0.38);
    ctx.bezierCurveTo(0.64, 0.82, 0.3, 1, 0, 1);
    ctx.bezierCurveTo(-0.36, 1, -0.7, 0.78, -0.7, 0.32);
    ctx.bezierCurveTo(-0.7, 0, -0.48, -0.16, -0.38, -0.42);
    ctx.bezierCurveTo(-0.26, -0.3, -0.2, -0.2, -0.18, -0.06);
    ctx.bezierCurveTo(0.06, -0.3, 0.12, -0.62, 0.08, -1);
    ctx.moveTo(0.02, 0.82);
    ctx.bezierCurveTo(0.34, 0.8, 0.4, 0.42, 0.1, 0.12);
    ctx.bezierCurveTo(0.08, 0.34, -0.3, 0.38, -0.28, 0.6);
    ctx.bezierCurveTo(-0.26, 0.76, -0.12, 0.82, 0.02, 0.82);
    ctx.fill('evenodd');
  },
  tide(ctx) {
    ctx.lineWidth = 0.24;
    for (const y of [-0.52, 0.04, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(-0.9, y + 0.14);
      ctx.bezierCurveTo(-0.6, y - 0.34, -0.3, y - 0.34, 0, y);
      ctx.bezierCurveTo(0.3, y + 0.34, 0.6, y + 0.34, 0.9, y - 0.14);
      ctx.stroke();
    }
  },
  moss(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.78, -0.86);
    ctx.bezierCurveTo(0.95, 0.2, 0.4, 0.86, -0.42, 0.56);
    ctx.bezierCurveTo(-0.86, -0.2, -0.2, -0.8, 0.78, -0.86);
    ctx.fill();
    ctx.lineWidth = 0.17;
    ctx.beginPath();
    ctx.moveTo(-0.82, 0.94);
    ctx.lineTo(-0.36, 0.48);
    ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 0.11;
    ctx.beginPath();
    ctx.moveTo(-0.4, 0.52);
    ctx.quadraticCurveTo(0.1, 0.1, 0.5, -0.5);
    ctx.moveTo(-0.02, 0.18);
    ctx.lineTo(0.02, -0.3);
    ctx.moveTo(0.04, 0.12);
    ctx.lineTo(0.48, 0.12);
    ctx.stroke();
  },
  gilt(ctx) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.4, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0 ? 1 : 0.8;
      ctx.save();
      ctx.rotate((i * TAU) / 8);
      ctx.beginPath();
      ctx.moveTo(-0.15, -0.54);
      ctx.lineTo(0, -long);
      ctx.lineTo(0.15, -0.54);
      ctx.fill();
      ctx.restore();
    }
  },
  dusk(ctx) {
    ctx.beginPath();
    ctx.arc(-0.05, 0, 0.88, 0.95, TAU - 0.95);
    ctx.arc(0.36, 0, 0.74, TAU - 1.3, 1.3, true);
    ctx.fill();
    diamond(ctx, 0.5, 0, 0.24);
    ctx.fill();
  },
  bone(ctx) {
    ctx.beginPath();
    ctx.arc(0, -0.2, 0.74, 0.62, Math.PI - 0.62, true);
    ctx.lineTo(-0.42, 0.86);
    ctx.lineTo(0.42, 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 0.32, -0.1, 0.2, 0.24, side * 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, 0.18);
    ctx.lineTo(0.11, 0.4);
    ctx.lineTo(-0.11, 0.4);
    ctx.fill();
    ctx.lineWidth = 0.08;
    ctx.beginPath();
    for (const x of [-0.17, 0.05, 0.24]) {
      ctx.moveTo(x - 0.03, 0.6);
      ctx.lineTo(x - 0.03, 0.9);
    }
    ctx.stroke();
  },
  wild(ctx) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(0.12, -0.12, 0.24, -0.24);
      ctx.lineTo(-0.24, -0.24);
      ctx.quadraticCurveTo(-0.12, -0.12, 0, -1);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillRect(-0.24, -0.24, 0.48, 0.48);
  },
};

/** The sigil on its own layer, so the ones that cut holes in themselves do not cut the glass. */
function sigilLayer(size: number, name: Humour | 'wild', colour: string): HTMLCanvasElement {
  return sprite(size, (ctx, half) => {
    ctx.scale(half, half);
    ctx.fillStyle = ctx.strokeStyle = colour;
    ctx.lineCap = ctx.lineJoin = 'round';
    SIGILS[name](ctx);
  });
}

/** How wide a sigil is, in orb radii. */
const SIGIL = { usual: 1.02, big: 1.4 };

function drawGlass(ctx: Ctx, r: number, glass: Glass, sigil: Humour | 'wild'): void {
  const markSize = r * (look.bigSigils ? SIGIL.big : SIGIL.usual);
  if (look.bold) return drawBoldGlass(ctx, r, sigil, (colour) => sigilLayer(markSize, sigil, colour));
  // Body: light pooled low in dark glass.
  ctx.fillStyle = radial(ctx, 0, r * 0.18, r * 1.18, [
    [0, glass.core],
    [0.27, glass.glow],
    [0.62, glass.deep],
    [1, '#050407'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();

  if (sigil === 'wild') {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    const sweep = ctx.createConicGradient(0.6, 0, 0);
    [...HUMOURS, HUMOURS[0]].forEach((h, i, all) => sweep.addColorStop(i / (all.length - 1), GLASS[h].glow));
    ctx.fillStyle = sweep;
    ctx.fill();
    ctx.restore();
  }

  // Light caught by the lower rim.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  ctx.lineWidth = r * 0.16;
  ctx.strokeStyle = linear(ctx, 0, -r, 0, r, [
    [0, alpha(glass.core, 0)],
    [0.55, alpha(glass.core, 0.08)],
    [1, alpha(glass.core, 0.85)],
  ]);
  ctx.beginPath();
  ctx.arc(0, -r * 0.03, r * 0.95, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Sigil, with its own bloom and a dark edge so it reads on a bright core.
  const mark = sigilLayer(markSize, sigil, glass.sigil);
  ctx.save();
  ctx.shadowColor = alpha(glass.deep, 1);
  ctx.shadowBlur = r * 0.12;
  ctx.drawImage(mark, -mark.width / 2, -mark.height / 2 + r * 0.05);
  ctx.shadowColor = glass.core;
  ctx.shadowBlur = r * 0.3;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(mark, -mark.width / 2, -mark.height / 2 + r * 0.05);
  ctx.restore();

  // Window light on the upper left.
  ctx.save();
  ctx.rotate(-0.62);
  ctx.scale(1, 0.5);
  ctx.fillStyle = radial(ctx, 0, -r * 1.24, r * 0.6, [
    [0, 'rgba(255,255,255,0.8)'],
    [0.45, 'rgba(255,255,255,0.3)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, -r * 1.24, r * 0.6, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, TAU);
  ctx.stroke();
}

function drawStone(ctx: Ctx, r: number): void {
  const corners = [0.97, 0.9, 0.98, 0.88, 0.96, 0.92, 0.99, 0.89, 0.95];
  const path = () => {
    ctx.beginPath();
    corners.forEach((k, i) => {
      const a = (i / corners.length) * TAU - 0.4;
      ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
    });
    ctx.closePath();
  };
  path();
  ctx.fillStyle = linear(ctx, -r, -r, r, r, [
    [0, '#77716a'],
    [0.45, '#48443f'],
    [1, '#1c1a19'],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Chiselled facets, then a crack.
  ctx.fillStyle = 'rgba(255,245,225,0.09)';
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.2);
  ctx.lineTo(-r * 0.2, -r * 0.34);
  ctx.lineTo(r * 0.3, -r);
  ctx.lineTo(-r, -r);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.moveTo(r, r * 0.05);
  ctx.lineTo(r * 0.24, r * 0.3);
  ctx.lineTo(-r * 0.3, r);
  ctx.lineTo(r, r);
  ctx.fill();
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = 'rgba(8,7,8,0.8)';
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r);
  ctx.lineTo(r * 0.08, -r * 0.42);
  ctx.lineTo(-r * 0.16, -r * 0.05);
  ctx.lineTo(r * 0.12, r * 0.36);
  ctx.moveTo(-r * 0.16, -r * 0.05);
  ctx.lineTo(-r * 0.62, r * 0.2);
  ctx.stroke();
  ctx.restore();
  path();
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = '#0c0b0c';
  ctx.stroke();
}

const softGlow = (size: number, colour: string): HTMLCanvasElement =>
  sprite(size, (ctx, half) => {
    ctx.fillStyle = radial(ctx, 0, 0, half, [
      [0, alpha(colour, 0.85)],
      [0.25, alpha(colour, 0.42)],
      [0.55, alpha(colour, 0.12)],
      [1, alpha(colour, 0)],
    ]);
    ctx.fillRect(-half, -half, half * 2, half * 2);
  });

export type LightName = 'warm' | 'white' | 'red' | 'gold' | 'violet' | 'pale' | 'green' | 'ash';

export interface Sprites {
  orbs: Record<Humour, HTMLCanvasElement>;
  /** A wild orb, once for each humour it passes through. */
  wild: HTMLCanvasElement[];
  stone: HTMLCanvasElement;
  relics: Record<RelicKind, HTMLCanvasElement>;
  fogged: HTMLCanvasElement;
  /** What is laid over an orb for its mod. `fog` is the veil that turns over a fogged one. */
  over: Record<OrbMod, HTMLCanvasElement>;
  glows: Record<Humour | 'wild', HTMLCanvasElement>;
  light: Record<LightName, HTMLCanvasElement>;
  shadow: HTMLCanvasElement;
}

/** The colour a cell or shot breaks into. */
export function hueOf(thing: Cell | Shot): Glass | null {
  switch (thing.kind) {
    case 'orb':
      return GLASS[thing.humour];
    case 'ember':
      return GLASS.ember;
    case 'wild':
      return GLASS.wild;
    default:
      return null;
  }
}

/** One plain orb, as the options have it now. */
export const orbSprite = (unitPx: number, humour: Humour): HTMLCanvasElement => sprite(unitPx, (ctx) => drawGlass(ctx, unitPx * 0.49, GLASS[humour], humour));

export function makeSprites(unitPx: number): Sprites {
  const r = unitPx * 0.49;
  const each = <K extends string>(keys: readonly K[], draw: (k: K) => HTMLCanvasElement) =>
    Object.fromEntries(keys.map((k) => [k, draw(k)])) as Record<K, HTMLCanvasElement>;
  const overlay = (draw: (ctx: Ctx, r: number) => void) => sprite(unitPx, (ctx) => draw(ctx, r));

  return {
    orbs: each(HUMOURS, (h) => orbSprite(unitPx, h)),
    wild: HUMOURS.map((h) => sprite(unitPx, (ctx) => drawGlass(ctx, r, { ...GLASS[h], sigil: '#ffffff' }, 'wild'))),
    stone: overlay(drawStone),
    relics: each(['motes', 'chest', 'key', 'lever', 'phial', 'remnant'] as const, (k) => sprite(unitPx, (ctx) => drawRelic(ctx, r, k))),
    fogged: overlay(drawFogged),
    over: { fog: overlay(drawVeil), cursed: overlay(drawCurse), chained: overlay(drawChain), ember: overlay(drawCoal) },
    glows: each([...HUMOURS, 'wild'] as const, (n) => softGlow(unitPx, GLASS[n].glow)),
    light: {
      warm: softGlow(128, '#ff9a3c'),
      white: softGlow(64, '#fff4dc'),
      red: softGlow(128, '#d8200e'),
      gold: softGlow(64, '#ffcf6a'),
      violet: softGlow(64, '#9a3cf0'),
      pale: softGlow(64, '#8ffbe4'),
      green: softGlow(64, '#8fe070'),
      ash: softGlow(64, '#9aa6b4'),
    },
    shadow: sprite(96, (ctx, half) => {
      ctx.fillStyle = radial(ctx, 0, 0, half, [
        [0, 'rgba(0,0,0,0.85)'],
        [0.55, 'rgba(0,0,0,0.6)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.fillRect(-half, -half, half * 2, half * 2);
    }),
  };
}
