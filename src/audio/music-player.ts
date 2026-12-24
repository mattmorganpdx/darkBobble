import type { Bus, Playing, Rig } from './rig';
import { createScore } from './score';
import { FADE_IN, FADE_OUT } from './tuning';
import type { Bar, Track } from './types';

interface Deck {
  track: Track;
  next: () => Bar;
  nextBar: number;
  bus: Bus;
  playing: Playing[];
}

/** Keeps the current track written a little way ahead of the clock. The caller supplies the time and calls `pump`. */
export class MusicPlayer {
  private deck: Deck | null = null;
  /** Tracks on their way out, to be unplugged once silent. */
  private leaving: Array<{ bus: Bus; at: number }> = [];

  constructor(
    private readonly rig: Rig,
    private readonly newSeed: () => number,
  ) {}

  get track(): Track | null {
    return this.deck?.track ?? null;
  }

  play(track: Track | null, now: number): void {
    if (track === this.track) return;
    if (this.deck) this.fadeOut(this.deck, now);
    this.deck = null;
    if (!track) return;
    const { rig } = this;
    const bus = rig.bus(rig.music.dry, rig.music.wet);
    for (const { gain } of [bus.dry, bus.wet]) {
      gain.setValueAtTime(0, now);
      gain.linearRampToValueAtTime(1, now + FADE_IN);
    }
    this.deck = { track, next: createScore(track, this.newSeed()), nextBar: now + 0.1, bus, playing: [] };
  }

  /** Schedules every bar that begins before `now + ahead`. */
  pump(now: number, ahead: number): void {
    this.leaving = this.leaving.filter(({ bus, at }) => {
      if (at > now) return true;
      bus.dry.disconnect();
      bus.wet.disconnect();
      return false;
    });
    const { deck } = this;
    if (!deck) return;
    deck.playing = deck.playing.filter((p) => p.end > now);
    // After a stall, go on from here: what was missed is not played all at once.
    if (deck.nextBar < now) deck.nextBar = now + 0.05;
    while (deck.nextBar < now + ahead) {
      const bar = deck.next();
      for (const note of bar.notes) deck.playing.push(this.rig.play(note, deck.nextBar + note.at, deck.bus));
      deck.nextBar += bar.seconds;
    }
  }

  private fadeOut({ bus, playing }: Deck, now: number): void {
    for (const { gain } of [bus.dry, bus.wet]) {
      // It may still be fading in.
      const level = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
      gain.linearRampToValueAtTime(0, now + FADE_OUT);
    }
    for (const p of playing) p.stop(now + FADE_OUT, 0.02);
    this.leaving.push({ bus, at: now + FADE_OUT + 0.1 });
  }
}
