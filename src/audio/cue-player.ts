import { RepeatGate, VoiceBudget } from './budget';
import type { Playing, Rig } from './rig';
import { REPEAT_GAP, SFX_VOICES } from './tuning';
import type { Cue } from './types';

/** Puts cues on the rig within the voice budget. The caller supplies the time. */
export class CuePlayer {
  private readonly budget = new VoiceBudget(SFX_VOICES);
  private readonly gate = new RepeatGate(REPEAT_GAP);
  private readonly playing = new Map<number, Playing>();

  constructor(private readonly rig: Rig) {}

  play(cue: Cue, now: number): void {
    const { rig, playing } = this;
    if (!this.gate.pass(cue.key, now, cue.gap)) return;
    for (const [id, p] of playing) if (p.end <= now) playing.delete(id);
    if (cue.duck) rig.duck(now, cue.duck);
    for (const note of cue.notes) {
      const start = now + 0.005 + note.at;
      const seat = this.budget.admit(now, start, start + note.length, cue.priority);
      if (!seat) continue;
      if (seat.steal !== null) {
        playing.get(seat.steal)?.stop(now, 0.015);
        playing.delete(seat.steal);
      }
      playing.set(seat.id, rig.play(note, start, cue.duck ? rig.banner : rig.sfx));
    }
  }
}
