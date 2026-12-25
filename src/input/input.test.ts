import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyHand } from '../render/controls';
import { layoutFor } from '../render/layout';
import { battle } from '../sim/battle';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import { MAX_ANGLE } from '../sim/types';
import { CHAPEL } from '../data/areas/chapel';
import { chamberFor } from '../world/area';
import { aimAt, turnedBy } from './aim';
import { attachInput, type InputTarget } from './input';

describe('turnedBy', () => {
  it('turns by a hair for a slow finger, and by much more for the same way gone quickly', () => {
    const slow = turnedBy(0, 10, 200, 1);
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThan(0.03);
    expect(turnedBy(0, 10, 5, 1)).toBeCloseTo(slow * 4);
    expect(turnedBy(0, -10, 200, 1)).toBeCloseTo(-slow);
    expect(turnedBy(0, 10, 200, 2)).toBeCloseTo(slow * 2);
  });

  it('gets to the walls in half a small screen, and no further', () => {
    let angle = 0;
    for (let x = 0; x < 160; x += 16) angle = turnedBy(angle, 16, 10, 1);
    expect(angle).toBe(MAX_ANGLE);
    expect(turnedBy(0.1, 0, 0, 1)).toBe(0.1);
  });
});

/** The field under a finger, with what came of each touch. */
function field(how: { fineAim: boolean; confirmFire: boolean }) {
  const canvas = Object.assign(new EventTarget(), { setPointerCapture() {} });
  const layout = layoutFor(390, 844, { top: 0, right: 0, bottom: 0, left: 0 });
  const toField = (x: number, y: number) => ({ x: (x - layout.field.x) / layout.unit, y: (y - layout.field.y) / layout.unit });
  const target: InputTarget = { layout, controls: { rites: [], items: [], charge: null }, hand: emptyHand(), targetAt: () => ({ x: 0, y: 0 }), toField, markAt: () => null };
  const state = battle.start(chamberFor(CHAPEL, 'narthex', 1), DEFAULT_LOADOUT, { health: 100, phials: 1, curse: 0 }, 1);
  const fired: number[] = [];
  const at = { rest: true };
  let aim: number | null = null;
  let swaps = 0;
  const input = attachInput(canvas as unknown as HTMLCanvasElement, target, {
    aim: (angle) => (aim = angle),
    fire: (angle) => fired.push(angle),
    swap: () => swaps++,
    phial() {},
    read() {},
    press: () => false,
    battle: () => (at.rest ? state : null),
    use: () => false,
  }, { ...how, turnSpeed: 1 });
  let time = 0;
  const send = (type: string, x: number, y: number, pointerType: string): void => {
    const event = Object.assign(new Event(type), { clientX: x, clientY: y, pointerId: 1, pointerType, button: 0 });
    Object.defineProperty(event, 'timeStamp', { value: (time += 16) });
    canvas.dispatchEvent(event);
  };
  const drag = (points: Array<[number, number]>, pointerType = 'touch'): void => {
    send('pointerdown', ...points[0], pointerType);
    for (const p of points.slice(1)) send('pointermove', ...p, pointerType);
    send('pointerup', ...points.at(-1)!, pointerType);
  };
  return { layout, fired, at, input, drag, tap: (x: number, y: number) => drag([[x, y]]), hover: (x: number, y: number) => send('pointermove', x, y, 'mouse'), angleTo: (x: number, y: number) => aimAt(toField(x, y))!, get aim() { return aim; }, get swaps() { return swaps; } };
}

describe('attachInput', () => {
  beforeEach(() => void vi.stubGlobal('addEventListener', () => {}));

  it('fires where the finger is let go, and nowhere under the sling', () => {
    const f = field({ fineAim: false, confirmFire: false });
    f.drag([[200, 500], [100, 300]]);
    expect(f.fired).toEqual([f.angleTo(100, 300)]);
    f.drag([[200, 500], [100, 840]]);
    expect(f.fired).toHaveLength(1);
    expect(f.aim).toBeNull();
  });

  it('keeps the aim for a tap, wherever that is, and lets a drag change it', () => {
    const f = field({ fineAim: false, confirmFire: true });
    f.drag([[200, 500], [100, 300]]);
    expect([f.fired, f.aim]).toEqual([[], f.angleTo(100, 300)]);
    f.drag([[300, 500], [290, 300]]);
    expect([f.fired, f.aim]).toEqual([[], f.angleTo(290, 300)]);
    // Not while the last shot is still being shown: it waits.
    f.at.rest = false;
    f.tap(20, 200);
    f.at.rest = true;
    expect([f.fired, f.aim]).toEqual([[], f.angleTo(290, 300)]);
    f.tap(20, 200);
    expect([f.fired, f.aim]).toEqual([[f.angleTo(290, 300)], null]);
    f.drag([[200, 500], [100, 840]]);
    f.tap(20, 200);
    expect(f.fired).toHaveLength(1);
  });

  it('forgets a kept aim when another battle begins', () => {
    const f = field({ fineAim: false, confirmFire: true });
    f.drag([[200, 500], [100, 300]]);
    f.input.reset();
    f.tap(20, 200);
    expect(f.fired).toEqual([]);
  });

  it('leaves a kept aim alone as a mouse moves over it, and still swaps', () => {
    const f = field({ fineAim: false, confirmFire: true });
    f.hover(120, 300);
    expect(f.aim).toBe(f.angleTo(120, 300));
    f.drag([[120, 300]], 'mouse');
    f.hover(300, 300);
    expect(f.aim).toBe(f.angleTo(120, 300));
    f.tap(f.layout.sling.x, f.layout.sling.y);
    expect([f.swaps, f.fired.length]).toEqual([1, 0]);
  });

  it('turns finely from where it was, from anywhere, and fires only after a drag', () => {
    const f = field({ fineAim: true, confirmFire: false });
    f.tap(60, 800);
    expect(f.fired).toEqual([]);
    f.drag([[60, 800], [70, 800], [80, 800]]);
    const [first] = f.fired;
    expect(first).toBeGreaterThan(0);
    f.drag([[300, 400], [310, 400]]);
    expect(f.fired[1]).toBeGreaterThan(first);
    f.drag([[300, 400], [310, 300], [310, 20]]);
    expect(f.fired).toHaveLength(2);
    expect(f.aim).toBeNull();
  });
});
