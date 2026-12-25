// Where everything sits, in CSS pixels, for a given screen.
import { COLS, ITEM_KINDS, ROW_PITCH, SLING, VIGIL_ROW, type ItemKind, type Point } from '../sim/types';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  /** Pixels per orb diameter. */
  unit: number;
  /** Top left of view space on screen. */
  field: Point;
  sling: Point;
  /** Centres and scales of the orbs after the loaded one, soonest first. */
  next: Array<Point & { scale: number }>;
  vigilY: number;
  hud: Rect;
  /** Top of the boss's bar, in a chamber laid out for one. */
  bossBarY: number | null;
  /** The button for drinking a phial, all of it touchable. */
  phials: Rect;
  /** What the strip around the sling may use, clear of notches. */
  strip: Rect;
  /** For the left hand: what is usually left of the sling is right of it, and the other way about. */
  mirrored: boolean;
}

/** What is there to press besides the sling. It depends on what is carried, so it is worked out for each chamber. */
export interface Controls {
  /** In slot order. */
  rites: Rect[];
  items: Array<Rect & { item: ItemKind }>;
  /** The charge bar, upright beside the rites. `null` with none equipped. */
  charge: Rect | null;
}

export const HUD_HEIGHT = 84;
/** The boss's name and health, under the HUD. */
export const BOSS_BAR_HEIGHT = 36;
const BOSS_BAR_GAP = 4;
/** Width kept free at the HUD's right end for the pause button, which is DOM. */
export const MENU_WIDTH = 44;
/** Side walls either side of the field. */
export const WALL = 5;
/** Room kept under the sling, in orb diameters. */
const BELOW_SLING = 1.45;
/** Widest an orb gets, so the field stays a column on a desktop. */
const MAX_UNIT = 64;
/** Share of spare height that goes above the field; the rest goes under the sling. */
const SPARE_ABOVE = 0.36;
/** The most orbs of the queue drawn, whatever the loadout shows. */
const NEXT_SLOTS = [
  { dx: -2.2, dy: 0.42, scale: 0.72 },
  { dx: -3.05, dy: 0.66, scale: 0.5 },
  { dx: -3.65, dy: 0.8, scale: 0.4 },
];

/** Room left at the edges of the screen, and under the vigil line for the marks that hang from it. */
const EDGE = 3;
const VIGIL_CLEAR = 9;

/** `boss` keeps room for a boss's bar above the field. */
export function layoutFor(width: number, height: number, insets: Insets, boss = false, mirrored = false): Layout {
  const top = insets.top + HUD_HEIGHT;
  const bar = boss ? BOSS_BAR_GAP + BOSS_BAR_HEIGHT : 0;
  const tall = height - top - insets.bottom;
  const wide = width - insets.left - insets.right - 2 * WALL;
  const unit = Math.min(MAX_UNIT, wide / COLS, (tall - bar) / (SLING.y + BELOW_SLING));
  const spare = Math.max(0, tall - (SLING.y + BELOW_SLING) * unit);
  const field = { x: insets.left + WALL + (wide - COLS * unit) / 2, y: top + Math.max(bar, spare * SPARE_ABOVE) };
  const sling = { x: field.x + SLING.x * unit, y: field.y + SLING.y * unit };
  const vigilY = field.y + VIGIL_ROW * ROW_PITCH * unit + 0.07 * unit;
  const strip = { left: Math.max(insets.left + EDGE, field.x - WALL), right: Math.min(width - insets.right - EDGE, field.x + COLS * unit + WALL), top: vigilY + VIGIL_CLEAR };
  const hudWidth = Math.min(wide - 14, Math.max(COLS * unit, 300));
  const hud = { x: insets.left + WALL + (wide - hudWidth) / 2, y: insets.top, w: hudWidth - MENU_WIDTH, h: HUD_HEIGHT };
  return {
    width,
    height,
    unit,
    field,
    sling,
    next: NEXT_SLOTS.map((s) => ({ x: sling.x + (mirrored ? -s.dx : s.dx) * unit, y: sling.y + s.dy * unit, scale: s.scale })),
    vigilY,
    hud,
    bossBarY: boss ? top + BOSS_BAR_GAP : null,
    phials: { x: hud.x, y: hud.y + 40, w: 66, h: 44 },
    strip: { x: strip.left, y: strip.top, w: strip.right - strip.left, h: height - insets.bottom - EDGE - strip.top },
    mirrored,
  };
}

