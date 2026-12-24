// The strip above the field: health, curse, phials, motes and the count toward the Press.
import { clamp01, diamond, font, linear, spaced, stamp, TAU, type Ctx } from './canvas';
import { drawBlood } from './foe-art';
import type { Layout } from './layout';
import { alpha, INK } from './palette';
import type { Sprites } from './sprites';

/** What the HUD shows, already eased by the renderer. */
export interface HudView {
  health: number;
  /** What health can be now. Half of `fullHealth` while hollowed. */
  maxHealth: number;
  fullHealth: number;
  /** Trails behind `health` after a wound. */
  ghost: number;
  /** 0 to 100. */
  curse: number;
  hollowed: boolean;
  /** 1 as curse is added, then fading. */
  cursePulse: number;
  phials: number;
  motes: number;
  /** 1 as motes arrive, then fading. */
  motePulse: number;
  misses: number;
  missLimit: number;
  time: number;
}

/** Where motes fly to. */
export const motesAt = (l: Layout) => ({ x: l.hud.x + l.hud.w - 11, y: l.hud.y + 21 });

const barOf = (l: Layout) => ({ x: l.hud.x + 7, y: l.hud.y + 10, w: l.hud.w * 0.54, h: 15 });
/** Where numbers about your health come up. */
export const healthAt = (l: Layout) => ({ x: l.phials.x + l.phials.w + 46, y: l.hud.y + l.hud.h + 4 });

function endpiece(ctx: Ctx, x: number, y: number, size: number, edge: string, core: string): void {
  diamond(ctx, x, y, size);
  ctx.fillStyle = '#17110a';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = edge;
  ctx.stroke();
  diamond(ctx, x, y, size * 0.38);
  ctx.fillStyle = core;
  ctx.fill();
}

function healthBar(ctx: Ctx, l: Layout, v: HudView): void {
  const { x, y, w, h } = barOf(l);
  const edge = v.hollowed ? '#9a74c4' : INK.gold;
  const open = w * clamp01(v.maxHealth / v.fullHealth);
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(x, y, w, h);
  drawBlood(ctx, x + 1, y + 1, open - 2, h - 2, v.health / v.maxHealth, v.ghost / v.maxHealth);
  ctx.fillStyle = 'rgba(255,220,200,0.22)';
  ctx.fillRect(x + 1, y + 2, (open - 2) * clamp01(v.health / v.maxHealth), 1);
  if (v.hollowed) {
    // The half that is gone: hatched over, behind a crack.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + open, y, w - open, h);
    ctx.clip();
    ctx.fillStyle = '#160c20';
    ctx.fillRect(x + open, y, w - open, h);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(154,116,196,0.45)';
    ctx.beginPath();
    for (let i = x + open - h; i < x + w; i += 7) {
      ctx.moveTo(i, y + h);
      ctx.lineTo(i + h, y);
    }
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d9b8ff';
    ctx.beginPath();
    ctx.moveTo(x + open + 2, y - 3);
    ctx.lineTo(x + open - 2, y + h * 0.35);
    ctx.lineTo(x + open + 3, y + h * 0.6);
    ctx.lineTo(x + open - 1, y + h + 3);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = v.hollowed ? '#3a2454' : INK.goldDark;
  ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  ctx.strokeStyle = alpha(edge, 0.8);
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  for (const end of [x - 1, x + w + 1]) endpiece(ctx, end, y + h / 2, 8.5, edge, v.hollowed ? '#e3c8ff' : INK.goldBright);

  ctx.font = font(12.5, 'bold');
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10,4,5,0.85)';
  const text = `${Math.max(0, Math.round(Math.min(v.health, v.maxHealth)))} / ${v.maxHealth}`;
  const mid = x + open / 2;
  ctx.strokeText(text, mid, y + h - 3.2);
  ctx.fillStyle = '#fbeede';
  ctx.fillText(text, mid, y + h - 3.2);
}

