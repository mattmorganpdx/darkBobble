import { describe, expect, it, vi } from 'vitest';
import { emptyHand, middleOf } from '../render/controls';
import { chipsFor, controlsFor, layoutFor } from '../render/layout';
import { battle } from '../sim/battle';
import { begin, foe, rowsOf } from '../sim/test-kit';
import { cellCentre, ITEM_KINDS, type BattleState, type CellRef, type Command, type RiteEffect } from '../sim/types';
import { Gear, LONG_PRESS, SECOND_THOUGHT, type GearView } from './gear';

const RITES: RiteEffect[] = [{ kind: 'ward' }, { kind: 'unbind' }, { kind: 'bolt', power: 2 }, { kind: 'absolve' }];

/** A battle with every item, those four rites and charge for all of them, and a finger. */
function atHand(over: Partial<BattleState> = {}) {
  const rites = RITES.map((effect, i) => ({ id: effect.kind, cost: 10 + i, effect }));
  const state = begin(rowsOf('ettemmgg', 'e0F#.Cm'), { loadout: { rites }, enemies: [{ def: foe(), at: { row: 1, col: 1 } }] });
  Object.assign(state, { charge: 50, items: { pitch: 1, cure: 1, wick: 1 } }, over);
  const layout = layoutFor(390, 844, { top: 0, right: 0, bottom: 0, left: 0 });
  const place = ({ row, col }: CellRef) => ({ x: layout.field.x + cellCentre(row, col).x * layout.unit, y: layout.field.y + cellCentre(row, col).y * layout.unit });
  const view: GearView = { layout, controls: controlsFor(layout, 4, [...ITEM_KINDS]), hand: emptyHand(), targetAt: place };
  const used: Command[] = [];
  const use = vi.fn((command: Command) => {
    used.push(command);
    return battle.act(state, command).length > 0;
  });
  const gear = new Gear(view, { battle: () => state, use });
  gear.update(0);
  const rite = (slot: number) => middleOf(view.controls.rites[slot]);
  const item = (i: number) => middleOf(view.controls.items[i]);
  const tap = ({ x, y }: { x: number; y: number }): boolean => {
    const taken = gear.down(x, y);
    if (taken) gear.up();
    return taken;
  };
  const field = { x: layout.sling.x, y: layout.vigilY - 120 };
  return { state, view, gear, used, rite, item, tap, place, field };
}

