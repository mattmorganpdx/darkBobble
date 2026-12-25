// What there is to press around the sling: rites with their charge, items, and what comes up when one is held, aimed or
// asked about. It draws what the renderer and the input tell it, and decides nothing.
import { GOODS_WORDS } from '../data/goods';
import { riteLine } from '../data/rites';
import type { CellRef, EquippedRite, Humour, ItemKind } from '../sim/types';
import { RITE_RULES } from '../sim/rites';
import { clamp01, diamond, easeOut, font, linear, spaced, stamp, TAU, type Ctx } from './canvas';
import { riteColour, type GearIcons } from './gear-icons';
import { AIM_WORDS, riteName } from './gear-words';
import { chipsFor, type Controls, type Layout, type Rect } from './layout';
import { alpha, GLASS, INK } from './palette';
import type { Sprites } from './sprites';

export type Control = { kind: 'rite'; slot: number } | { kind: 'item'; item: ItemKind };
export const sameControl = (a: Control | null, b: Control | null): boolean =>
  a === b || (!!a && !!b && (a.kind === 'rite' ? b.kind === 'rite' && a.slot === b.slot : b.kind === 'item' && a.item === b.item));

/** A rite waiting to be told where. */
export interface Choice {
  slot: number;
  /** The cells that would do. */
  cells: CellRef[];
  /** The humours that would, for a rite aimed at one. Not those only fog holds. */
  humours: Humour[];
  /** What the finger is on. */
  focus: CellRef | Humour | null;
}

/** What the player's hand is doing with the controls. The input keeps it, the renderer shows it. */
export interface Hand {
  pressed: Control | null;
  /** A word about a control: what it does, or with `why`, why it did nothing. */
  tip: { of: Control; why?: string } | null;
  choice: Choice | null;
  /** The wick has been touched once. */
  leaving: boolean;
}
export const emptyHand = (): Hand => ({ pressed: null, tip: null, choice: null, leaving: false });

/** What the renderer knows of the gear, as shown so far. */
export interface GearView {
  rites: EquippedRite[];
  charge: number;
  chargeMax: number;
  /** `charge` as drawn: `bar` catches up, `ghost` a moment later. */
  bar: number;
  ghost: number;
  /** 1 as charge comes in, then fading. */
  pulse: number;
  /** Whether each rite would come to anything now. */
  castable: boolean[];
  /** 1 as each rite comes within reach, or is used, then fading. */
  flare: number[];
  items: Record<ItemKind, number>;
  time: number;
}

interface Stage {
  ctx: Ctx;
  l: Layout;
  controls: Controls;
  gear: GearView;
  hand: Hand;
  icons: GearIcons;
  sprites: Sprites;
}

export const middleOf = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const rectOf = (controls: Controls, control: Control): Rect | undefined =>
  control.kind === 'rite' ? controls.rites[control.slot] : controls.items.find((i) => i.item === control.item);

/** A plate with its corners cut. */
function plate(ctx: Ctx, { x, y, w, h }: Rect, cut: number, inset = 0): void {
  const [l, t, r, b] = [x + inset, y + inset, x + w - inset, y + h - inset];
  ctx.beginPath();
  ctx.moveTo(l + cut, t);
  ctx.lineTo(r - cut, t);
  ctx.lineTo(r, t + cut);
  ctx.lineTo(r, b - cut);
  ctx.lineTo(r - cut, b);
  ctx.lineTo(l + cut, b);
  ctx.lineTo(l, b - cut);
  ctx.lineTo(l, t + cut);
  ctx.closePath();
}

const glow = (s: Stage, light: keyof Sprites['light'], x: number, y: number, size: number, strength: number): void => {
  s.ctx.globalCompositeOperation = 'lighter';
  s.ctx.globalAlpha = clamp01(strength);
  stamp(s.ctx, s.sprites.light[light], x, y, size);
  s.ctx.globalAlpha = 1;
  s.ctx.globalCompositeOperation = 'source-over';
};

