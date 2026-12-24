import type { BattleEvent, RiteEffect, ShotKind } from '../sim/types';
import { battleCue, type CueContext } from './battle-cues';
import type { Cue } from './types';

/** Hears a battle in order. Some events only make sense with what came before them, or with the gear in hand. */
export class BattleEar {
  sling: ShotKind = 'plain';
  riteCosts: readonly number[] = [];
  private after: BattleEvent['kind'] | null = null;
  private cast: RiteEffect['kind'] | null = null;

  hear(event: BattleEvent, context: Pick<CueContext, 'shotSpeed' | 'boss' | 'lands'>): Cue | null {
    const { sling, riteCosts, after, cast } = this;
    const cue = battleCue(event, { ...context, sling, riteCosts, after, cast });
    this.after = event.kind;
    if (event.kind === 'rite') this.cast = event.effect;
    // Only the first: the same boon again is some of it being used up.
    else if (event.kind === 'boon' && event.boon === cast) this.cast = null;
    return cue;
  }
}