function curseBar(ctx: Ctx, l: Layout, v: HudView, sprites: Sprites): void {
  const bar = barOf(l);
  const x = bar.x + 18;
  const w = bar.w - 18;
  const y = bar.y + bar.h + 8;
  const some = v.curse > 0.5 || v.hollowed;
  const tint = v.hollowed ? '#e3c8ff' : '#a552f2';
  // Its mark: a closed eye, weeping.
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = some ? '#cf96ff' : alpha(INK.ash, 0.5);
  ctx.beginPath();
  ctx.arc(bar.x + 8, y - 1, 4.2, Math.PI * 0.1, Math.PI * 0.9);
  ctx.moveTo(bar.x + 8, y + 5);
  ctx.lineTo(bar.x + 8, y + 7);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(x, y, w, 5);
  const filled = w * clamp01(v.curse / 100);
  if (v.cursePulse > 0.03) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp01(v.cursePulse);
    stamp(ctx, sprites.light.violet, x + filled, y + 2.5, 46);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = tint;
  ctx.fillRect(x, y, filled, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, filled, 1.2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = some ? alpha('#a77cd6', 0.85) : alpha(INK.ash, 0.35);
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, 6);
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

/** Drawn as a button because it is one: `l.phials` is what a finger has to hit. */
function phialButton(ctx: Ctx, l: Layout, v: HudView, sprites: Sprites): void {
  const { x, y, w, h } = l.phials;
  const some = v.phials > 0;
  const wanted = some && v.health < v.maxHealth * 0.4;
  const cut = 7;
  const frame = (inset: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + cut, y + inset);
    ctx.lineTo(x + w - cut, y + inset);
    ctx.lineTo(x + w - inset, y + cut);
    ctx.lineTo(x + w - inset, y + h - cut);
    ctx.lineTo(x + w - cut, y + h - inset);
    ctx.lineTo(x + cut, y + h - inset);
    ctx.lineTo(x + inset, y + h - cut);
    ctx.lineTo(x + inset, y + cut);
    ctx.closePath();
  };
  frame(1);
  ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [
    [0, 'rgba(58,46,38,0.95)'],
    [1, 'rgba(20,16,17,0.95)'],
  ]);
  ctx.fill();
  if (some) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = wanted ? 0.75 + 0.25 * Math.sin(v.time * 6) : 0.42;
    stamp(ctx, sprites.light.warm, x + 21, y + h / 2 + 2, wanted ? 66 : 48);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.lineWidth = wanted ? 2 : 1.2;
  ctx.strokeStyle = some ? (wanted ? INK.goldBright : alpha(INK.gold, 0.85)) : alpha(INK.ash, 0.4);
  ctx.stroke();
  phial(ctx, x + 21, y + h / 2 + 1.5, some);
  ctx.font = font(20);
  ctx.textAlign = 'left';
  ctx.fillStyle = some ? INK.bone : INK.ash;
  ctx.fillText(String(v.phials), x + 41, y + h / 2 + 7);
}

export function drawHud(ctx: Ctx, l: Layout, v: HudView, sprites: Sprites): void {
  const shade = l.hud.y + l.hud.h;
  ctx.fillStyle = linear(ctx, 0, 0, 0, shade + 14, [
    [0, 'rgba(6,5,8,0.97)'],
    [0.72, 'rgba(6,5,8,0.88)'],
    [1, 'rgba(6,5,8,0)'],
  ]);
  ctx.fillRect(0, 0, l.width, shade + 14);
  ctx.textBaseline = 'alphabetic';

  curseBar(ctx, l, v, sprites);
  healthBar(ctx, l, v);
  phialButton(ctx, l, v, sprites);

  // Motes.
  const at = motesAt(l);
  ctx.globalCompositeOperation = 'lighter';
  stamp(ctx, sprites.light.gold, at.x, at.y, 34 + 26 * v.motePulse);
  ctx.globalCompositeOperation = 'source-over';
  diamond(ctx, at.x, at.y, 6 + 2 * v.motePulse);
  ctx.fillStyle = '#fff3cc';
  ctx.fill();
  ctx.font = font(21);
  ctx.textAlign = 'right';
  ctx.fillStyle = v.motePulse > 0.3 ? INK.goldBright : INK.bone;
  ctx.fillText(Math.round(v.motes).toLocaleString('en-US'), at.x - 14, at.y + 7);

  // The Press.
  const right = l.hud.x + l.hud.w - 11;
  const y = l.phials.y + l.phials.h / 2;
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
