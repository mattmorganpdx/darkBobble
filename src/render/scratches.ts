// Messages scratched into the wall beside the field. The clot hangs in front of them.
import { rngOf, seedFrom } from '../core/rng';
import type { Mark } from '../world/messages';
import { linear, stamp, type Ctx } from './canvas';
import type { Rect } from './layout';
import type { Sprites } from './sprites';

/** The light of one not yet read comes and goes, once in this many seconds. */
const BREATH = 3.4;

/** A few words' worth of scratches, no two alike. Gone over in bone while unread, and only cut into the stone after. */
export function drawScratches(ctx: Ctx, { x, y, w, h }: Rect, { id }: Mark, isRead: boolean, time: number, light: number, sprites: Sprites): void {
  const rng = rngOf({ rng: seedFrom(id) });
  const strokes: Array<[number, number, number, number]> = [];
  for (let row = 0; row < 3; row++) {
    const top = y + h * (0.22 + row * 0.22);
    const end = x + w * (row === 2 ? 0.45 + rng.float() * 0.2 : 0.74 + rng.float() * 0.12);
    for (let at = x + w * 0.16; at < end; at += w * (0.07 + rng.float() * 0.05)) {
      const tall = h * (0.09 + rng.float() * 0.06);
      strokes.push([at, top - tall / 2 + rng.float() * 2, at + (rng.float() - 0.4) * w * 0.07, top + tall / 2]);
    }
  }
  const draw = (dx: number, dy: number, colour: string | CanvasGradient, width: number): void => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of strokes) {
      ctx.moveTo(x0 + dx, y0 + dy);
      ctx.lineTo(x1 + dx, y1 + dy);
    }
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  const breath = 0.5 + 0.5 * Math.sin((time / BREATH) * Math.PI * 2);
  if (!isRead) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.2 + 0.16 * breath) * light;
    stamp(ctx, sprites.light.pale, x + w / 2, y + h * 0.45, w * 1.9);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = Math.min(1, light);
  draw(0.8, 1, 'rgba(0,0,0,0.8)', 2.4);
  draw(0, 0, isRead ? 'rgba(170,162,150,0.42)' : linear(ctx, x, y, x + w, y + h, [[0, '#f4ecdc'], [1, '#b9ad99']]), isRead ? 1.2 : 1.6);
  ctx.restore();
}
