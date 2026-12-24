import { themeOf } from '../render/areas';
import { paintBackdrop } from '../render/backdrop-kit';
import { radial, sprite, stamp, type Ctx } from '../render/canvas';
import { layoutFor } from '../render/layout';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** An area's empty shaft with its candles lit: what hangs behind the title and the Lantern. */
export class Cloth {
  readonly el = document.createElement('canvas');
  private painted = '';

  constructor() {
    this.el.className = 'cloth';
    this.el.setAttribute('aria-hidden', 'true');
  }

  /** Paints it for the window's size, unless that is done already. */
  paint(theme: string): void {
    const width = innerWidth;
    const height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = `${theme} ${width}x${height}@${dpr}`;
    if (size === this.painted) return;
    this.painted = size;
    this.el.width = Math.round(width * dpr);
    this.el.height = Math.round(height * dpr);
    const layout = layoutFor(width, height, NO_INSETS);
    const { image, candles } = paintBackdrop(themeOf(theme).scene, layout, dpr);
    const ctx = this.el.getContext('2d') as Ctx;
    ctx.drawImage(image, 0, 0);
    ctx.scale(dpr, dpr);
    const glow = sprite(160, (c, half) => {
      c.fillStyle = radial(c, 0, 0, half, [
        [0, 'rgba(255,170,80,0.55)'],
        [0.3, 'rgba(255,120,40,0.2)'],
        [1, 'rgba(255,90,20,0)'],
      ]);
      c.fillRect(-half, -half, half * 2, half * 2);
    });
    for (const { x, y, size: wick, colours: [outer, inner] = ['#ff7a1c', '#ffe2a0'] } of candles) {
      ctx.globalCompositeOperation = 'lighter';
      stamp(ctx, glow, x, y, layout.unit * 3);
      ctx.globalCompositeOperation = 'source-over';
      for (const [k, colour] of [[1, outer], [0.62, inner]] as const) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(x, y - wick * 1.9 * k);
        ctx.quadraticCurveTo(x + wick * 0.62 * k, y - wick * 0.45 * k, x, y);
        ctx.quadraticCurveTo(x - wick * 0.62 * k, y - wick * 0.45 * k, x, y - wick * 1.9 * k);
        ctx.fill();
      }
    }
  }
}
