interface Live {
  id: number;
  start: number;
  end: number;
  priority: number;
}

/** Caps how many notes there are at once, so that a huge clear neither clips nor stalls a phone. Times are the caller's. */
export class VoiceBudget {
  private live: Live[] = [];
  private lastId = 0;

  constructor(private readonly cap: number) {}

  get size(): number {
    return this.live.length;
  }

  /**
   * Room for a note, or null if everything playing matters more. `steal` is the id of the note to cut short for it:
   * the least important, and of those the nearest to its end. A note gives way to its equals only once it has been heard.
   */
  admit(now: number, start: number, end: number, priority: number): { id: number; steal: number | null } | null {
    this.live = this.live.filter((v) => v.end > now);
    let steal: number | null = null;
    if (this.live.length >= this.cap) {
      const victim = this.live
        .filter((v) => v.priority < priority || (v.priority === priority && v.start < now))
        .sort((a, b) => a.priority - b.priority || a.end - b.end)[0];
      if (!victim) return null;
      steal = victim.id;
      this.live.splice(this.live.indexOf(victim), 1);
    }
    const id = ++this.lastId;
    this.live.push({ id, start, end, priority });
    return { id, steal };
  }
}

/** Tells whether a sound has only just been made: two of the same on top of each other are louder, not richer. */
export class RepeatGate {
  private last = new Map<string, number>();

  constructor(private readonly gap: number) {}

  pass(key: string, now: number, gap = this.gap): boolean {
    const before = this.last.get(key);
    if (before !== undefined && now - before < gap) return false;
    this.last.set(key, now);
    return true;
  }
}
