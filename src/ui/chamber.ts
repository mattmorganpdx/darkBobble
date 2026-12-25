// Plays one battle: input to the sim, the sim's events to the renderer, and the sound as each is shown.
import type { AudioApi } from '../audio';
import type { Options } from '../core/options';
import { attachInput, type Input } from '../input/input';
import { marksFor } from '../render/layout';
import { look } from '../render/look';
import { Renderer, type Place } from '../render/renderer';
import { battle as sim } from '../sim/battle';
import { COLS, type BattleEvent, type BattlePhase, type BattleState, type Command } from '../sim/types';
import type { Mark } from '../world/messages';
import { PAUSE } from './art';
import { keepAwake } from './awake';
import { art, button, el } from './dom';
import type { Hint } from './hints';
import { keysList } from './keys';
import type { Screen } from './shell';

/** A shot released this close to the end of playback, in seconds, is fired when playback ends rather than lost. */
const RELEASE_GRACE = 0.3;
/** Longest step the renderer is given, so a tab that was asleep does not jump. */
const MAX_FRAME = 1 / 20;
/** Seconds a still aim goes on sounding. A mouse left lying over the field would hum for good. */
const AIM_HUM = 0.6;
/** Seconds a hint is up at least, so a quick shot does not take it away unread, and at most. The next shot after `least` ends it. */
const HINT = { least: 2.2, most: 9, between: 0.5 };
/** Orb diameters between the vigil line and a hint: clear of the chamber's name, which shares the space at first. */
const HINT_ABOVE_LINE = 1.75;
/** The least room beside the field, in pixels, that the keys are shown in. */
const KEYS_ROOM = 250;
/** Seconds a message from the wall is up, unless a shot takes it away. */
const READING = 6;

export interface ChamberHooks {
  /** A command changed the battle, by these events. The screen has yet to show it. */
  acted(battle: BattleState, events: BattleEvent[]): void;
  /** The end is now on screen. */
  ended(phase: Exclude<BattlePhase, 'playing'>): void;
  pause(): void;
  /** What to tell the player now, once. */
  hint(battle: BattleState): Hint | null;
  /** A message on the wall has been read. */
  read(mark: Mark): void;
  /** Whether to show the keys now that there is room for them. Asked once for each chamber. */
  showsKeys(): boolean;
}

export class Chamber implements Screen {
  readonly name = 'chamber';
  readonly el: HTMLElement;
  private readonly renderer: Renderer;
  private readonly input: Input;
  private readonly pauseButton: HTMLElement;
  private readonly caption = el('p', { class: 'hint', role: 'status' });
  /** The hint on show: how long it has been up, and whether the player has moved on. `null` between hints. */
  private hint: { age: number; done: boolean } | null = null;
  private quiet = 0;
  private readonly scratched = el('p', { class: 'scratched', role: 'status' });
  private reading = 0;
  private readonly keys = keysList();
  private state: BattleState | null = null;
  private aim: number | null = null;
  private hum = 0;
  private pending: { angle: number; wait: number } | null = null;
  private paused = false;
  private last = 0;
  private frames = 0;
  private sized = '';

