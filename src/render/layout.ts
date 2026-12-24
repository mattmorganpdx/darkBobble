// Where everything sits, in CSS pixels, for a given screen.
import { COLS, ROW_PITCH, SLING, VIGIL_ROW, type Point } from '../sim/types';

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
  /** The button for drinking a phial, all of it touchable. */
  phials: Rect;
}

export const HUD_HEIGHT = 84;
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

export function layoutFor(width: number, height: number, insets: Insets): Layout {
  const top = insets.top + HUD_HEIGHT;
  const tall = height - top - insets.bottom;
  const wide = width - insets.left - insets.right - 2 * WALL;
  const unit = Math.min(MAX_UNIT, wide / COLS, tall / (SLING.y + BELOW_SLING));
  const spare = Math.max(0, tall - (SLING.y + BELOW_SLING) * unit);
  const field = { x: insets.left + WALL + (wide - COLS * unit) / 2, y: top + spare * SPARE_ABOVE };
  const sling = { x: field.x + SLING.x * unit, y: field.y + SLING.y * unit };
  const hudWidth = Math.min(wide - 14, Math.max(COLS * unit, 300));
  const hud = { x: insets.left + WALL + (wide - hudWidth) / 2, y: insets.top, w: hudWidth - MENU_WIDTH, h: HUD_HEIGHT };
  return {
    width,
    height,
    unit,
    field,
    sling,
    next: NEXT_SLOTS.map((s) => ({ x: sling.x + s.dx * unit, y: sling.y + s.dy * unit, scale: s.scale })),
    vigilY: field.y + VIGIL_ROW * ROW_PITCH * unit + 0.07 * unit,
    hud,
    phials: { x: hud.x, y: hud.y + 40, w: 66, h: 44 },
  };
}