/** Where a scratched message may be, in rows down the view: under where the clot rests, and over the vigil line. */
const MARK_ROWS = { high: 8.7, low: 10.5 };
const MARK_SIZE = 46;

/** Where each message on the walls is drawn, and touched. */
export const marksFor = ({ field, unit }: Layout, marks: ReadonlyArray<{ side: 'left' | 'right'; height: number }>): Rect[] =>
  marks.map(({ side, height }) => {
    const row = MARK_ROWS.low + (MARK_ROWS.high - MARK_ROWS.low) * height;
    return { x: side === 'left' ? field.x - WALL : field.x + COLS * unit + WALL - MARK_SIZE, y: field.y + (row * ROW_PITCH + 0.5) * unit - MARK_SIZE / 2, w: MARK_SIZE, h: MARK_SIZE };
  });

/** The least a finger can be asked to hit, and the most worth giving it. */
const TOUCH = 44;
const RITE_MOST = 60;
const ITEM_MOST = 48;
/** How far the sling reaches to either side, in orb diameters. */
const SLING_SIDE = 1.05;
const CHARGE_WIDTH = 10;

const clamp = (n: number, least: number, most: number): number => Math.max(least, Math.min(most, n));

/**
 * Rites to the right of the sling, two to a row, with the charge bar between. Items to the left, above the orbs that
 * wait: the wick outermost, where it is hardest to touch by mistake.
 */
export function controlsFor(l: Layout, rites: number, held: ItemKind[]): Controls {
  if (l.mirrored) {
    const flip = <R extends Rect>(r: R): R => ({ ...r, x: 2 * l.sling.x - r.x - r.w });
    const usual = controlsFor({ ...l, strip: flip(l.strip), mirrored: false }, rites, held);
    return { rites: usual.rites.map(flip), items: usual.items.map(flip), charge: usual.charge && flip(usual.charge) };
  }
  const { strip, sling, unit } = l;
  const foot = strip.y + strip.h;
  const near = sling.x + SLING_SIDE * unit + 4;
  const from = near + CHARGE_WIDTH + 9;
  const wide = strip.x + strip.w - from;
  const size = clamp(Math.min((wide - 6) / 2, (strip.h - 6) / 2), TOUCH, RITE_MOST);
  const gap = clamp(Math.min(wide, strip.h) - 2 * size, 2, 8);
  const oneRow = rites <= 2;
  const tall = oneRow ? size + 18 : 2 * size + gap;
  const top = clamp(sling.y + 0.3 * unit - tall / 2, strip.y, Math.max(strip.y, foot - tall));

  const next = l.next[0];
  const items = ITEM_KINDS.filter((k) => held.includes(k));
  const below = next.y - (unit * next.scale) / 2 - 7;
  const side = clamp(below - strip.y, TOUCH, ITEM_MOST);
  const room = sling.x - unit * 0.95 - strip.x;
  const apart = items.length > 1 ? clamp((room - items.length * side) / (items.length - 1), 1, 7) : 0;
  const right = Math.max(strip.x + items.length * side + (items.length - 1) * apart, sling.x - SLING_SIDE * unit);
  return {
    rites: Array.from({ length: rites }, (_, i) => ({
      x: from + (i % 2) * (size + gap),
      y: oneRow ? top + (tall - size) / 2 : top + Math.floor(i / 2) * (size + gap),
      w: size,
      h: size,
    })),
    items: items.map((item, i) => ({ item, x: right - side - i * (side + apart), y: Math.max(strip.y, below - side), w: side, h: side })),
    charge: rites > 0 ? { x: near, y: top, w: CHARGE_WIDTH, h: tall } : null,
  };
}

/** A row of things to choose from, just above the vigil line. */
export function chipsFor(l: Layout, count: number): Rect[] {
  const gap = 5;
  const size = Math.min(50, (l.strip.w - 24 - gap * (count - 1)) / count);
  const left = l.sling.x - (count * size + (count - 1) * gap) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: left + i * (size + gap), y: l.vigilY - size - 22, w: size, h: size }));
}
