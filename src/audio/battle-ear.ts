import type { BattleEvent, RiteEffect, ShotKind } from '../sim/types';
import { battleCue, type CueContext } from './battle-cues';
import { cuesOf } from './tracks';
import type { Cue } from './types';

/** Hears a battle in order. Some events only make sense with what came before them, or with the gear in hand. */
export class BattleEar {
  sling: ShotKind = 'plain';
  riteCosts: readonly number[] = [];
  /** Def ids of the enemies, by index. */
  foes = new Map<number, string>();
  private after: BattleEvent['kind'] | null = null;
  private cast: RiteEffect['kind'] | null = null;

  hear(event: BattleEvent, context: Pick<CueContext, 'shotSpeed' | 'boss' | 'lands'>): Cue | null {
    const { sling, riteCosts, after, cast } = this;
    if (event.kind === 'act' && event.action.summons) {
      for (const { cell } of event.cells) if (cell?.kind === 'enemy') this.foes.set(cell.id, event.action.summons);
    }
    const foe = 'enemy' in event && typeof event.enemy === 'number' ? cuesOf(this.foes.get(event.enemy)) : undefined;
    const cue = battleCue(event, { ...context, sling, riteCosts, after, cast, foe });
    this.after = event.kind;
    if (event.kind === 'rite') this.cast = event.effect;
    // Only the first: the same boon again is some of it being used up.
    else if (event.kind === 'boon' && event.boon === cast) this.cast = null;
    return cue;
  }
}
