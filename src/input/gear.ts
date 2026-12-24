// Presses on the rites and items: a tap uses one, a long press says what it is, and a rite that is aimed waits for a
// target. It keeps the `Hand` the renderer shows. No DOM, so it is tested in Node.
import { emptyHand, sameControl, type Choice, type Control, type Hand } from '../render/controls';
import { ITEM_REFUSAL, riteRefusal } from '../render/gear-words';
import { chipsFor, type Controls, type Layout, type Rect } from '../render/layout';
import { cellAt } from '../sim/grid';
import { canCast, RITE_RULES, riteTargets } from '../sim/rites';
import type { BattleState, CellRef, Command, Humour, Point } from '../sim/types';
import { HUMOURS } from '../sim/types';

/** The renderer, as much of it as this needs. */
export interface GearView {
  layout: Layout;
  controls: Controls;
  hand: Hand;
  /** Where a target is to be touched, on screen. */
  targetAt(at: CellRef): Point;
}

export interface GearHandlers {
  /** The battle at rest, or `null` while there is nothing to be done in it. */
  battle(): BattleState | null;
  /** Gives back whether anything came of it. */
  use(command: Command): boolean;
}

/** Seconds a press lasts before it is a question. */
export const LONG_PRESS = 0.42;
/** Seconds words stay once the finger has gone. */
const LINGER = 1.6;
/** Seconds before a second touch of the wick counts, so a double tap does not leave. */
export const SECOND_THOUGHT = 0.35;
/** How far from a target still touches it: orb diameters, and pixels at the least. */
const REACH = 0.62;
const REACH_LEAST = 26;
/** How far a finger may stray off a button and still be on it. */
const SLACK = 8;

const inside = (r: Rect, x: number, y: number, slack = 0): boolean => x >= r.x - slack && x <= r.x + r.w + slack && y >= r.y - slack && y <= r.y + r.h + slack;

export class Gear {
  private gesture: 'none' | 'control' | 'target' = 'none';
  private heldFor = 0;
  private tipLeft = 0;
  private askedFor = 0;
  /** The battle the hand is in. A new one starts with an empty hand. */
  private of: BattleState | null = null;

  constructor(
    private readonly view: GearView,
    private readonly on: GearHandlers,
  ) {}

  private get hand(): Hand {
    return this.view.hand;
  }
  /** Waiting for a target, or for a second touch of the wick. Nothing else is to be aimed or pressed. */
  get asking(): boolean {
    return this.hand.choice !== null || this.hand.leaving;
  }

  /** Puts everything away. */
  drop(): void {
    this.view.hand = emptyHand();
    this.gesture = 'none';
  }

  /** A finger goes down. True if it was for this, and not the field or the sling. */
  down(x: number, y: number): boolean {
    const { hand } = this;
    hand.tip = null;
    const control = this.controlAt(x, y);
    if (hand.choice) {
      hand.choice.focus = this.targetUnder(x, y);
      if (hand.choice.focus !== null) {
        this.gesture = 'target';
        return true;
      }
      // Anywhere else puts it away, its own button too. Another button is pressed as ever.
      const own = sameControl(control, { kind: 'rite', slot: hand.choice.slot });
      hand.choice = null;
      if (own || !control) return true;
    } else if (hand.leaving && !(control?.kind === 'item' && control.item === 'wick')) {
      hand.leaving = false;
      if (!control) return true;
    }
    if (!control) return false;
    hand.pressed = control;
    this.heldFor = 0;
    this.gesture = 'control';
    return true;
  }

  /** The finger moves. `'left'` if it was dragged off a button, and may aim from here. */
  move(x: number, y: number): 'left' | undefined {
    const { hand } = this;
    if (this.gesture === 'target' && hand.choice) hand.choice.focus = this.targetUnder(x, y);
    if (this.gesture !== 'control' || !hand.pressed) return;
    const rect = this.rectOf(hand.pressed);
    if (rect && inside(rect, x, y, SLACK)) return;
    hand.pressed = null;
    this.gesture = 'none';
    // It has been read, or it is about to be answered: either way this finger is done.
    return hand.tip || hand.leaving ? undefined : 'left';
  }

