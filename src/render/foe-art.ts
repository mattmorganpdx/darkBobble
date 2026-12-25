// Puts the Gloam on screen: the portrait and how it moves, then the tag with its intent and its health.
import { ENEMIES } from '../data/enemies';
import { isHidden } from '../sim/enemies';
import { cellCentre, type Point } from '../sim/types';
import { clamp01, easeInOut, easeOut, flame, flicker, font, linear, spaced, stamp, TAU, type Ctx } from './canvas';
import type { Foe } from './foes';
import { markOf, type IntentIcons } from './intents';
import { BOSS_BAR_HEIGHT } from './layout';
import { alpha, GLASS, INK } from './palette';
import { auraOf, offsetOf, type Gallery } from './portraits';
import type { Sprites } from './sprites';
import { drawThing } from './things';

export interface FoeStage {
  ctx: Ctx;
  unit: number;
  clock: number;
  /** Time for idle motion. Stands still under reduced motion. */
  idle: number;
  calm: boolean;
  /** The lamps, 0 to 1. */
  light: number;
  sprites: Sprites;
  gallery: Gallery;
  icons: IntentIcons;
  /** A rite has stopped them all: nothing moves and no countdown matters. */
  stilled: boolean;
  /** A countdown is not shown until it is at 1 (`FightRules.hushed`). */
  hushed: boolean;
  /** Board space to screen, at the scroll now shown. */
  place(p: Point): Point;
}

/** Seconds a staggered one is seen to reel, however soon it recovers. */
const DAZED = 1.2;
/** Seconds between blinks, and how long one takes. */
const BLINK_EVERY = 4.7;
const BLINK = 0.13;
/** Seconds to cross to the next cell. */
export const GLIDE = 0.24;

/** Where the middle of it is on screen now, pushed or falling. */
export function foeAt(s: Pick<FoeStage, 'place' | 'unit' | 'clock'>, f: Foe): Point {
  const p = s.place(f.middle);
  const age = s.clock - f.since.hurt;
  const spring = Math.exp(-age * 12) * Math.cos(age * 26);
  const yet = 1 - easeInOut((s.clock - f.since.move) / GLIDE);
  return { x: p.x + (f.push.x * spring + f.came.x * yet + (f.fall?.x ?? 0)) * s.unit, y: p.y + (f.push.y * spring + f.came.y * yet + (f.fall?.y ?? 0)) * s.unit };
}

/** Past the end and back, for things that spring into being. */
const overshoot = (t: number): number => 1 + 2.7 * (clamp01(t) - 1) ** 3 + 1.7 * (clamp01(t) - 1) ** 2;

