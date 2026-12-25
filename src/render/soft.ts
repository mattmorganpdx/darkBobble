// Soft things that overlap, put together small and laid on in one go. A screen has up to nine device pixels to a CSS pixel,
// and fifty shadows and fifty lights each fill their own share of them: nothing the renderer does costs a phone more. They
// have no edges, so at one pixel to a CSS pixel they look the same.
import type { Ctx } from './canvas';

/** CSS pixels kept beyond each edge of the screen, which come into view as it shakes. */
const EDGE = 8;

export class SoftLayer {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;

  /** In CSS pixels, from the top left of the screen. */
  resize(width: number, height: number): void {
    this.canvas.width = Math.ceil(width) + 2 * EDGE;
    this.canvas.height = Math.ceil(height) + 2 * EDGE;
  }

  /** Empty, to draw on in the same coordinates as the screen. */
  begin(blend: GlobalCompositeOperation = 'source-over'): Ctx {
    const { ctx, canvas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(EDGE, EDGE);
    ctx.globalCompositeOperation = blend;
    return ctx;
  }

  /** Lays what is between these points over the screen, by the blend and opacity set there. */
  lay(ctx: Ctx, left: number, top: number, right: number, bottom: number): void {
    const x = Math.max(-EDGE, Math.floor(left));
    const y = Math.max(-EDGE, Math.floor(top));
    const w = Math.min(this.canvas.width - EDGE, Math.ceil(right)) - x;
    const h = Math.min(this.canvas.height - EDGE, Math.ceil(bottom)) - y;
    if (w > 0 && h > 0) ctx.drawImage(this.canvas, x + EDGE, y + EDGE, w, h, x, y, w, h);
  }
}
