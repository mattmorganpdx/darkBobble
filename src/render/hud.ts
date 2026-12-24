// The strip above the field: health, phials, motes and the count toward the Press.
import { clamp01, diamond, font, linear, spaced, stamp, TAU, type Ctx } from './canvas';
import type { Layout } from './layout';
import { alpha, INK } from './palette';
import type { Sprites } from './sprites';

/** What the HUD shows, already eased by the renderer. */
export interface HudView {
  health: number;
  maxHealth: number;
  /** Trails behind `health` after a wound. */
  ghost: number;
  phials: number;
  motes: number;
  misses: number;
  missLimit: number;
  time: number;
}

const PHIAL_GAP = 30;

/** Where motes fly to. */
export const motesAt = (l: Layout) => ({ x: l.hud.x + l.hud.w - 11, y: l.hud.y + 21 });

function healthBar(ctx: Ctx, l: Layout, v: HudView): void {
  const x = l.hud.x + 7;
  const y = l.hud.y + 13;
  const w = l.hud.w * 0.54;
  const h = 11;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x, y, w, h);
  const inner = w - 2;
  ctx.fillStyle = '#b9a05a';
  ctx.fillRect(x + 1, y + 1, inner * clamp01(v.ghost / v.maxHealth), h - 2);
  ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [
    [0, '#c93a2c'],
    [0.4, INK.blood],
    [1, INK.bloodDark],
  ]);
  ctx.fillRect(x + 1, y + 1, inner * clamp01(v.health / v.maxHealth), h - 2);
  ctx.fillStyle = 'rgba(255,220,200,0.2)';
  ctx.fillRect(x + 1, y + 2, inner * clamp01(v.health / v.maxHealth), 1);
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK.goldDark;
  ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  ctx.strokeStyle = alpha(INK.gold, 0.75);
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  for (const end of [x - 1, x + w + 1]) {
    diamond(ctx, end, y + h / 2, 7);
    ctx.fillStyle = '#17110a';
    ctx.fill();
    ctx.strokeStyle = INK.gold;
    ctx.stroke();
    diamond(ctx, end, y + h / 2, 2.6);
    ctx.fillStyle = INK.goldBright;
    ctx.fill();
  }
}

const PHIAL = new Path2D('M-3 -12 V-5 C-12 0 -10 12 0 12 C10 12 12 0 3 -5 V-12 Z');

function phial(ctx: Ctx, x: number, y: number, full: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,25,22,0.95)';
  ctx.fill(PHIAL);
  if (full) {
    ctx.save();
    ctx.clip(PHIAL);
    ctx.fillStyle = linear(ctx, 0, -3, 0, 12, [
      [0, '#ffd27a'],
      [0.35, '#ef8a26'],
      [1, '#7a2c08'],
    ]);
    ctx.fillRect(-12, -2, 24, 15);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-4.6, 3.5, 1.2, 3.4, 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = full ? INK.gold : alpha(INK.ash, 0.55);
  ctx.stroke(PHIAL);
  ctx.fillStyle = full ? INK.goldBright : INK.ash;
  ctx.fillRect(-4.5, -14.5, 9, 3);
  ctx.restore();
}

export function drawHud(ctx: Ctx, l: Layout, v: HudView, sprites: Sprites): void {
  const shade = l.hud.y + l.hud.h;
  ctx.fillStyle = linear(ctx, 0, 0, 0, shade + 14, [
    [0, 'rgba(6,5,8,0.97)'],
    [0.72, 'rgba(6,5,8,0.88)'],
    [1, 'rgba(6,5,8,0)'],
  ]);
  ctx.fillRect(0, 0, l.width, shade + 14);

  healthBar(ctx, l, v);

  const slots = Math.max(v.phials, 3);
  const crowded = slots > 4;
  for (let i = 0; i < (crowded ? 1 : slots); i++) {
    const x = l.hud.x + 15 + i * PHIAL_GAP;
    const y = l.hud.y + 52;
    if (i < v.phials) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.4;
      stamp(ctx, sprites.light.warm, x, y + 3, 40);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    phial(ctx, x, y, i < v.phials);
  }
  ctx.textBaseline = 'alphabetic';
  if (crowded) {
    ctx.font = font(17);
    ctx.fillStyle = INK.bone;
    ctx.textAlign = 'left';
    ctx.fillText(`× ${v.phials}`, l.hud.x + 34, l.hud.y + 58);
  }

  // Motes.
  const at = motesAt(l);
  ctx.globalCompositeOperation = 'lighter';
  stamp(ctx, sprites.light.gold, at.x, at.y, 34);
  ctx.globalCompositeOperation = 'source-over';
  diamond(ctx, at.x, at.y, 6);
  ctx.fillStyle = '#fff3cc';
  ctx.fill();
  ctx.font = font(21);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK.bone;
  ctx.fillText(Math.round(v.motes).toLocaleString('en-US'), at.x - 14, at.y + 7);

  // The Press.
  const right = l.hud.x + l.hud.w - 11;
  const y = l.hud.y + 53;
  const gap = Math.min(17, 110 / v.missLimit);
  const urgent = v.misses >= v.missLimit - 1;
  for (let i = 0; i < v.missLimit; i++) {
    const x = right - (v.missLimit - 1 - i) * gap;
    const filled = i < v.misses;
    if (filled) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = urgent ? 0.7 + 0.3 * Math.sin(v.time * 7) : 0.6;
      stamp(ctx, sprites.light.red, x, y, 34);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    diamond(ctx, x, y, 5.5);
    ctx.fillStyle = filled ? '#ff6a48' : 'rgba(12,10,12,0.9)';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = filled ? '#ffb89a' : alpha(INK.gold, 0.65);
    ctx.stroke();
  }
  ctx.font = font(10.5);
  ctx.fillStyle = urgent ? '#e88a6c' : INK.ash;
  spaced(ctx, 'THE PRESS', right - (v.missLimit - 1) * gap - 14, y + 3.5, 1.6, 'right');
}
