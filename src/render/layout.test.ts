import { describe, expect, it } from 'vitest';
import { HUMOURS, ITEM_KINDS, REST_ROW, ROW_PITCH, type ItemKind } from '../sim/types';
import { BOSS_BAR_HEIGHT, chipsFor, controlsFor, layoutFor, marksFor, type Rect } from './layout';

const none = { top: 0, right: 0, bottom: 0, left: 0 };
const notch = { top: 47, right: 0, bottom: 34, left: 0 };
const screens = [
  ['390x844', 390, 844, none],
  ['390x844 with a notch', 390, 844, notch],
  ['360x640', 360, 640, none],
  ['375x667', 375, 667, none],
  ['412x915', 412, 915, none],
  ['1280x800', 1280, 800, none],
] as const;

const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
/** From a point to the nearest edge of a rectangle. */
const away = (r: Rect, x: number, y: number): number => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));

describe.each(screens.flatMap(([name, ...rest]) => [[name, ...rest, false] as const, [`${name}, left-handed`, ...rest, true] as const]))('controlsFor at %s', (_, width, height, insets, mirrored) => {
  const l = layoutFor(width, height, insets, false, mirrored);

  it.each([1, 2, 3, 4])('gives %i rites and every item a place of its own', (rites) => {
    const controls = controlsFor(l, rites, [...ITEM_KINDS]);
    const all: Rect[] = [...controls.rites, ...controls.items, controls.charge!];
    expect(controls.rites).toHaveLength(rites);
    for (const r of [...controls.rites, ...controls.items]) {
      expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(44);
      // The sling's cup and the orb to swap with stay free to touch.
      expect(away(r, l.sling.x, l.sling.y)).toBeGreaterThan(l.unit * 0.78);
      expect(away(r, l.next[0].x, l.next[0].y)).toBeGreaterThan((l.unit * l.next[0].scale) / 2 + 2);
    }
    for (const r of all) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(width);
      expect(r.y).toBeGreaterThan(l.vigilY + 8);
      expect(r.y + r.h).toBeLessThanOrEqual(height - insets.bottom);
    }
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
  });

  it('puts messages on the walls, where a finger can hit them, between the resting clot and the line', () => {
    const at = ([0, 1] as const).flatMap((height) => (['left', 'right'] as const).map((side) => ({ side, height })));
    for (const r of marksFor(l, at)) {
      expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(44);
      expect(r.x >= 0 && r.x + r.w <= width).toBe(true);
      expect(r.y + r.h).toBeLessThan(l.vigilY);
      // The lowest orb of a clot at rest is on row 7, and its foot is one orb under the top of that row.
      expect(r.y + r.h / 2).toBeGreaterThan(l.field.y + (REST_ROW * ROW_PITCH + 1) * l.unit);
    }
    const [left, right] = marksFor(l, at);
    expect(apart(left, right)).toBe(true);
  });

  it('fits a chip a finger can hit for every humour', () => {
    const chips = chipsFor(l, HUMOURS.length);
    expect(chips[0].w).toBeGreaterThanOrEqual(44);
    expect(chips[0].x).toBeGreaterThanOrEqual(0);
    expect(chips[5].x + chips[5].w).toBeLessThanOrEqual(width);
    expect(apart(chips[0], chips[1])).toBe(true);
  });
});

it('shows only what is carried, the wick furthest from the sling', () => {
  const l = layoutFor(390, 844, none);
  expect(controlsFor(l, 0, [])).toEqual({ rites: [], items: [], charge: null });
  const held: ItemKind[] = ['wick', 'pitch'];
  const { items } = controlsFor(l, 0, held);
  expect(items.map((i) => i.item)).toEqual(['pitch', 'wick']);
  expect(items[1].x).toBeLessThan(items[0].x);
});

it('puts for the left hand everything as far to the other side of the sling', () => {
  const [usual, l] = [layoutFor(390, 844, none), layoutFor(390, 844, none, false, true)];
  const over = (x: number): number => 2 * usual.sling.x - x;
  l.next.forEach((n, i) => expect([n.x, n.y]).toEqual([over(usual.next[i].x), usual.next[i].y]));
  const [a, b] = [controlsFor(usual, 4, [...ITEM_KINDS]), controlsFor(l, 4, [...ITEM_KINDS])];
  b.rites.forEach((r, i) => expect(r.x).toBeCloseTo(over(a.rites[i].x + r.w)));
  b.items.forEach((r, i) => expect([r.item, Math.round(r.x)]).toEqual([a.items[i].item, Math.round(over(a.items[i].x + r.w))]));
  expect(b.charge!.x).toBeGreaterThan(b.rites[0].x);
});

it.each([[360, 640], [375, 553], [390, 844], [430, 932], [1280, 800]])('keeps the boss bar off the field and everything on the screen at %i x %i', (width, height) => {
  const l = layoutFor(width, height, none, true);
  expect(l.bossBarY).toBeGreaterThanOrEqual(l.hud.y + l.hud.h);
  expect(l.field.y).toBeGreaterThanOrEqual(l.bossBarY! + BOSS_BAR_HEIGHT);
  expect(l.sling.y + l.unit).toBeLessThan(height);
  expect(l.unit).toBeLessThanOrEqual(layoutFor(width, height, none).unit);
});
