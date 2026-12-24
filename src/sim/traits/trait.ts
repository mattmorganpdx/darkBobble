import type { Hit } from '../combat';
import type { Freed, Turn } from '../turn';
import type { Enemy, EnemyAction, RiteEffect } from '../types';

/**
 * A rule that belongs to one enemy, named in `EnemyDef.traits`. Each hook is called with the turn under way and the enemy,
 * which is alive. What a trait does must be told in events (`./kit.ts`), or the screen will not know of it, and what it
 * remembers must be plain numbers in `Enemy.memory`.
 */
export interface Trait {
  /** It has been parried, and has already chosen what it does next. */
  stagger?(turn: Turn, enemy: Enemy): void;
  /** It has just entered `enemy.phase`. */
  phase?(turn: Turn, enemy: Enemy): void;
  /** It has just done this. For an action all its own, give the pattern one with an `amount` of 0 and do the rest here. */
  act?(turn: Turn, enemy: Enemy, action: EnemyAction): void;
  /** It is about to be hurt. Gives back the hits as they will count: before a parry is judged, and none for no harm. The drop does not ask. */
  hurt?(turn: Turn, enemy: Enemy, hits: Hit[]): Hit[];
  /** It has just been hurt, and its health is what is left. At 0 it is about to be slain. The drop does not tell. */
  harmed?(turn: Turn, enemy: Enemy): void;
  /** The Gloam have acted and the Press has moved: the player is about to aim. Not called before the first turn. */
  turnStart?(turn: Turn, enemy: Enemy): void;
  /** These went free beside it, and any harm they did is done. */
  popped?(turn: Turn, enemy: Enemy, freed: Freed[]): void;
  /** A rite has been cast, and has done what it does. If it takes the turn, the Gloam have yet to answer it. */
  cast?(turn: Turn, enemy: Enemy, effect: RiteEffect): void;
}
