/** The playback clock: things to do at set times, and a hold for freeze-frames. Seconds. */
export class Timeline {
  clock = 0;
  private until = 0;
  private held = 0;
  private steps: Array<{ at: number; run: () => void }> = [];

  get busy(): boolean {
    return this.clock < this.until;
  }

  /** When whatever is queued now will be over. */
  get end(): number {
    return Math.max(this.clock, this.until);
  }

  at(time: number, run: () => void): void {
    this.steps.push({ at: time, run });
  }

  busyUntil(time: number): void {
    this.until = time;
  }

  /** Stops the clock for a moment. What is queued waits with it. */
  hold(seconds: number): void {
    this.held = Math.max(this.held, seconds);
  }

  /** Moves on by up to `dt` and runs whatever is due, earliest first. Returns how far the clock moved. */
  advance(dt: number): number {
    const stalled = Math.min(this.held, dt);
    this.held -= stalled;
    const moved = dt - stalled;
    this.clock += moved;
    const due = this.steps.filter((s) => s.at <= this.clock);
    if (due.length > 0) {
      this.steps = this.steps.filter((s) => s.at > this.clock);
      for (const step of due.sort((a, b) => a.at - b.at)) step.run();
    }
    return moved;
  }

  /** Forgets everything queued. The clock keeps its time. */
  clear(): void {
    this.steps = [];
    this.held = 0;
    this.until = this.clock;
  }
}
