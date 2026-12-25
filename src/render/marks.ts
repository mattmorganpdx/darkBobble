// Small news by the HUD: what is still to come from rites and items, what a charm just did, and what was picked up.
import { CHARMS } from '../data/charms';
import { SLINGS } from '../data/slings';
import type { Boons } from '../sim/types';
import { clamp01, easeOut, font, linear, stamp, TAU, type Ctx } from './canvas';
import type { GearIcons } from './gear-icons';
import type { Layout } from './layout';
import { look } from './look';
import { alpha, INK } from './palette';
import type { Sprites } from './sprites';

const ORDER: Array<keyof Boons> = ['still', 'ward', 'mend', 'pitch'];
const EDGES: Record<keyof Boons, string> = { still: '#9cc6e6', ward: '#e0c98c', mend: '#93d47e', pitch: '#ff8a4a' };
const MARK = { w: 27, h: 20 };

/** Beside the phials, two to a row. */
export function drawBoons(ctx: Ctx, l: Layout, icons: GearIcons, boons: Boons, flare: Record<keyof Boons, number>, sprites: Sprites): void {
  const x = l.phials.x + l.phials.w + 4;
  ORDER.filter((b) => boons[b] > 0).forEach((boon, i) => {
    const left = x + (i % 2) * (MARK.w + 1);
    const top = l.phials.y + 1 + Math.floor(i / 2) * (MARK.h + 2);
    if (flare[boon] > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp01(flare[boon]);
      stamp(ctx, sprites.light.white, left + MARK.w / 2, top + MARK.h / 2, 60);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = 'rgba(10,8,10,0.94)';
    ctx.fillRect(left, top, MARK.w, MARK.h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = alpha(EDGES[boon], 0.9);
    ctx.strokeRect(left + 0.5, top + 0.5, MARK.w - 1, MARK.h - 1);
    stamp(ctx, icons.boon[boon], left + 9.5, top + MARK.h / 2, 16);
    ctx.font = font(13, 'bold');
    ctx.textAlign = 'center';
    ctx.fillStyle = INK.bone;
    ctx.fillText(String(boons[boon]), left + 20.5, top + 14.5);
  });
}

export interface Ribbon {
  text: string;
  since: number;
}
const RIBBON_LIFE = 1.9;

/** What to call whatever a perk came from. */
export const perkName = (from: string): string => CHARMS[from]?.name ?? SLINGS[from]?.name ?? from;
export const ribbonAt = (l: Layout, foot: number, line = 0) => ({ x: l.hud.x + 6, y: foot + 20 + line * 25 });

/** The charms that have just gone off, by name. Returns the ones still to be seen. */
export function drawRibbons(ctx: Ctx, l: Layout, foot: number, ribbons: Ribbon[], now: number): Ribbon[] {
  const seen = ribbons.filter((r) => now - r.since < RIBBON_LIFE);
  seen.forEach(({ text, since }, i) => {
    const age = now - since;
    const { x, y } = ribbonAt(l, foot, i);
    ctx.font = font(15, 'italic');
    ctx.textAlign = 'left';
    const w = ctx.measureText(text).width + 34;
    const slide = look.calm ? 0 : (1 - easeOut(age / 0.25)) * -24;
    ctx.globalAlpha = Math.min(clamp01(age * 8), clamp01((RIBBON_LIFE - age) * 3));
    ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [
      [0, 'rgba(12,9,11,0.94)'],
      [0.75, 'rgba(12,9,11,0.88)'],
      [1, 'rgba(12,9,11,0)'],
    ]);
    ctx.fillRect(x + slide, y - 12, w, 23);
    ctx.fillStyle = INK.gold;
    ctx.fillRect(x + slide, y - 12, 2, 23);
    const flash = clamp01(1 - age / 0.5);
    ctx.fillStyle = flash > 0.4 ? '#fffbe8' : INK.goldBright;
    ctx.fillText(text, x + slide + 11, y + 5);
    ctx.globalAlpha = 1;
  });
  return seen;
}

const POUCH_LIFE = 2.2;
/** Where things found fly to. */
export const pouchAt = (l: Layout, foot: number) => ({ x: l.hud.x + l.hud.w - 14, y: foot + 22 });

/** A pouch that comes out while something goes into it. `since` is when it was called for. */
export function drawPouch(ctx: Ctx, l: Layout, foot: number, since: number, now: number, sprites: Sprites): void {
  const age = now - since;
  if (age < 0 || age > POUCH_LIFE) return;
  const { x, y } = pouchAt(l, foot);
  const shown = Math.min(clamp01(age * 6), clamp01((POUCH_LIFE - age) * 3));
  const caught = clamp01(1 - Math.abs(age - 0.85) / 0.25);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = shown * (0.3 + 0.7 * caught);
  stamp(ctx, sprites.light.gold, 0, 0, 62);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = shown;
  ctx.beginPath();
  ctx.arc(0, 1, 19, 0, TAU);
  ctx.fillStyle = 'rgba(12,9,11,0.9)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = alpha(INK.gold, 0.8);
  ctx.stroke();
  ctx.scale(1 + caught * 0.16, 1 + caught * 0.16);
  ctx.beginPath();
  ctx.moveTo(-5, -5);
  ctx.bezierCurveTo(-15, 2, -12, 13, 0, 13);
  ctx.bezierCurveTo(12, 13, 15, 2, 5, -5);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -6, 0, 13, [
    [0, '#9a6c3e'],
    [1, '#3f2612'],
  ]);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#150c05';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5, -5);
  ctx.lineTo(-9, -11);
  ctx.quadraticCurveTo(0, -7, 9, -11);
  ctx.lineTo(5, -5);
  ctx.closePath();
  ctx.fillStyle = '#80552e';
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK.goldBright;
  ctx.beginPath();
  ctx.moveTo(-5.5, -5);
  ctx.lineTo(5.5, -5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 4, 2.6, 0, TAU);
  ctx.fillStyle = INK.gold;
  ctx.fill();
  ctx.restore();
}