describe('Gear', () => {
  it('leaves the field and the sling alone', () => {
    const { tap, field, view, used } = atHand();
    expect(tap(field)).toBe(false);
    expect(tap(view.layout.sling)).toBe(false);
    expect(tap(view.layout.next[0])).toBe(false);
    expect(used).toEqual([]);
  });

  it('uses a rite that needs no target at a tap', () => {
    const { tap, rite, used, state } = atHand();
    expect(tap(rite(0))).toBe(true);
    expect(used).toEqual([{ kind: 'rite', slot: 0 }]);
    expect(state.boons.ward).toBe(1);
  });

  it('says why when a rite would do nothing', () => {
    const { tap, rite, used, view, gear } = atHand({ charge: 4.6 });
    tap(rite(0));
    expect(used).toEqual([]);
    expect(view.hand.tip).toMatchObject({ of: { kind: 'rite', slot: 0 }, why: expect.stringContaining('4 of 10') });
    gear.update(5);
    expect(view.hand.tip).toBeNull();
  });

  it('casts an aimed rite at the cell tapped', () => {
    const { tap, rite, place, used, view } = atHand();
    tap(rite(2));
    expect(view.hand.choice).toMatchObject({ slot: 2, cells: [{ row: 1, col: 1 }], humours: [] });
    expect(used).toEqual([]);
    tap(place({ row: 1, col: 1 }));
    expect(used).toEqual([{ kind: 'rite', slot: 2, target: { row: 1, col: 1 } }]);
    expect(view.hand.choice).toBeNull();
  });

  it('takes a humour from the row, and does not name one that only fog holds', () => {
    const { tap, rite, used, view, state } = atHand();
    state.rows[0][0] = state.rows[0][3] = state.rows[1][0] = state.rows[1][5] = null;
    tap(rite(1));
    // The fogged orb is an ember, and may be tapped, but no one says so.
    expect(view.hand.choice!.humours).toEqual(['tide', 'moss', 'gilt']);
    expect(view.hand.choice!.cells).toContainEqual({ row: 1, col: 2 });
    tap(middleOf(chipsFor(view.layout, 3)[1]));
    expect(used).toEqual([{ kind: 'rite', slot: 1, target: 'moss' }]);
  });

  it('puts an aimed rite away at a tap elsewhere or on its own button, without firing', () => {
    const { tap, rite, field, used, view } = atHand();
    for (const away of [field, rite(3), view.layout.sling]) {
      tap(rite(3));
      expect(view.hand.choice).not.toBeNull();
      expect(tap(away)).toBe(true);
      expect(view.hand.choice).toBeNull();
    }
    expect(used).toEqual([]);
  });

  it('goes from one aimed rite straight to another', () => {
    const { tap, rite, view } = atHand();
    tap(rite(1));
    tap(rite(2));
    expect(view.hand.choice?.slot).toBe(2);
  });

  it('shows what the finger is on, and lets it slide off to think again', () => {
    const { gear, tap, rite, place, field, view, used } = atHand();
    tap(rite(3));
    const stone = place({ row: 1, col: 3 });
    gear.down(stone.x, stone.y);
    expect(view.hand.choice!.focus).toEqual({ row: 1, col: 3 });
    gear.move(field.x, field.y);
    expect(view.hand.choice!.focus).toBeNull();
    gear.up();
    expect(used).toEqual([]);
    expect(view.hand.choice).not.toBeNull();
  });

  it('explains a control held down, and does not use it', () => {
    const { gear, rite, view, used } = atHand();
    const { x, y } = rite(0);
    gear.down(x, y);
    gear.update(LONG_PRESS / 2);
    expect(view.hand.tip).toBeNull();
    gear.update(LONG_PRESS / 2);
    expect(view.hand.tip).toEqual({ of: { kind: 'rite', slot: 0 } });
    gear.up();
    expect(used).toEqual([]);
    gear.update(0.5);
    expect(view.hand.tip).not.toBeNull();
    gear.update(5);
    expect(view.hand.tip).toBeNull();
  });

  it('lets a drag that leaves a button aim, unless it was being read', () => {
    const { gear, rite, field, used, view } = atHand();
    const { x, y } = rite(0);
    gear.down(x, y);
    expect(gear.move(x + 3, y)).toBeUndefined();
    expect(gear.move(field.x, field.y)).toBe('left');
    expect(view.hand.pressed).toBeNull();
    gear.down(x, y);
    gear.update(LONG_PRESS);
    expect(gear.move(field.x, field.y)).toBeUndefined();
    gear.up();
    expect(used).toEqual([]);
  });

  it('asks before it burns the wick, and is not fooled by a double tap', () => {
    const { gear, tap, item, field, view, used, state } = atHand();
    const wick = item(2);
    tap(wick);
    expect(view.hand.leaving).toBe(true);
    tap(wick);
    expect(used).toEqual([]);
    expect(tap(field)).toBe(true);
    expect(view.hand.leaving).toBe(false);
    tap(wick);
    gear.update(SECOND_THOUGHT);
    tap(wick);
    expect(used).toEqual([{ kind: 'item', item: 'wick' }]);
    expect(state.phase).toBe('retreated');
  });

  it('uses the other items at once, says when there is no call for one, and forgets one that has run out', () => {
    const { tap, item, used, view } = atHand();
    tap(item(1));
    expect(view.hand.tip?.why).toBeDefined();
    tap(item(0));
    expect(used.at(-1)).toEqual({ kind: 'item', item: 'pitch' });
    expect(tap(item(0))).toBe(false);
  });
});