  /** A mouse with nothing pressed. True if it is over a choice, and not aiming. */
  hover(x: number, y: number): boolean {
    const { choice } = this.hand;
    if (choice) choice.focus = this.targetUnder(x, y);
    return this.asking;
  }

  up(): void {
    const { hand, gesture } = this;
    this.gesture = 'none';
    if (gesture === 'target' && hand.choice) {
      const { slot, focus } = hand.choice;
      // Slid off it: think again.
      if (focus === null) return;
      hand.choice = null;
      this.on.use({ kind: 'rite', slot, target: focus });
      return;
    }
    const { pressed } = hand;
    hand.pressed = null;
    if (gesture !== 'control' || !pressed || hand.tip) return;
    this.activate(pressed);
  }

  /** Does what a tap on a control does. */
  activate(control: Control): void {
    const state = this.on.battle();
    if (!state || !this.rectOf(control)) return;
    const { hand } = this;
    if (control.kind === 'item') {
      if (state.items[control.item] <= 0) return;
      if (control.item !== 'wick') {
        if (!this.on.use(control)) this.say(control, ITEM_REFUSAL[control.item]);
      } else if (!hand.leaving) {
        hand.leaving = true;
        this.askedFor = 0;
      } else if (this.askedFor >= SECOND_THOUGHT) {
        hand.leaving = false;
        this.on.use(control);
      }
      return;
    }
    const { slot } = control;
    if (hand.choice?.slot === slot) {
      hand.choice = null;
      return;
    }
    if (!canCast(state, slot)) this.say(control, riteRefusal(state, slot));
    else if (RITE_RULES[state.loadout.rites[slot].effect.kind].target === 'none') this.on.use({ kind: 'rite', slot });
    else hand.choice = choiceOf(state, slot);
  }

  /** Call every frame. */
  update(dt: number): void {
    const state = this.on.battle();
    if (state && state !== this.of) {
      if (this.of) this.drop();
      this.of = state;
    }
    const { hand } = this;
    if (hand.leaving) this.askedFor += dt;
    if (hand.pressed) {
      const before = this.heldFor;
      this.heldFor += dt;
      if (before < LONG_PRESS && this.heldFor >= LONG_PRESS && !hand.leaving) this.say(hand.pressed);
    } else if (hand.tip && (this.tipLeft -= dt) <= 0) hand.tip = null;
  }

  private say(of: Control, why?: string): void {
    this.hand.tip = { of, ...(why !== undefined && { why }) };
    this.tipLeft = LINGER;
  }

  private rectOf(control: Control): Rect | undefined {
    const { rites, items } = this.view.controls;
    return control.kind === 'rite' ? rites[control.slot] : items.find((i) => i.item === control.item);
  }

  private controlAt(x: number, y: number): Control | null {
    const { rites, items } = this.view.controls;
    const slot = rites.findIndex((r) => inside(r, x, y));
    if (slot >= 0) return { kind: 'rite', slot };
    const it = items.find((r) => inside(r, x, y));
    // One that is used up leaves its place empty.
    return it && (this.on.battle()?.items[it.item] ?? 1) > 0 ? { kind: 'item', item: it.item } : null;
  }

  private targetUnder(x: number, y: number): CellRef | Humour | null {
    const { layout, hand } = this.view;
    const { cells, humours } = hand.choice!;
    const chip = chipsFor(layout, humours.length).findIndex((r) => inside(r, x, y));
    if (chip >= 0) return humours[chip];
    let best: CellRef | null = null;
    let nearest = Math.max(REACH_LEAST, layout.unit * REACH);
    for (const at of cells) {
      const p = this.view.targetAt(at);
      const off = Math.hypot(p.x - x, p.y - y);
      if (off < nearest) [best, nearest] = [at, off];
    }
    return best;
  }
}

function choiceOf(state: BattleState, slot: number): Choice {
  const cells = riteTargets(state, slot);
  const byHumour = RITE_RULES[state.loadout.rites[slot].effect.kind].target === 'humour';
  const present = new Set(
    cells.flatMap((at) => {
      const cell = cellAt(state.rows, at);
      // Naming what only fog holds would give it away.
      return cell?.kind === 'orb' && cell.mod !== 'fog' ? [cell.humour] : [];
    }),
  );
  return { slot, cells, humours: byHumour ? HUMOURS.filter((h) => present.has(h)) : [], focus: null };
}
