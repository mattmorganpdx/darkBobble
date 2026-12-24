// Orbs, stones and relics, each drawn once per screen size and then stamped.
import { HUMOURS, type Cell, type Humour, type RelicKind, type Shot } from '../sim/types';
import { diamond, linear, radial, sprite, TAU, type Ctx } from './canvas';
import { alpha, GLASS, INK, type Glass } from './palette';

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

function drawGlass(ctx: Ctx, r: number, glass: Glass, sigil: Humour | 'wild'): void {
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
  const mark = sigilLayer(r * 1.02, sigil, glass.sigil);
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

const RELIC_LIGHT: Record<RelicKind, string> = { motes: '#ffe9b0', chest: '#ffb35c', key: '#ffe08a', lever: '#d0b48a', remnant: '#a9ffe0' };

function relicGlyph(ctx: Ctx, kind: RelicKind, r: number): void {
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'motes':
    case 'remnant':
      for (const [x, y, s] of [[0, 0.04, 0.3], [-0.36, 0.3, 0.12], [0.38, 0.2, 0.14], [0.26, -0.38, 0.12], [-0.32, -0.28, 0.14]]) {
        diamond(ctx, x * r, y * r, s * r);
        ctx.fill();
      }
      return;
    case 'chest':
      ctx.strokeRect(-r * 0.42, -r * 0.06, r * 0.84, r * 0.42);
      ctx.moveTo(-r * 0.42, -r * 0.06);
      ctx.quadraticCurveTo(0, -r * 0.62, r * 0.42, -r * 0.06);
      break;
    case 'key':
      ctx.arc(0, -r * 0.26, r * 0.19, 0, TAU);
      ctx.moveTo(0, -r * 0.07);
      ctx.lineTo(0, r * 0.45);
      ctx.moveTo(0, r * 0.42);
      ctx.lineTo(r * 0.2, r * 0.42);
      ctx.moveTo(0, r * 0.2);
      ctx.lineTo(r * 0.16, r * 0.2);
      break;
    case 'lever':
      ctx.moveTo(-r * 0.35, r * 0.35);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.moveTo(0, r * 0.35);
      ctx.lineTo(r * 0.26, -r * 0.4);
      break;
  }
  ctx.stroke();
}

/** A bronze reliquary with a light inside. */
function drawRelic(ctx: Ctx, r: number, kind: RelicKind): void {
  const light = RELIC_LIGHT[kind];
  ctx.fillStyle = radial(ctx, 0, 0, r, [
    [0, alpha(light, 0.4)],
    [0.5, '#3a2a12'],
    [0.75, '#1d1409'],
    [1, '#0d0906'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = light;
  ctx.shadowColor = light;
  ctx.shadowBlur = r * 0.35;
  relicGlyph(ctx, kind, r);
  ctx.restore();
  ctx.lineWidth = r * 0.17;
  ctx.strokeStyle = linear(ctx, -r, -r, r, r, [
    [0, INK.goldBright],
    [0.4, INK.gold],
    [1, INK.goldDark],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    diamond(ctx, Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, r * 0.17);
    ctx.fillStyle = INK.goldBright;
    ctx.fill();
    ctx.lineWidth = r * 0.04;
    ctx.strokeStyle = '#1a1208';
    ctx.stroke();
  }
}

/** Stand-in until the Gloam get their own art. */
function drawGloam(ctx: Ctx, r: number): void {
  ctx.fillStyle = radial(ctx, 0, 0, r, [
    [0, '#2a0f14'],
    [0.6, '#120a10'],
    [1, '#050407'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.97, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = '#ff3a20';
  ctx.shadowBlur = r * 0.5;
  ctx.fillStyle = '#ff6a3c';
  ctx.beginPath();
  ctx.moveTo(-r * 0.6, 0);
  ctx.quadraticCurveTo(0, -r * 0.55, r * 0.6, 0);
  ctx.quadraticCurveTo(0, r * 0.55, -r * 0.6, 0);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0a0506';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.1, r * 0.26, 0, 0, TAU);
  ctx.fill();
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

export interface Sprites {
  /** The body of whatever fills a cell, one orb diameter across. */
  cell(cell: Cell): HTMLCanvasElement;
  shot(shot: Shot): HTMLCanvasElement;
  /** A soft light in the thing's colour, or `null` for things that give none. */
  glow(thing: Cell | Shot): HTMLCanvasElement | null;
  light: Record<'warm' | 'white' | 'red' | 'gold', HTMLCanvasElement>;
  shadow: HTMLCanvasElement;
}

/** The colour a cell or shot burns with. */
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

export function makeSprites(unitPx: number): Sprites {
  const r = unitPx * 0.49;
  const names = [...HUMOURS, 'wild'] as const;
  const each = <K extends string>(keys: readonly K[], draw: (k: K) => HTMLCanvasElement) =>
    Object.fromEntries(keys.map((k) => [k, draw(k)])) as Record<K, HTMLCanvasElement>;

  const orbs = each(names, (n) => sprite(unitPx, (ctx) => drawGlass(ctx, r, GLASS[n], n)));
  const relics = each(['motes', 'chest', 'key', 'lever', 'remnant'] as const, (k) => sprite(unitPx, (ctx) => drawRelic(ctx, r, k)));
  const stone = sprite(unitPx, (ctx) => drawStone(ctx, r));
  const gloam = sprite(unitPx, (ctx) => drawGloam(ctx, r));
  const glows = each(names, (n) => softGlow(unitPx, GLASS[n].glow));
  const light = { warm: softGlow(128, '#ff9a3c'), white: softGlow(64, '#fff4dc'), red: softGlow(128, '#d8200e'), gold: softGlow(64, '#ffcf6a') };

  const bodyOf = (thing: Cell | Shot): HTMLCanvasElement => {
    switch (thing.kind) {
      case 'orb':
        return orbs[thing.humour];
      case 'ember':
        return orbs.ember;
      case 'wild':
        return orbs.wild;
      case 'stone':
        return stone;
      case 'relic':
        return relics[thing.relic];
      case 'enemy':
        return gloam;
    }
  };
  return {
    cell: bodyOf,
    shot: bodyOf,
    glow(thing) {
      switch (thing.kind) {
        case 'orb':
          return glows[thing.humour];
        case 'ember':
          return glows.ember;
        case 'wild':
          return glows.wild;
        case 'relic':
          return light.gold;
        case 'enemy':
          return light.red;
        case 'stone':
          return null;
      }
    },
    light,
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
