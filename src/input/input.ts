// Touch, mouse and keyboard, turned into aims and commands. What the rites and items make of a press is in ./gear.
import type { Layout, Rect } from '../render/layout';
import { ITEM_KINDS, MAX_ANGLE, type Point } from '../sim/types';
import type { Mark } from '../world/messages';
import { aimAt, SLING_REACH } from './aim';
import { Gear, type GearHandlers, type GearView } from './gear';

export interface InputTarget extends GearView {
  layout: Layout;
  toField(x: number, y: number): Point;
  markAt(x: number, y: number): Mark | null;
}

export interface InputHandlers extends GearHandlers {
  /** The aim moved. `null` when a drag is cancelled or lifted. */
  aim(angle: number | null): void;
  fire(angle: number): void;
  swap(): void;
  phial(): void;
  /** A tap on a message on the wall. */
  read(mark: Mark): void;
  /** Any press, before anything else is made of it. Return true to swallow it (an end banner being dismissed). */
  press(): boolean;
}

/** Radians per second with an arrow key held, and with shift. */
const TURN = 1.5;
const TURN_FINE = 0.3;
/** Smallest touch target radius, in CSS pixels. */
const TOUCH = 26;
/** How far a finger may stray, in CSS pixels, and still have tapped the wall. Any further and it is aiming. */
const STRAY = 9;

const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const near = (p: Point, x: number, y: number, radius: number): boolean => Math.hypot(p.x - x, p.y - y) <= Math.max(TOUCH, radius);

export interface Input {
  /** Call every frame so held arrow keys turn the sling. */
  update(dt: number): void;
}

export function attachInput(canvas: HTMLCanvasElement, target: InputTarget, on: InputHandlers): Input {
  /** The pointer in use. Others are ignored, so a resting palm does not steal the aim. */
  let pointer: number | null = null;
  let gesture: 'aim' | 'swap' | 'phial' | 'gear' | 'mark' | 'none' = 'none';
  let mark: { of: Mark; x: number; y: number } | null = null;
  const gear = new Gear(target, on);
  let angle = 0;
  const held = new Set<string>();
  let fine = false;

  const spotAt = (x: number, y: number): typeof gesture => {
    const l = target.layout;
    if (inside(l.phials, x, y)) return 'phial';
    if (near(l.sling, x, y, l.unit * SLING_REACH) || near(l.next[0], x, y, (l.unit * l.next[0].scale) / 2 + 8)) return 'swap';
    return y > l.hud.y + l.hud.h ? 'aim' : 'none';
  };
  const aimTo = (x: number, y: number): number | null => {
    const next = aimAt(target.toField(x, y));
    if (next !== null) angle = next;
    on.aim(next);
    return next;
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (pointer !== null || e.button !== 0) return;
    e.preventDefault();
    if (on.press()) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    gesture = gear.down(e.clientX, e.clientY) ? 'gear' : spotAt(e.clientX, e.clientY);
    const under = gesture === 'aim' ? target.markAt(e.clientX, e.clientY) : null;
    if (under) {
      gesture = 'mark';
      mark = { of: under, x: e.clientX, y: e.clientY };
    }
    if (gesture === 'aim') aimTo(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    const hovering = pointer === null && e.pointerType === 'mouse';
    if (!hovering && e.pointerId !== pointer) return;
    if (hovering && gear.hover(e.clientX, e.clientY)) return on.aim(null);
    // As from the sling, a drag that starts on a button and leaves it aims.
    if (gesture === 'gear' && gear.move(e.clientX, e.clientY) === 'left') gesture = 'aim';
    if (gesture === 'mark' && mark && Math.hypot(e.clientX - mark.x, e.clientY - mark.y) > STRAY) gesture = 'aim';
    // A press on the sling that drags off it becomes an aim.
    if (gesture === 'swap' && !hovering && spotAt(e.clientX, e.clientY) !== 'swap') gesture = 'aim';
    if (hovering || gesture === 'aim') aimTo(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    const spot = spotAt(e.clientX, e.clientY);
    if (gesture === 'gear') {
      gear.up();
      if (gear.asking) on.aim(null);
    } else if (gesture === 'mark' && mark) on.read(mark.of);
    else if (gesture === 'swap') on.swap();
    else if (gesture === 'phial' && spot === 'phial') on.phial();
    else if (gesture === 'aim') {
      const final = aimTo(e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') on.aim(null);
      if (final !== null) on.fire(final);
    }
    gesture = 'none';
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    gesture = 'none';
    gear.drop();
    on.aim(null);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    fine = e.shiftKey;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    // 1 to 4 for the rites, 5 to 7 for the items.
    const digit = /^[1-7]$/.test(key) ? Number(key) : 0;
    if (!digit && !['arrowleft', 'arrowright', ' ', 'enter', 's', 'p'].includes(key)) return;
    e.preventDefault();
    if (key.startsWith('arrow')) {
      held.add(e.key);
      return;
    }
    if (e.repeat || on.press()) return;
    if (digit) {
      gear.activate(digit <= 4 ? { kind: 'rite', slot: digit - 1 } : { kind: 'item', item: ITEM_KINDS[digit - 5] });
      if (gear.asking) on.aim(null);
      return;
    }
    gear.drop();
    if (key === ' ') on.fire(angle);
    else if (key === 's') on.swap();
    else if (key === 'p') on.phial();
  });
  addEventListener('keyup', (e) => {
    held.delete(e.key);
    fine = e.shiftKey;
  });
  addEventListener('blur', () => held.clear());

  return {
    update(dt) {
      gear.update(dt);
      const turn = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
      if (turn === 0) return;
      angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle + turn * (fine ? TURN_FINE : TURN) * dt));
      on.aim(angle);
    },
  };
}