export function drawFoe(s: FoeStage, f: Foe, parry: boolean): void {
  const { ctx, unit: u, clock, idle, sprites } = s;
  const art = s.gallery.for(f);
  const p = foeAt(s, f);
  const own = offsetOf(f.id);
  const reel = clock - f.since.reel;
  const dazed = f.staggered || reel < DAZED;
  const acting = clock - f.since.act;
  const phasing = clock - f.since.phase;
  const swell = acting < 0.4 ? Math.sin(clamp01(acting / 0.4) * Math.PI) : 0;
  const heave = phasing < 0.9 ? Math.sin(clamp01(phasing / 0.9) * Math.PI) : 0;
  // Drawn in, it is little more than its eyes.
  const there = isHidden(f) && !f.fall && !dazed ? 0.26 : 1;
  if (!f.fall) drawReach(s, f, p);

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01((0.5 + 0.1 * Math.sin(idle * 1.4 + own) + swell * 0.4 + heave * 0.4) * s.light * there);
  ctx.drawImage(sprites.light[auraOf(f.def)], p.x - f.reach.x * u * 1.7, p.y - f.reach.y * u * 1.7, f.reach.x * u * 3.4, f.reach.y * u * 3.4);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (!s.calm) {
    ctx.rotate(Math.sin(reel * 30) * 0.24 * Math.exp(-reel * 5) + (dazed ? 0.09 : 0));
    if (heave > 0) ctx.translate(Math.sin(clock * 60) * heave * u * 0.04, 0);
  }
  if (f.fall) ctx.rotate(f.fall.turn);
  const breath = Math.sin(idle * (f.reach.x > 1.2 ? 1.1 : 1.7) + own) * 0.014;
  const grown = overshoot((clock - f.since.born) / 0.38) * (1 + swell * 0.13 + heave * 0.06);
  ctx.scale(grown * (1 - breath), grown * (1 + breath));
  const w = art.width * u;
  const h = art.height * u;
  const put = (image: HTMLCanvasElement): void => ctx.drawImage(image, -w / 2, -h / 2, w, h);

  ctx.globalAlpha = there;
  put(art.body);
  const blink = !s.calm && (idle + own * 3) % BLINK_EVERY < BLINK;
  ctx.globalAlpha = dazed ? 0.3 : blink ? 0.12 : clamp01((0.88 + 0.12 * Math.sin(idle * 2.3 + own)) * (0.45 + 0.55 * there) + swell);
  put(art.lit);
  if (swell + heave > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp01(swell + heave);
    put(art.lit);
    ctx.globalCompositeOperation = 'source-over';
  }
  art.wicks.forEach((wick, i) => {
    const size = wick.size * u * flicker(idle, i + own) * (dazed ? 0.4 : 1 + 0.5 * (swell + heave));
    ctx.globalAlpha = 0.96 * there;
    flame(ctx, wick.x * u, wick.y * u, size * 0.82, Math.sin(idle * 3.1 + i * 2 + own) * size * 0.14);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * s.light * there;
    stamp(ctx, sprites.light.warm, wick.x * u, wick.y * u - size * 0.6, size * 4.4);
    ctx.globalCompositeOperation = 'source-over';
  });
  if (s.stilled) {
    // Rimed over.
    ctx.globalAlpha = 0.3;
    put(art.flash);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4;
    stamp(ctx, sprites.glows.tide, 0, 0, Math.max(w, h) * 1.3);
    ctx.globalCompositeOperation = 'source-over';
  }
  const struck = 1 - (clock - f.since.hurt) / 0.17;
  if (struck > 0) {
    ctx.globalAlpha = clamp01(struck) * 0.85;
    put(art.flash);
  }
  if (parry) {
    const beat = s.calm ? 0.8 : 0.5 + 0.5 * Math.sin(clock * 7);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 + 0.45 * beat;
    if (!s.calm) ctx.scale(1 + 0.035 * beat, 1 + 0.035 * beat);
    put(art.ring);
    ctx.globalAlpha = 0.3 * beat;
    ctx.scale(1.07, 1.07);
    put(art.ring);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (f.fall) return;
  if (dazed) drawDaze(s, f, p);
  drawGuard(s, f, p);
}

/** How far its aura goes: everything it lends its strength to is inside. */
function drawReach(s: FoeStage, f: Foe, p: Point): void {
  const aura = ENEMIES[f.def]?.aura;
  if (!aura) return;
  const { ctx, unit: u, idle } = s;
  const r = (aura.reach + Math.max(f.reach.x, f.reach.y) - 0.1) * u;
  const beat = 0.5 + 0.5 * Math.sin(idle * 1.7 + offsetOf(f.id));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (0.13 + 0.05 * beat) * s.light;
  stamp(ctx, s.sprites.light[auraOf(f.def)], p.x, p.y, r * 2.5);
  ctx.globalAlpha = (0.4 + 0.25 * beat) * s.light;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#f3dcae';
  ctx.setLineDash([u * 0.1, u * 0.2]);
  ctx.lineDashOffset = -idle * u * 0.25;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Armour as plates bolted across its foot. A shield as a shell of the humour that breaks it, with that orb set in the rim. */
function drawGuard(s: FoeStage, f: Foe, p: Point): void {
  const { ctx, unit: u, clock, idle } = s;
  const { armour, shield } = ENEMIES[f.def] ?? {};
  const rang = clamp01(1 - (clock - f.since.block) / 0.35);
  const [rx, ry] = [f.reach.x * u, f.reach.y * u];
  if (armour) {
    for (const [from, to] of [[0.3, 1.18], [1.38, 1.76], [1.96, 2.84]]) {
      for (const [width, colour] of [[0.17, '#0b0a0d'], [0.11, '#6f7883'], [0.035, '#c9d3dc']] as const) {
        ctx.lineWidth = u * width;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx * 0.94, ry * 0.94, 0, from, to);
        ctx.stroke();
      }
    }
  }
  if (!f.shielded) return;
  // One that a trait puts up has no humour that breaks it.
  const humour = shield ?? 'bone';
  const glass = GLASS[humour];
  const beat = 0.5 + 0.5 * Math.sin(idle * 2.2 + offsetOf(f.id));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.34 + 0.12 * beat + 0.5 * rang;
  stamp(ctx, s.sprites.glows[humour], p.x, p.y, Math.max(rx, ry) * 3.1);
  ctx.globalCompositeOperation = 'source-over';
  for (const [grown, width, a] of [[1.12, 0.075, 0.95], [1.02, 0.025, 0.5]]) {
    ctx.globalAlpha = Math.min(1, a * (0.75 + 0.25 * beat) + rang);
    ctx.lineWidth = u * width;
    ctx.strokeStyle = rang > 0.4 ? '#ffffff' : glass.core;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * grown, ry * grown, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (shield) drawThing(ctx, s.sprites, { kind: 'orb', humour: shield }, p.x + rx * 0.8, p.y - ry * 0.8, u * 0.42, idle);
  ctx.restore();
}

/** Sparks that circle a staggered one. */
function drawDaze(s: FoeStage, f: Foe, p: Point): void {
  const { ctx, unit: u } = s;
  const rx = f.reach.x * u * 0.95;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = s.idle * 3.4 + (i / 4) * TAU;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(a);
    stamp(ctx, s.sprites.light.gold, p.x + Math.cos(a) * rx, p.y - f.reach.y * u * 0.62 + Math.sin(a) * rx * 0.28, u * (0.36 + 0.1 * Math.sin(a)));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function pill(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const r = h / 2;
  ctx.beginPath();
  ctx.arc(x - w / 2 + r, y, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.arc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
}

/** Tags hang from the foot of an enemy, in the notch between the orbs below, so its head is never covered. */
const tagHeight = (s: FoeStage, f: Foe): number => Math.max(18, Math.min(28, s.unit * 0.43)) * (f.cells.length > 1 ? 1.25 : 1);

/** How far below its middle a tag hangs, in orb diameters. Lower for one with a gap at its foot, which may hold something worth seeing. */
const footOf = ({ cells, middle, reach }: Foe): number => {
  const low = Math.max(...cells.map((c) => c.row));
  const isOpen = cells.length > 1 && !cells.some((c) => c.row === low && Math.abs(cellCentre(c.row, c.col).x - middle.x) < 0.75);
  return reach.y + (isOpen ? 0.3 : 0);
};

/** What it does next and in how many turns. `parry` is whether hurting it now can stagger it. `above` is the lowest the HUD reaches: nothing is drawn under it. */
export function drawTag(s: FoeStage, f: Foe, parry: boolean, above: number): void {
  if (!f.intent || f.countdown <= 0 || f.fall || f.health <= 0) return;
  const { ctx, unit: u, clock } = s;
  const p = foeAt(s, f);
  const h = tagHeight(s, f);
  const w = h * 1.86;
  const top = above + h * 0.95;
  // Still up out of sight: its tag waits at the top, so what it does never comes without warning.
  const foot = p.y + footOf(f) * u;
  const hidden = foot < top;
  const y = hidden ? top : foot;
  const shown = clamp01((clock - f.since.born) * 4 - 0.6);
  if (shown <= 0) return;
  const hot = parry && !hidden && !s.stilled;
  const beat = hot && !s.calm ? 0.5 + 0.5 * Math.sin(clock * 7) : 0;
  ctx.save();
  ctx.globalAlpha = shown;
  ctx.translate(p.x, y);
  ctx.scale(1 + beat * 0.12, 1 + beat * 0.12);
  if (hidden) {
    ctx.beginPath();
    ctx.moveTo(-h * 0.26, -h * 0.58);
    ctx.lineTo(0, -h * 0.86);
    ctx.lineTo(h * 0.26, -h * 0.58);
    ctx.closePath();
    ctx.fillStyle = INK.goldBright;
    ctx.fill();
  }
  if (hot) {
    ctx.globalCompositeOperation = 'lighter';
    stamp(ctx, s.sprites.light.warm, 0, 0, w * (1.7 + beat * 0.5));
    ctx.globalCompositeOperation = 'source-over';
  }
  pill(ctx, 0, 0, w + 3, h + 3);
  ctx.fillStyle = '#060407';
  ctx.fill();
  pill(ctx, 0, 0, w, h);
  ctx.fillStyle = hot ? '#ffc55c' : s.stilled ? '#23282e' : '#1d161b';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = hot ? '#fff3cf' : s.stilled ? alpha('#a9b8c6', 0.6) : alpha(INK.gold, 0.85);
  ctx.stroke();
  const quiet = s.stilled ? 0.4 : f.staggered ? 0.45 : 1;
  ctx.globalAlpha = shown * quiet;
  stamp(ctx, s.icons[hot ? 'hot' : 'calm'][markOf(f.def, f.intent)], -w / 2 + h * 0.56, 0, h * 0.8);
  ctx.font = font(h * 0.84, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hot ? '#2a0a04' : s.stilled ? '#c3ccd4' : parry ? '#ff9a5e' : INK.bone;
  ctx.fillText(s.hushed && f.countdown > 1 ? '?' : String(f.countdown), w / 2 - h * 0.5, h * 0.06);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/** Blood, what was just lost, and the dark. */
export function drawBlood(ctx: Ctx, x: number, y: number, w: number, h: number, bar: number, ghost: number): void {
  ctx.fillStyle = 'rgba(8,4,6,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ecc673';
  ctx.fillRect(x, y, w * clamp01(ghost), h);
  ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [
    [0, '#d8432f'],
    [0.45, INK.blood],
    [1, '#4d0f0c'],
  ]);
  ctx.fillRect(x, y, w * clamp01(bar), h);
}

/** Under the tag of each one that has been hurt. */
export function drawFoeHealth(s: FoeStage, f: Foe, above: number): void {
  if (f.fall || (f.health >= f.maxHealth && f.ghost >= f.maxHealth - 0.5)) return;
  const { ctx, unit: u } = s;
  const p = foeAt(s, f);
  const w = Math.max(0.78, f.reach.x * 1.15) * u;
  const h = f.cells.length > 1 ? 7 : 5;
  const x = p.x - w / 2;
  const y = p.y + footOf(f) * u + tagHeight(s, f) / 2 + 2;
  if (y < above) return;
  ctx.fillStyle = '#060407';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  drawBlood(ctx, x, y, w, h, f.bar / f.maxHealth, f.ghost / f.maxHealth);
  ctx.lineWidth = 1;
  ctx.strokeStyle = alpha(INK.gold, 0.8);
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
}

/** Name and health across the top. `y` is the top of its strip, `shown` 0 to 1. */
export function drawBossBar(s: FoeStage, f: Foe, x: number, y: number, w: number, shown: number): void {
  const { ctx } = s;
  const long = w * easeOut(shown);
  const left = x + (w - long) / 2;
  ctx.fillStyle = linear(ctx, 0, y - 6, 0, y + BOSS_BAR_HEIGHT + 10, [
    [0, 'rgba(6,5,8,0)'],
    [0.3, 'rgba(6,5,8,0.8)'],
    [0.75, 'rgba(6,5,8,0.7)'],
    [1, 'rgba(6,5,8,0)'],
  ]);
  ctx.fillRect(0, y - 6, x * 2 + w, BOSS_BAR_HEIGHT + 16);
  ctx.globalAlpha = clamp01(shown * 1.5 - 0.4);
  ctx.font = font(14);
  ctx.fillStyle = INK.goldBright;
  spaced(ctx, f.name.toUpperCase(), x + w / 2, y + 14, 3.2);
  ctx.globalAlpha = 1;
  const top = y + 22;
  const h = 9;
  drawBlood(ctx, left, top, long, h, f.bar / f.maxHealth, f.ghost / f.maxHealth);
  // Where it changes.
  for (const { belowHealth } of ENEMIES[f.def]?.phases ?? []) {
    const at = left + long * belowHealth;
    ctx.fillStyle = '#060407';
    ctx.fillRect(at - 1.5, top, 3, h);
    ctx.fillStyle = INK.gold;
    ctx.fillRect(at - 0.5, top, 1, h);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK.goldDark;
  ctx.strokeRect(left - 2.5, top - 2.5, long + 5, h + 5);
  ctx.strokeStyle = alpha(INK.gold, 0.85);
  ctx.strokeRect(left - 1.5, top - 1.5, long + 3, h + 3);
  for (const end of [left - 2, left + long + 2]) {
    ctx.beginPath();
    ctx.moveTo(end, top - 5);
    ctx.lineTo(end + 7, top + h / 2);
    ctx.lineTo(end, top + h + 5);
    ctx.lineTo(end - 7, top + h / 2);
    ctx.closePath();
    ctx.fillStyle = '#17110a';
    ctx.fill();
    ctx.strokeStyle = INK.gold;
    ctx.stroke();
  }
}