  constructor(
    canvas: HTMLCanvasElement,
    private readonly root: HTMLElement,
    private readonly audio: AudioApi,
    private readonly on: ChamberHooks,
    private readonly options: Readonly<Options>,
  ) {
    this.renderer = new Renderer(canvas);
    this.renderer.banner = false;
    this.renderer.onEvent = (event) => this.shown(event);
    this.pauseButton = button(art(PAUSE), () => on.pause(), { id: 'pause' });
    this.pauseButton.setAttribute('aria-label', 'Pause');
    this.el = el('div', { class: 'screen chamber' }, this.caption, this.scratched, this.keys, this.pauseButton);
    this.input = attachInput(canvas, this.renderer, {
      aim: (angle) => {
        if (angle !== this.aim) this.hum = AIM_HUM;
        this.aim = angle;
        if (this.live) this.audio.aim(this.renderer.busy ? null : angle);
      },
      fire: (angle) => {
        if (!this.act({ kind: 'fire', angle })) this.pending = { angle, wait: RELEASE_GRACE };
      },
      swap: () => void this.act({ kind: 'swap' }),
      phial: () => void this.act({ kind: 'phial' }),
      read: (mark) => this.show(mark),
      press: () => !this.live,
      battle: () => (this.live && !this.renderer.busy ? this.state : null),
      use: (command) => this.act(command),
    }, options);
    addEventListener('resize', () => this.resize());
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.live) on.pause();
    });
  }

  /** Whether the player may act: a battle is open, still going, and not paused. */
  private get live(): boolean {
    return this.state?.phase === 'playing' && !this.paused;
  }

  open(state: BattleState, title: string, place: Place = {}): void {
    this.state = state;
    this.audio.setSling(state.loadout.sling.shot);
    this.audio.setRites(state.loadout.rites.map((rite) => rite.cost));
    this.audio.setFoes(state.enemies.map((enemy) => enemy.def));
    this.paused = false;
    this.pending = null;
    this.aim = null;
    this.input.reset();
    this.dropHint();
    this.dropMessage();
    this.resize();
    this.renderer.load(state, title, place);
    // A boss's chamber is laid out differently.
    this.arrange();
    this.keys.hidden = this.renderer.layout.field.x < KEYS_ROOM || !this.on.showsKeys();
    this.el.classList.remove('over');
    this.run();
    keepAwake(this.options.keepAwake);
  }

  /** Stops drawing. The last frame stays on the canvas. */
  close(): void {
    this.state = null;
    this.stop();
    keepAwake(false);
    this.audio.aim(null);
    this.audio.danger(0);
    delete this.root.dataset.busy;
    delete this.root.dataset.phase;
  }

  pause(paused: boolean): void {
    if (!this.state) return;
    this.paused = paused;
    this.pending = null;
    this.audio.aim(null);
    keepAwake(!paused && this.options.keepAwake);
    if (paused) this.stop();
    else {
      // Leave the pause button, or the space bar would press it again.
      (document.activeElement as HTMLElement | null)?.blur();
      this.run();
    }
  }

  /** Shows an end the sim did not reach by itself: the chamber was abandoned. */
  forsake(): void {
    if (!this.state) return;
    this.el.classList.add('over');
    this.renderer.play([{ kind: 'end', phase: 'lost', cause: 'health' }]);
    this.pause(false);
    this.state = { ...this.state, phase: 'lost' };
  }

  act(command: Command): boolean {
    if (!this.live || this.renderer.busy) return false;
    const events = sim.act(this.state!, command);
    if (events.length === 0) return false;
    if (this.hint) this.hint.done = true;
    this.dropMessage();
    this.renderer.play(events, this.state!);
    if (this.state!.phase !== 'playing') this.el.classList.add('over');
    this.on.acted(this.state!, events);
    this.describe();
    return true;
  }

  private shown(event: BattleEvent): void {
    this.audio.battle(event, event.kind === 'fall' ? this.renderer.landsIn(event) : undefined);
    if (event.kind === 'end') this.on.ended(event.phase);
  }

  /** Call when the window or the look of the field has changed. It costs nothing if neither has. */
  resize(): void {
    const size = `${innerWidth}x${innerHeight}@${devicePixelRatio} ${look.bold} ${look.bigSigils} ${look.mirrored}`;
    if (!this.state || size === this.sized) return;
    // The renderer measured the window itself when it was made.
    if (this.sized) this.renderer.resize();
    this.sized = size;
    this.arrange();
    // A paused field is only drawn when asked.
    if (this.paused) this.renderer.frame(0);
  }

  /** Puts the DOM where the canvas has left room for it. */
  private arrange(): void {
    const { hud, field, unit, vigilY } = this.renderer.layout;
    this.keys.style.left = `${field.x + unit * COLS + 28}px`;
    this.pauseButton.style.cssText = `left:${hud.x + hud.w}px;top:${hud.y}px`;
    this.caption.style.cssText = `left:${field.x}px;width:${unit * COLS}px;top:${vigilY - unit * HINT_ABOVE_LINE}px`;
  }

  /** Puts up what is scratched on the wall, over the scratches. */
  private show(mark: Mark): void {
    if (!this.live) return;
    this.dropHint();
    const { layout } = this.renderer;
    const [rect] = marksFor(layout, [mark]);
    const { field, unit } = layout;
    const inset = rect.w + 4;
    this.scratched.textContent = mark.text;
    this.scratched.style.cssText = `top:${rect.y + rect.h / 2}px;left:${field.x + (mark.side === 'left' ? inset : unit)}px;width:${unit * (COLS - 1) - inset}px;text-align:${mark.side}`;
    this.scratched.classList.add('up');
    this.reading = READING;
    this.renderer.markRead(mark.id);
    this.audio.ui('tap');
    this.on.read(mark);
  }

  private dropMessage(): void {
    this.reading = 0;
    this.scratched.classList.remove('up');
  }

  private teach(dt: number): void {
    const { hint, state } = this;
    if (hint) {
      hint.age += dt;
      if (hint.age > HINT.most || (hint.done && hint.age > HINT.least) || state!.phase !== 'playing') this.dropHint();
      return;
    }
    this.quiet -= dt;
    // One thing to read at a time.
    if (this.quiet > 0 || this.reading > 0 || !this.live || this.renderer.busy) return;
    const next = this.on.hint(state!);
    if (!next) return;
    this.hint = { age: 0, done: false };
    this.caption.textContent = next.text;
    this.caption.classList.add('up');
  }

  private dropHint(): void {
    this.hint = null;
    this.quiet = HINT.between;
    this.caption.classList.remove('up');
  }

  private run(): void {
    this.stop();
    this.last = performance.now();
    const frame = (now: number): void => {
      this.frames = requestAnimationFrame(frame);
      this.frame(now);
    };
    this.frames = requestAnimationFrame(frame);
  }

  private stop(): void {
    cancelAnimationFrame(this.frames);
  }

  private frame(now: number): void {
    const { renderer, state } = this;
    if (!state) return;
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.input.update(dt);
    if (this.hum > 0 && (this.hum -= dt) <= 0) this.audio.aim(null);
    if (this.pending) {
      const { angle } = this.pending;
      this.pending.wait -= dt;
      if (!renderer.busy) {
        this.pending = null;
        this.act({ kind: 'fire', angle });
      } else if (this.pending.wait <= 0) this.pending = null;
    }
    const aiming = this.live && !renderer.busy && this.aim !== null;
    renderer.setAim(this.aim, aiming ? sim.trace(state, this.aim!) : null);
    renderer.frame(dt);
    if (this.reading > 0 && (this.reading -= dt) <= 0) this.dropMessage();
    this.teach(dt);
    this.audio.danger(state.phase === 'playing' ? renderer.danger() : 0);
    this.describe();
  }

  /** What scripts see on #ui. It follows the screen, not the sim. */
  private describe(): void {
    if (!this.state) return;
    const { dataset } = this.root;
    dataset.busy = String(this.renderer.busy);
    dataset.phase = this.renderer.busy ? 'playing' : this.state.phase;
  }
}
