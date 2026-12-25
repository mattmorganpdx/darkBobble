// The high-contrast orbs. Each humour has a glass as light or dark as no other has, a pattern in it and a thick rim, so
// that it can be told without colour. Chosen in the options; the usual glass is in ./sprites.
import { HUMOURS, type Humour } from '../sim/types';
import { TAU, type Ctx } from './canvas';

interface BoldGlass {
  body: string;
  /** The pattern in the body. */
  lines: string;
  rim: string;
  sigil: string;
}

const DARK = '#0a070c';
const BOLD: Record<Humour, BoldGlass> = {
  ember: { body: '#d63a12', lines: '#7d1604', rim: '#ff9a5c', sigil: '#ffffff' },
  tide: { body: '#1450c8', lines: '#5aa4ff', rim: '#b4dcff', sigil: '#ffffff' },
  moss: { body: '#0a4a18', lines: '#2f9a3a', rim: '#7be05c', sigil: '#ffffff' },
  gilt: { body: '#f0b41c', lines: '#a86e00', rim: '#fff0a0', sigil: DARK },
  dusk: { body: '#22093f', lines: '#5b2a94', rim: '#a066ff', sigil: '#ffffff' },
  bone: { body: '#f4f0e6', lines: '#c9c2b2', rim: '#ffffff', sigil: DARK },
};

/** Patterns are drawn in a box from -1 to 1 with the current stroke. */
const PATTERNS: Record<Humour, (ctx: Ctx) => void> = {
  ember(ctx) {
    for (let y = -1; y < 1.6; y += 0.5) ctx.moveTo(-1, y + 0.5), ctx.lineTo(0, y - 0.3), ctx.lineTo(1, y + 0.5);
  },
  tide(ctx) {
    for (let y = -0.75; y < 1; y += 0.5) ctx.moveTo(-1, y), ctx.lineTo(1, y);
  },
  moss(ctx) {
    for (let x = -2; x < 2; x += 0.46) ctx.moveTo(x - 1, 1), ctx.lineTo(x + 1, -1);
  },
  gilt(ctx) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      ctx.moveTo(Math.cos(a) * 0.62, Math.sin(a) * 0.62);
      ctx.lineTo(Math.cos(a), Math.sin(a));
    }
  },
  dusk(ctx) {
    for (let x = -2; x < 2; x += 0.55) ctx.moveTo(x - 1, 1), ctx.lineTo(x + 1, -1), ctx.moveTo(x - 1, -1), ctx.lineTo(x + 1, 1);
  },
  bone() {},
};

/** `mark` draws the sigil in a colour. It is laid down dark all round first, so the pattern does not run into it. */
export function drawBoldGlass(ctx: Ctx, r: number, humour: Humour | 'wild', mark: (colour: string) => HTMLCanvasElement): void {
  const glass = humour === 'wild' ? { body: DARK, lines: DARK, rim: '#ffffff', sigil: '#ffffff' } : BOLD[humour];
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = glass.body;
  ctx.fill();
  ctx.clip();
  if (humour === 'wild') {
    // A slice of each.
    HUMOURS.forEach((h, i) => {
      ctx.fillStyle = BOLD[h].body;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (i / 6) * TAU, ((i + 1) / 6) * TAU);
      ctx.fill();
    });
    ctx.fillStyle = DARK;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, TAU);
    ctx.fill();
  } else {
    ctx.scale(r, r);
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = glass.lines;
    ctx.beginPath();
    PATTERNS[humour](ctx);
    ctx.stroke();
  }
  ctx.restore();

  const put = (image: HTMLCanvasElement, dx: number, dy: number): void => ctx.drawImage(image, dx - image.width / 2, dy - image.height / 2);
  const edge = mark(glass.sigil === DARK ? glass.body : DARK);
  for (let i = 0; i < 12; i++) put(edge, Math.cos((i / 12) * TAU) * r * 0.11, Math.sin((i / 12) * TAU) * r * 0.11);
  put(mark(glass.sigil), 0, 0);

  for (const [width, colour] of [[0.24, DARK], [0.15, glass.rim]] as const) {
    ctx.lineWidth = r * width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.99 - width / 2), 0, TAU);
    ctx.stroke();
  }
}