function drawRite(s: Stage, slot: number): void {
  const { ctx, gear, icons, hand } = s;
  const r = s.controls.rites[slot];
  const rite = gear.rites[slot];
  const lit = gear.charge >= rite.cost;
  const ready = lit && gear.castable[slot];
  const held = sameControl(hand.pressed, { kind: 'rite', slot });
  const flare = gear.flare[slot] ?? 0;
  const { x, y } = middleOf(r);
  const cut = r.w * 0.17;

  ctx.save();
  if (held) {
    ctx.translate(x, y);
    ctx.scale(0.94, 0.94);
    ctx.translate(-x, -y);
  }
  if (lit) glow(s, 'warm', x, y, r.w * (1.75 + flare * 1.2), (ready ? 0.62 + 0.1 * Math.sin(gear.time * 3 + slot) : 0.3) + flare * 0.5);
  plate(ctx, r, cut);
  ctx.fillStyle = '#060407';
  ctx.fill();
  plate(ctx, r, cut, 2);
  ctx.fillStyle = linear(ctx, 0, r.y, 0, r.y + r.h, lit ? [[0, '#4a3a2a'], [1, '#1d1513']] : [[0, '#221d22'], [1, '#121014']]);
  ctx.fill();
  if (!lit) {
    // How near it is.
    ctx.save();
    ctx.clip();
    const share = clamp01(gear.bar / rite.cost);
    const top = r.y + r.h - (r.h - 4) * share;
    ctx.fillStyle = alpha(INK.gold, 0.2);
    ctx.fillRect(r.x, top, r.w, r.h);
    ctx.fillStyle = alpha(INK.goldBright, 0.6);
    if (share > 0) ctx.fillRect(r.x, top, r.w, 1.2);
    ctx.restore();
  }
  plate(ctx, r, cut, 2);
  ctx.lineWidth = held || ready ? 2 : 1.3;
  ctx.strokeStyle = ready ? INK.goldBright : lit ? alpha(INK.gold, 0.8) : alpha(INK.ash, 0.45);
  ctx.stroke();

  ctx.globalAlpha = ready ? 1 : lit ? 0.75 : 0.85;
  stamp(ctx, icons.rite(rite, ready), x, y - r.h * 0.1, r.w * 0.56);
  if (flare > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = flare;
    stamp(ctx, icons.rite(rite, true), x, y - r.h * 0.1, r.w * (0.56 + 0.3 * (1 - flare)));
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
  ctx.font = font(r.w * 0.25, 'bold');
  ctx.textAlign = 'center';
  ctx.fillStyle = lit ? INK.goldBright : INK.ash;
  ctx.fillText(String(rite.cost), x, r.y + r.h - r.h * 0.12);
  ctx.restore();
}

function drawItem(s: Stage, r: Rect & { item: ItemKind }): void {
  const { ctx, gear, icons, hand } = s;
  const left = gear.items[r.item];
  if (left <= 0) return;
  const held = sameControl(hand.pressed, { kind: 'item', item: r.item });
  const hot = r.item === 'wick' && hand.leaving;
  const { x, y } = middleOf(r);
  const radius = (r.w / 2 - 2) * (held ? 0.93 : 1);
  if (hot) glow(s, 'warm', x, y, r.w * 2.4, 0.7 + 0.3 * Math.sin(gear.time * 6));
  ctx.beginPath();
  ctx.arc(x, y, radius + 1.5, 0, TAU);
  ctx.fillStyle = '#060407';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = linear(ctx, 0, r.y, 0, r.y + r.h, hot ? [[0, '#7a5524'], [1, '#33200c']] : [[0, '#38302c'], [1, '#161214']]);
  ctx.fill();
  ctx.lineWidth = hot ? 2.4 : 1.4;
  ctx.strokeStyle = hot || held ? INK.goldBright : alpha(INK.gold, 0.8);
  ctx.stroke();
  stamp(ctx, icons.item[r.item], x, y - 1, r.w * 0.58);
  // How many, on a stud at its foot.
  const [bx, by] = [x + radius * 0.72, y + radius * 0.7];
  ctx.beginPath();
  ctx.arc(bx, by, 8.5, 0, TAU);
  ctx.fillStyle = '#0d090b';
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = alpha(INK.gold, 0.9);
  ctx.stroke();
  ctx.font = font(12, 'bold');
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.bone;
  ctx.fillText(String(left), bx, by + 4);
}

function drawCharge(s: Stage): void {
  const { ctx, gear } = s;
  const r = s.controls.charge;
  if (!r || gear.chargeMax <= 0) return;
  const heightOf = (n: number): number => r.h * clamp01(n / gear.chargeMax);
  const foot = r.y + r.h;
  ctx.fillStyle = '#060407';
  ctx.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  if (gear.pulse > 0.03) glow(s, 'gold', r.x + r.w / 2, foot - heightOf(gear.bar), 60, gear.pulse);
  ctx.fillStyle = 'rgba(255,240,200,0.4)';
  ctx.fillRect(r.x, foot - heightOf(gear.ghost), r.w, heightOf(gear.ghost));
  ctx.fillStyle = linear(ctx, r.x, 0, r.x + r.w, 0, [
    [0, '#8a6420'],
    [0.35, '#ffe39a'],
    [1, '#9a6a1c'],
  ]);
  ctx.fillRect(r.x, foot - heightOf(gear.bar), r.w, heightOf(gear.bar));
  if (gear.bar > 0.5) {
    ctx.fillStyle = '#fff8e0';
    ctx.fillRect(r.x, foot - heightOf(gear.bar), r.w, 1.5);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = alpha(INK.gold, 0.85);
  ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
  // A notch for each rite, in its colour.
  for (const rite of gear.rites) {
    const y = foot - heightOf(rite.cost);
    const reached = gear.charge >= rite.cost;
    ctx.fillStyle = '#060407';
    ctx.fillRect(r.x - 1, y - 1.5, r.w + 2, 3);
    ctx.fillStyle = reached ? INK.goldBright : INK.ash;
    ctx.fillRect(r.x - 1, y - 0.5, r.w + 2, 1);
    // On the side the rites are.
    diamond(ctx, s.l.mirrored ? r.x - 1 : r.x + r.w + 1, y, 3.6);
    ctx.fillStyle = reached ? riteColour(rite) : '#3a3338';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#060407';
    ctx.stroke();
  }
}

export function drawControls(s: Stage): void {
  const { ctx, l, controls } = s;
  ctx.textBaseline = 'alphabetic';
  if (controls.charge) {
    // A board for them to sit on.
    const last = controls.rites[Math.min(1, controls.rites.length - 1)];
    const { x, y, w, h } = controls.charge;
    const left = l.mirrored ? Math.max(l.strip.x - 2, last.x - 6) : x - 5;
    const right = l.mirrored ? x + w + 5 : Math.min(l.strip.x + l.strip.w + 2, last.x + last.w + 6);
    plate(ctx, { x: left, y: y - 5, w: right - left, h: h + 10 }, 8);
    ctx.fillStyle = 'rgba(12,9,12,0.88)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = alpha(INK.gold, 0.35);
    ctx.stroke();
  }
  drawCharge(s);
  controls.rites.forEach((_, slot) => drawRite(s, slot));
  for (const r of controls.items) drawItem(s, r);
}

function wrapped(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return [...lines, line];
}

const BODY = 15;
const LEADING = 19;

interface Note {
  title: string;
  /** Beside the title, at the far end. */
  aside?: string;
  body: string;
  foot?: string;
}

/** A plate of words over the vigil line, with a point toward the control it is about. */
function drawNote(s: Stage, about: Rect, { title, aside, body, foot }: Note): void {
  const { ctx, l } = s;
  const w = Math.min(286, l.strip.w - 12);
  const pad = 14;
  ctx.font = font(BODY);
  const lines = wrapped(ctx, body, w - pad * 2);
  const h = 36 + lines.length * LEADING + (foot ? 21 : 6);
  const at = middleOf(about);
  const x = Math.max(l.strip.x + 4, Math.min(l.strip.x + l.strip.w - w - 4, at.x - w / 2));
  const y = l.strip.y - 14 - h;
  const box = { x, y, w, h };
  plate(ctx, box, 9, -2);
  ctx.fillStyle = 'rgba(4,3,5,0.85)';
  ctx.fill();
  plate(ctx, box, 8);
  ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [[0, 'rgba(38,31,33,0.98)'], [1, 'rgba(17,14,18,0.98)']]);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = alpha(INK.gold, 0.85);
  ctx.stroke();
  const tip = Math.max(x + 18, Math.min(x + w - 18, at.x));
  ctx.beginPath();
  ctx.moveTo(tip - 8, y + h);
  ctx.lineTo(tip, y + h + 9);
  ctx.lineTo(tip + 8, y + h);
  ctx.fillStyle = '#110e12';
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = font(18);
  ctx.fillStyle = INK.goldBright;
  ctx.fillText(title, x + pad, y + 25);
  if (aside) {
    ctx.font = font(14);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK.gold;
    ctx.fillText(aside, x + w - pad, y + 25);
    ctx.textAlign = 'left';
  }
  ctx.font = font(BODY);
  ctx.fillStyle = INK.bone;
  lines.forEach((line, i) => ctx.fillText(line, x + pad, y + 46 + i * LEADING));
  if (!foot) return;
  ctx.font = font(13, 'italic');
  ctx.fillStyle = INK.ash;
  ctx.fillText(foot, x + pad, y + h - 11);
}

function noteOn(s: Stage, { of, why }: NonNullable<Hand['tip']>): Note {
  if (of.kind === 'item') {
    const { one, does } = GOODS_WORDS[of.item];
    return { title: one, body: why ?? does, ...(!why && { aside: `${s.gear.items[of.item]} left` }) };
  }
  const rite = s.gear.rites[of.slot];
  const { takesTurn } = RITE_RULES[rite.effect.kind];
  return { title: riteName(rite), aside: `${rite.cost} charge`, body: why ?? riteLine(rite.effect), ...(!why && { foot: takesTurn ? 'Takes the turn.' : 'Does not take the turn.' }) };
}

/** Whatever is to be read about the controls. Over everything. */
export function drawNotes(s: Stage): void {
  const { hand, controls } = s;
  if (hand.leaving) {
    const wick = rectOf(controls, { kind: 'item', item: 'wick' });
    if (wick) drawNote(s, wick, { title: 'Leave the chamber?', body: 'You keep your motes. What you found here stays.', foot: 'Touch the wick again to burn it.' });
  } else if (hand.tip) {
    const about = rectOf(controls, hand.tip.of);
    if (about) drawNote(s, about, noteOn(s, hand.tip));
  }
}

/** The dark over everything but what can be chosen, and what is being asked. The renderer draws the cells over it. */
export function drawVeil({ ctx, l, gear }: Stage, choice: Choice, shown: number): void {
  const { effect } = gear.rites[choice.slot];
  ctx.fillStyle = `rgba(5,4,8,${0.72 * easeOut(shown)})`;
  ctx.fillRect(0, 0, l.width, l.height);
  const { target } = RITE_RULES[effect.kind];
  if (target === 'none') return;
  const y = choice.humours.length > 0 ? chipsFor(l, 1)[0].y - 14 : l.vigilY - 26;
  ctx.globalAlpha = easeOut(shown);
  ctx.font = font(17);
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 6;
  ctx.fillStyle = INK.goldBright;
  spaced(ctx, AIM_WORDS[target], l.sling.x, y, 1);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

/** The humours to choose from, and the rite they are for, which puts the choice away again. */
export function drawChoice(s: Stage, choice: Choice): void {
  const { ctx, l, sprites, gear } = s;
  drawRite({ ...s, hand: { ...s.hand, pressed: null } }, choice.slot);
  const own = s.controls.rites[choice.slot];
  const beat = 0.5 + 0.5 * Math.sin(gear.time * 6);
  plate(ctx, own, own.w * 0.17, -2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = alpha('#fff3cf', 0.55 + 0.45 * beat);
  ctx.stroke();
  chipsFor(l, choice.humours.length).forEach((r, i) => {
    const humour = choice.humours[i];
    const { x, y } = middleOf(r);
    const on = choice.focus === humour;
    ctx.beginPath();
    ctx.arc(x, y, r.w / 2, 0, TAU);
    ctx.fillStyle = '#0a080b';
    ctx.fill();
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.strokeStyle = on ? '#ffffff' : alpha(GLASS[humour].core, 0.9);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = on ? 1 : 0.45 + 0.2 * beat;
    stamp(ctx, sprites.glows[humour], x, y, r.w * 1.8);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    stamp(ctx, sprites.orbs[humour], x, y, r.w * (on ? 0.9 : 0.8));
  });
}
