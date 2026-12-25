// How finely the field is drawn. Left to itself it goes by how long frames take: a phone that cannot keep up is given fewer
// pixels to fill, which is what it is short of, and gets them back once it can.

/** `auto` goes by the frames. The others stay where they are put. */
export type Quality = 'auto' | 'high' | 'medium' | 'low';

export interface Level {
  /** Device pixels to a CSS pixel, at most. */
  density: number;
  /** Of the splinters and drifting embers. */
  particles: number;
}
/** Best first. */
export const LEVELS: readonly Level[] = [
  { density: 3, particles: 1 },
  { density: 2, particles: 1 },
  { density: 1.5, particles: 0.5 },
];
const LEVEL_OF: Record<Exclude<Quality, 'auto'>, number> = { high: 0, medium: 1, low: 2 };

/** Milliseconds of frames looked at together. */
const WINDOW = 2000;
/** The middle frame of a window that is too slow: under 45 a second. */
const SLOW = 22;
/** Slow windows in a row before a step down. */
const PATIENCE = 2;
/** Windows without a slow one before a step up is tried. Twice as many after each that failed, up to the most. */
const TRUST = 10;
const TRUST_MOST = 160;
/** A step down has to take at least this much off the middle frame. */
const WORTH = 0.85;
/** A gap this long is no frame: the page was asleep, or paused. */
const ASLEEP = 400;

/** Decides on a level from the time between frames. It knows nothing of clocks or screens. */
export class Governor {
  level = 0;
  private gaps: number[] = [];
  private total = 0;
  private slow = 0;
  private calm = 0;
  private trust = TRUST;
  /** What the middle frame was, and at which level, before the first of the steps down now being tried. */
  private before: { frame: number; level: number } | null = null;
  /** The level was last raised, and has yet to prove itself. */
  private raised = false;

  constructor(private readonly lowest = LEVELS.length - 1) {}

  /** Takes the milliseconds since the frame before. */
  feed(gap: number): void {
    if (gap <= 0 || gap > ASLEEP) return;
    this.gaps.push(gap);
    this.total += gap;
    if (this.total < WINDOW) return;
    const middle = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1];
    this.restart();
    this.judge(middle);
  }

  /** Forgets the frames so far. For when a change of level has just held one up. */
  restart(): void {
    this.gaps = [];
    this.total = 0;
  }

  private judge(middle: number): void {
    if (middle <= SLOW) {
      this.slow = 0;
      this.before = null;
      this.calm++;
      if (this.calm < this.trust || this.level === 0) return;
      this.calm = 0;
      this.level--;
      this.raised = true;
      return;
    }
    this.calm = 0;
    if (this.raised) {
      this.raised = false;
      this.trust = Math.min(TRUST_MOST, this.trust * 2);
      this.level++;
      return;
    }
    if (++this.slow < PATIENCE) return;
    this.slow = 0;
    if (this.level < this.lowest) {
      this.before ??= { frame: middle, level: this.level };
      this.level++;
      return;
    }
    // As low as it goes. If that has bought nothing, something else holds the frames back (a phone saving its battery shows
    // thirty a second whatever it is given), and it may as well look its best. It is tried again after a long while.
    if (this.before && middle > this.before.frame * WORTH) {
      this.level = this.before.level;
      this.slow = -TRUST_MOST;
    }
    this.before = null;
  }
}

let choice: Quality = 'auto';
let governor = new Governor();

/** For the options screen. Takes effect at the next frame with nothing in the air. */
export function setQuality(next: Quality): void {
  if (next === choice) return;
  choice = next;
  governor = new Governor();
}

/** The level to draw at now, as an index into `LEVELS`. */
export const qualityLevel = (): number => (choice === 'auto' ? governor.level : LEVEL_OF[choice]);

/** Tells it of a frame, by the milliseconds since the last. */
export function frameTook(gap: number): void {
  if (choice === 'auto') governor.feed(gap);
}

/** The frame about to be drawn is held up by the change itself. */
export const levelChanged = (): void => governor.restart();
