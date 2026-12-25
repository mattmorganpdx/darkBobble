// Touch, mouse and keyboard, turned into aims and commands. What the rites and items make of a press is in ./gear.
import type { Options } from '../core/options';
import type { Layout, Rect } from '../render/layout';
import { ITEM_KINDS, MAX_ANGLE, type Point } from '../sim/types';
import type { Mark } from '../world/messages';
import { aimAt, SLING_REACH, turnedBy } from './aim';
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
  /** Forgets an aim that was being kept. */
  reset(): void;
}

/** `how` is read at each touch, so it may be changed at any time. */
export function attachInput(canvas: HTMLCanvasElement, target: InputTarget, on: InputHandlers, how: Readonly<Pick<Options, 'fineAim' | 'turnSpeed' | 'confirmFire'>>): Input {
  /** The pointer in use. Others are ignored, so a resting palm does not steal the aim. */
  let pointer: number | null = null;
  let gesture: 'aim' | 'swap' | 'phial' | 'gear' | 'mark' | 'confirm' | 'none' = 'none';
  /** Where the pointer went down, where and when it was last, and whether it has gone far enough to be a drag. */
  let start = { x: 0, y: 0 };
  let last = { x: 0, at: 0 };
  let strayed = false;
  /** An aim is being kept for a tap to fire. */
  let kept = false;
  let mark: Mark | null = null;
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
  const aimTo = ({ clientX: x, clientY: y, timeStamp }: PointerEvent): number | null => {
    let next: number | null;
    if (how.fineAim) {
      angle = turnedBy(angle, x - last.x, timeStamp - last.at, how.turnSpeed);
      // Anywhere will do but the top of the screen, which thinks again.
      next = y > target.layout.hud.y + target.layout.hud.h ? angle : null;
    } else {
      next = aimAt(target.toField(x, y));
      if (next !== null) angle = next;
    }
    last = { x, at: timeStamp };
    on.aim(next);
    return next;
  };
  const letGo = (): void => {
    kept = false;
    on.aim(null);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (pointer !== null || e.button !== 0) return;
    e.preventDefault();
    if (on.press()) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    gesture = gear.down(e.clientX, e.clientY) ? 'gear' : spotAt(e.clientX, e.clientY);
    start = { x: e.clientX, y: e.clientY };
    last = { x: e.clientX, at: e.timeStamp };
    strayed = false;
    mark = gesture === 'aim' ? target.markAt(e.clientX, e.clientY) : null;
    if (mark) gesture = 'mark';
    else if (gesture === 'aim' && kept && how.confirmFire) gesture = 'confirm';
    if (gesture === 'aim') aimTo(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    const hovering = pointer === null && e.pointerType === 'mouse';
    if (!hovering && e.pointerId !== pointer) return;
    if (hovering && gear.hover(e.clientX, e.clientY)) return letGo();
    // A mouse is held down for a fine aim, as a finger is, and leaves alone one that is kept.
    if (hovering && (how.fineAim || (kept && how.confirmFire))) return;
    strayed ||= Math.hypot(e.clientX - start.x, e.clientY - start.y) > STRAY;
    // As from the sling, a drag that starts on a button and leaves it aims.
    if (gesture === 'gear' && gear.move(e.clientX, e.clientY) === 'left') gesture = 'aim';
    if ((gesture === 'mark' || gesture === 'confirm') && strayed) gesture = 'aim';
    // A press on the sling that drags off it becomes an aim.
    if (gesture === 'swap' && !hovering && spotAt(e.clientX, e.clientY) !== 'swap') gesture = 'aim';
    if (hovering || gesture === 'aim') aimTo(e);
    else last = { x: e.clientX, at: e.timeStamp };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    const spot = spotAt(e.clientX, e.clientY);
    if (gesture === 'gear') {
      gear.up();
      if (gear.asking) letGo();
    } else if (gesture === 'mark' && mark) on.read(mark);
    else if (gesture === 'swap') on.swap();
    else if (gesture === 'phial' && spot === 'phial') on.phial();
    else if (gesture === 'aim') {
      const final = aimTo(e);
      kept = how.confirmFire && final !== null;
      if (kept) return void (gesture = 'none');
      if (e.pointerType !== 'mouse' || how.fineAim) on.aim(null);
      // A finger put down and taken up again has not aimed finely at anything.
      if (final !== null && (strayed || !how.fineAim)) on.fire(final);
    } else if (gesture === 'confirm' && on.battle()) {
      // Too soon, and it goes on being kept.
      letGo();
      on.fire(angle);
    }
    gesture = 'none';
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    gesture = 'none';
    gear.drop();
    letGo();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    fine = e.shiftKey;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    // 1 to 4 for the rites, 5 to 7 for the items. What is told of the keys is in src/ui/keys.ts.
    const digit = /^[1-7]$/.test(key) ? Number(key) : 0;
    if (!digit && !['arrowleft', 'arrowright', 'arrowup', ' ', 'enter', 's', 'q', 'p'].includes(key)) return;
    e.preventDefault();
    if (key === 'arrowleft' || key === 'arrowright') {
      held.add(e.key);
      return;
    }
    if (e.repeat || on.press()) return;
    if (digit) {
      gear.activate(digit <= 4 ? { kind: 'rite', slot: digit - 1 } : { kind: 'item', item: ITEM_KINDS[digit - 5] });
      if (gear.asking) letGo();
      return;
    }
    gear.drop();
    if (key === ' ' || key === 'arrowup') {
      kept = false;
      on.fire(angle);
    } else if (key === 's') on.swap();
    else if (key === 'q' || key === 'p') on.phial();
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
      angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle + turn * (fine ? TURN_FINE : TURN) * how.turnSpeed * dt));
      on.aim(angle);
    },
    reset() {
      kept = false;
    },
  };
}
