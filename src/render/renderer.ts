// Draws a chamber and plays its events back. It keeps its own copy of the board, so it can lag behind the sim, and
// never writes to sim state.
import {
  cellCentre,
  COLS,
  REST_ROW,
  ROW_PITCH,
  rowLength,
  VIGIL_ROW,
  type BattleEvent,
  type BattlePhase,
  type BattleState,
  type Cell,
  type CellRef,
  type Point,
  type Shot,
  type Trace,
} from '../sim/types';
import { ENEMIES } from '../data/enemies';
import { cellAt, lowestRow, neighbours, place, type Rows } from '../sim/grid';
import { paintBackdrop, type Backdrop } from './backdrop';
import { showAct, type ActStage } from './acts';
import { clamp01, diamond, easeInOut, easeOut, flame, flicker, font, lerp, linear, radial, spaced, sprite, stamp, TAU, type Ctx } from './canvas';
import { Effects } from './effects';
import { BOSS_BAR_HEIGHT, drawBossBar, drawFoe, drawFoeHealth, drawTag, foeAt, type FoeStage } from './foe-art';
import { Foes, type Foe } from './foes';
import { drawHud, healthAt, motesAt, type HudView } from './hud';
import { makeIntentIcons, type IntentIcons } from './intents';
import { layoutFor, WALL, type Insets, type Layout } from './layout';
import { alpha, GLASS, INK } from './palette';
import { Gallery } from './portraits';
import { hueOf, makeSprites, type Sprites } from './sprites';
import { drawGlow, drawThing } from './things';
import { Timeline } from './timeline';

/** Playback timing. Seconds, and orb diameters per second. */
export const PACE = {
  shotSpeed: 27,
  land: 0.07,
  popStep: 0.038,
  popMost: 0.42,
  afterPop: 0.1,
  fall: 0.26,
  miss: 0.05,
  press: 0.3,
  settle: 0.14,
  settlePerRow: 0.07,
  settleMost: 0.55,
  reload: 0.14,
  reveal: 0.05,
  hurt: 0.14,
  stagger: 0.34,
  /** The clock stops for this long as an enemy staggers. */
  freeze: 0.08,
  phase: 0.95,
  slain: 0.36,
  collect: 0.12,
  wound: 0.3,
  curse: 0.16,
  heal: 0.1,
  beforeEnd: 0.35,
  /** From the banner appearing to a tap being taken. */
  end: 0.9,
  intro: 0.85,
  title: 2.6,
};

interface Flight {
  shot: Shot;
  points: Point[];
  /** Distance to the start of each leg, then the whole length. */
  marks: number[];
  since: number;
}
/** A cell knocked off its centre and springing back. */
interface Nudge {
  dx: number;
  dy: number;
  /** How flat it is squashed on arrival. */
  squash: number;
  since: number;
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = (): boolean => motion.matches;
const buzz = (pattern: number | number[]): void => void navigator.vibrate?.(pattern);

/** From the variables index.html sets on `:root`. */
function safeInsets(): Insets {
  const root = getComputedStyle(document.documentElement);
  const side = (name: string): number => parseFloat(root.getPropertyValue(`--safe-${name}`)) || 0;
  return { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') };
}

/** Clear in the middle, `colour` at the edges. Stretched over the whole screen. */
const vignette = (colour: string): HTMLCanvasElement =>
  sprite(128, (ctx, half) => {
    ctx.fillStyle = radial(ctx, 0, 0, half * 1.3, [
      [0, alpha(colour, 0)],
      [0.45, alpha(colour, 0.06)],
      [0.75, alpha(colour, 0.55)],
      [1, alpha(colour, 0.95)],
    ]);
    ctx.fillRect(-half, -half, half * 2, half * 2);
  });
const VIGNETTES = { blood: vignette('#a8120a'), curse: vignette('#5a1a96') };

export class Renderer {
  layout!: Layout;
  /** Hears every event played, once and in order, at the moment it is shown. */
  onEvent: ((event: BattleEvent) => void) | null = null;
  /** Whether to draw the end banner. Off when the UI shows its own. */
  banner = true;
  private readonly ctx: Ctx;
  private dpr = 1;
  private sprites!: Sprites;
  private backdrop!: Backdrop;
  private gallery!: Gallery;
  private icons!: IntentIcons;
  private readonly effects = new Effects();
  private readonly foes = new Foes();
  private readonly time = new Timeline();

  // What is on screen.
  private rows: Rows = [];
  private nudges = new Map<string, Nudge>();
  /** Orbs growing into place, by when they started. */
  private sprouts = new Map<string, number>();
  private scroll = 0;
  private scrollMove: { from: number; to: number; since: number; time: number } | null = null;
  private flight: Flight | null = null;
  private loaded: Shot | null = null;
  private queue: Shot[] = [];
  private reload: { since: number; swap: boolean } = { since: -1, swap: false };
  private hud: HudView = { health: 1, maxHealth: 1, fullHealth: 1, ghost: 1, curse: 0, hollowed: false, cursePulse: 0, phials: 0, motes: 0, motePulse: 0, misses: 0, missLimit: 5, time: 0 };
  private health = 1;
  private curse = 0;
  private woundedAt = -Infinity;
  private bossSince = 0;
  private motes = 0;
  private phase: BattlePhase = 'playing';
  private phaseSince = 0;
  private title = '';
  private titleSince = -Infinity;
  private guideLength = 0;
  private guideBounces = 0;

  // Feel.
  private aim = 0;
  private shownAim = 0;
  private guide: Trace | null = null;
  private kick = 0;
  private shake = 0;
  private flash = 0;
  private curseFlash = 0;
  /** A shadow over the field as a boss changes. */
  private gloom = 0;
  /** The lamps. They go out with you. */
  private light = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }

  /** Call when the window changes size. */
  resize(): void {
    const width = innerWidth;
    const height = innerHeight;
    this.dpr = Math.min(devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.layout = layoutFor(width, height, safeInsets());
    this.sprites = makeSprites(this.layout.unit * this.dpr);
    this.gallery = new Gallery(this.layout.unit * this.dpr);
    this.icons = makeIntentIcons(32 * this.dpr);
    this.backdrop = paintBackdrop(this.layout, this.dpr);
  }

  /** Playing events back. Hold input until this is false. */
  get busy(): boolean {
    return this.time.busy;
  }
  /** Seconds played so far. Stands still in a freeze-frame. */
  private get clock(): number {
    return this.time.clock;
  }
  /** What idle motion runs on. */
  private get idle(): number {
    return reducedMotion() ? 0 : this.clock;
  }

  /** Shows a chamber from its current state, with its name. */
  load(state: BattleState, title: string): void {
    this.time.clear();
    this.effects.clear();
    this.foes.load(state);
    for (const f of this.foes.list()) this.gallery.prepare(f);
    this.nudges.clear();
    this.sprouts.clear();
    this.flight = null;
    this.guide = null;
    this.rows = state.rows.map((row) => [...row]);
    this.loaded = state.loaded;
    this.queue = [...state.queue];
    this.reload = { since: this.clock, swap: false };
    this.health = state.player.health;
    this.curse = state.player.curse;
    this.motes = state.player.motes;
    this.flash = this.curseFlash = this.gloom = this.shake = 0;
    this.bossSince = this.clock;
    this.hud = {
      health: this.health,
      maxHealth: state.player.maxHealth,
      fullHealth: Math.max(state.loadout.maxHealth, state.player.maxHealth),
      ghost: this.health,
      curse: this.curse,
      hollowed: state.player.hollowed,
      cursePulse: 0,
      phials: state.player.phials,
      motes: this.motes,
      motePulse: 0,
      misses: state.misses,
      missLimit: state.missLimit,
      time: 0,
    };
    this.guideLength = state.loadout.guideLength;
    this.guideBounces = state.loadout.guideBounces;
    this.phase = state.phase;
    this.phaseSince = this.clock;
    this.title = title;
    this.titleSince = this.clock;
    this.scroll = state.scroll;
    this.moveScroll(state.scroll + 9, state.scroll, PACE.intro);
    this.time.busyUntil(this.clock + PACE.intro);
  }

  /**
   * Queues a command's events for playback. Give it the state they led to as well, and the screen is squared with that
   * once they have played, in case it has drifted.
   */
  play(events: BattleEvent[], after?: BattleState): void {
    let at = this.time.end;
    /** Where the last orbs went free, for the motes number. */
    let focus: CellRef | null = null;
    const then = (run: () => void, wait = 0): void => this.time.at(at + wait, run);
    for (const event of events) {
      if (event.kind === 'end') at += PACE.beforeEnd;
      then(() => this.onEvent?.(event));
      switch (event.kind) {
        case 'shot': {
          const marks = [0];
          const { points } = event.trace;
          for (let i = 1; i < points.length; i++) marks.push(marks[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
          then(() => {
            this.flight = { shot: event.shot, points, marks, since: this.clock };
            this.aim = Math.atan2(points[1].x - points[0].x, points[0].y - points[1].y);
            this.loaded = null;
            this.guide = null;
            this.kick = 1;
          });
          at += marks[marks.length - 1] / PACE.shotSpeed;
          break;
        }
        case 'attach':
          then(() => this.land(event.at, event.cell));
          at += PACE.land;
          break;
        case 'pop': {
          const step = Math.min(PACE.popStep, PACE.popMost / event.cells.length);
          event.cells.forEach((ref, i) => then(() => this.shatter(ref), i * step));
          then(() => buzz(Math.min(40, 8 + event.cells.length * 3)));
          focus = event.cells[0];
          at += event.cells.length * step + PACE.afterPop;
          break;
        }
        case 'fall':
          then(() => {
            for (const { at: ref, cell } of event.cells) {
              const p = this.onScreen(ref);
              this.setCell(ref, null);
              if (cell.kind === 'enemy') {
                this.foes.drop(cell.id);
                continue;
              }
              this.effects.drop(cell, p.x, p.y, this.layout.unit, Math.random() * 0.09);
            }
            buzz([10, 25, Math.min(60, 12 + event.cells.length * 4)]);
          });
          focus = event.cells[0]?.at ?? focus;
          at += PACE.fall;
          break;
        case 'motes': {
          const from = focus;
          then(() => {
            this.motes = event.total;
            if (!from) return;
            const p = this.onScreen(from);
            const size = Math.min(34, 19 + event.amount / 6);
            this.effects.label(`+${event.amount}`, Math.max(size * 1.6, Math.min(this.layout.width - size * 1.6, p.x)), p.y, size);
            for (let i = 0; i < Math.min(8, 1 + event.amount / 8); i++) this.effects.spark(p, motesAt(this.layout), i * 0.05);
            this.hud.motePulse = 1;
          });
          break;
        }
        case 'collect':
          then(() => this.collect(event));
          focus = event.from;
          at += PACE.collect;
          break;
        case 'miss':
          then(() => (this.hud.misses = event.misses));
          at += PACE.miss;
          break;
        case 'scroll': {
          const pressed = event.reason === 'press';
          const time = pressed ? PACE.press : Math.min(PACE.settleMost, PACE.settle + PACE.settlePerRow * Math.abs(event.by));
          then(() => {
            this.moveScroll(this.scroll, event.scroll, time);
            if (!pressed) return;
            if (this.hud.misses >= this.hud.missLimit) this.hud.misses = 0;
            this.shake = 1;
            buzz(45);
            this.effects.dust(this.layout.sling.x, this.layout.field.y, this.layout.unit, 40);
          });
          at += time;
          break;
        }
        case 'queue':
          then(() => {
            this.reload = { since: this.clock, swap: this.loaded !== null };
            this.loaded = event.loaded;
            this.queue = event.queue;
          });
          at += PACE.reload;
          break;
        case 'heal':
          then(() => {
            this.health = event.health;
            this.hud.phials = event.phials;
            const from = { x: this.layout.phials.x + 21, y: this.layout.phials.y + 20 };
            const to = healthAt(this.layout);
            for (let i = 0; i < 6; i++) this.effects.spark(from, { x: this.layout.hud.x + 20 + i * 26, y: this.layout.hud.y + 18 }, i * 0.03, 'warm', 0.4, 34);
            this.effects.label(`+${event.amount}`, to.x, to.y, 21, '#ffc27a');
          });
          at += PACE.heal;
          break;
        case 'hurt':
          then(() => this.hurt(event));
          at += PACE.hurt;
          break;
        case 'stagger':
          then(() => this.stagger(event.enemy));
          at += PACE.stagger;
          break;
        case 'phase':
          then(() => this.enterPhase(event));
          at += PACE.phase;
          break;
        case 'slain':
          then(() => this.slay(event));
          focus = event.cells[0] ?? focus;
          at += PACE.slain;
          break;
        case 'intent':
          then(() => this.foes.intend(event));
          break;
        case 'act':
          then(() => this.foes.act(event.enemy, this.clock));
          at += showAct(event, this.actStage(event.enemy, then));
          break;
        case 'wound':
          then(() => this.wound(event));
          at += PACE.wound;
          break;
        case 'curse':
          then(() => this.takeCurse(event));
          at += event.hollowed ? PACE.wound : PACE.curse;
          break;
        case 'reveal':
          then(() => this.reveal(event));
          at += PACE.reveal;
          break;
        case 'end':
          then(() => {
            this.phase = event.phase;
            this.phaseSince = this.clock;
            this.guide = null;
            buzz(event.phase === 'won' ? [20, 60, 20, 60, 60] : 180);
          });
          at += PACE.end;
          break;
      }
    }
    if (after) this.squareAt(at, after);
    this.time.busyUntil(at);
  }

  /** Copies what the sim says now, to show at `at`: by then it may have moved on. */
  private squareAt(at: number, state: BattleState): void {
    const rows = state.rows.map((row) => [...row]);
    const enemies = state.enemies.map((e) => ({ ...e }));
    const player = { ...state.player };
    this.time.at(at, () => {
      this.rows = rows;
      const living = new Set(enemies.filter((e) => e.health > 0).map((e) => e.id));
      for (const f of [...this.foes.list()]) if (!living.has(f.id)) this.foes.remove(f.id);
      enemies.forEach((e) => this.foes.square(e));
      this.health = player.health;
      this.curse = player.curse;
      this.hud.maxHealth = player.maxHealth;
      this.hud.hollowed = player.hollowed;
    });
  }

  private hurt(event: Extract<BattleEvent, { kind: 'hurt' }>): void {
    this.foes.hurt(event, this.clock);
    const f = this.foes.get(event.enemy);
    if (!f) return;
    if (event.source === 'drop') this.foes.drop(event.enemy);
    const u = this.layout.unit;
    // Knocked up, away from the sling, by a blow that landed on it.
    f.push = event.source === 'strike' ? { x: 0, y: -0.16 } : { x: 0, y: -0.07 };
    const p = foeAt(this.foeStage(), f);
    const weak = event.weak && f.weakness ? GLASS[f.weakness] : null;
    const size = event.crit ? 34 : event.weak ? 27 : 21;
    this.effects.label(event.crit ? `${event.amount}!` : String(event.amount), p.x, p.y - f.reach.y * u * 0.2, size, event.crit ? '#ffd35c' : (weak?.sigil ?? '#ffffff'));
    this.effects.splinters(p.x, p.y, event.crit ? 16 : 7, u * (event.crit ? 9 : 5), u * 0.09, event.crit ? ['#ffd35c', '#fff3cc', '#c9861a'] : ['#1a1218', '#6a5a5a', '#c4281a']);
    if (event.crit) this.effects.ring(p.x, p.y, u * 0.4, u * 1.5, u * 0.14, '#ffd35c', 0.32);
    if (weak) {
      this.effects.splinters(p.x, p.y, 18, u * 8, u * 0.13, [weak.core, weak.glow, weak.sigil]);
      this.effects.ring(p.x, p.y, u * 0.5 * f.reach.x, u * (f.reach.x + 0.9), u * 0.2, weak.core, 0.4);
    }
    buzz(event.crit ? 24 : 12);
  }

  private stagger(id: number): void {
    const f = this.foes.get(id);
    if (!f) return;
    this.foes.stagger(id, this.clock);
    const u = this.layout.unit;
    const p = foeAt(this.foeStage(), f);
    const reach = Math.max(f.reach.x, f.reach.y) * u;
    this.effects.ring(p.x, p.y, reach * 0.95, reach * 1.6, u * 0.16, '#ffe9b0', 0.6, true);
    this.effects.ring(p.x, p.y, reach * 0.4, reach * 2.2, u * 0.1, '#ffffff', 0.3);
    this.effects.puff(p.x, p.y, reach * 3.4, 'white', 1, 0, 0.3);
    this.effects.splinters(p.x, p.y, 16, u * 9, u * 0.12, ['#ffe9b0', '#f0d596', '#ffffff']);
    if (ENEMIES[f.def]?.onStagger === 'shed') {
      // Its wax runs, and takes what was stuck to it along.
      this.effects.splinters(p.x, p.y, 40, u * 12, u * 0.2, ['#efc885', '#b98f5a', '#ff8a2c']);
      this.effects.ring(p.x, p.y, reach * 0.8, reach * 1.8, u * 0.4, '#e0a050', 0.55);
    }
    this.time.hold(PACE.freeze);
    buzz([12, 30, 35]);
  }

  private enterPhase(event: Extract<BattleEvent, { kind: 'phase' }>): void {
    this.foes.enterPhase(event, this.clock);
    const f = this.foes.get(event.enemy);
    if (!f) return;
    const u = this.layout.unit;
    const p = foeAt(this.foeStage(), f);
    this.gloom = 1;
    this.shake = 0.8;
    this.effects.ring(p.x, p.y, u, u * 11, u * 0.34, '#ff7a2c', 0.75);
    this.effects.ring(p.x, p.y, u, u * 8, u * 0.24, '#ffe2a0', 0.9);
    this.effects.puff(p.x, p.y, u * 6, 'warm', 1, 0, 0.7);
    // Every orb jumps as the wave gets to it.
    this.eachCell((at) => {
      const q = this.onScreen(at);
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      this.nudges.set(`${at.row},${at.col}`, { dx: ((q.x - p.x) / d) * 0.2, dy: ((q.y - p.y) / d) * 0.2, squash: 0, since: this.clock + (d / u) * 0.045 });
    });
    buzz([30, 40, 70]);
  }

  /** It comes apart, and what it was made of goes to the counter. */
  private slay(event: Extract<BattleEvent, { kind: 'slain' }>): void {
    const u = this.layout.unit;
    const f = this.foes.get(event.enemy);
    const stage = this.foeStage();
    const middle = f ? foeAt(stage, f) : null;
    const home = f ? stage.place(f.middle) : null;
    const to = motesAt(this.layout);
    const each = Math.max(5, Math.ceil(12 / Math.max(1, event.cells.length)));
    event.cells.forEach((ref, c) => {
      const cell = cellAt(this.rows, ref);
      if (cell?.kind === 'enemy' && cell.id === event.enemy) this.setCell(ref, null);
      const p = this.onScreen(ref);
      // It may have been falling.
      if (middle && home) {
        p.x += middle.x - home.x;
        p.y = Math.min(p.y + middle.y - home.y, this.layout.height * 0.92);
      }
      this.effects.splinters(p.x, p.y, 13, u * 6, u * 0.16, ['#0d090d', '#2c2228', '#54424a', '#ff8a4a'], 0.25);
      this.effects.puff(p.x, p.y, u * 2.2, 'white', 0.9, 0, 0.35);
      this.effects.puff(p.x, p.y, u * 1.6, 'ash', 0.5, u * 0.7, 0.8);
      for (let i = 0; i < each; i++) {
        const a = (i / each) * TAU + c;
        this.effects.spark({ x: p.x + Math.cos(a) * u * 0.32, y: p.y + Math.sin(a) * u * 0.32 }, to, 0.08 + i * 0.035 + c * 0.03, 'gold', 0.75, 15 + (i % 3) * 5, u * 2.4);
      }
    });
    if (middle && f) this.effects.ring(middle.x, middle.y, f.reach.x * u * 0.6, f.reach.x * u * 2, u * 0.12, '#fff0c8', 0.45);
    this.foes.remove(event.enemy);
    if (event.cells.length > 2) this.shake = 0.8;
    buzz([20, 30, 60]);
  }

  private wound(event: Extract<BattleEvent, { kind: 'wound' }>): void {
    const share = clamp01(event.amount / this.hud.maxHealth);
    this.health = event.health;
    this.woundedAt = this.clock;
    this.shake = Math.max(this.shake, 0.35 + share * 4);
    this.flash = clamp01(0.55 + share * 1.8);
    const p = healthAt(this.layout);
    this.effects.label(`−${event.amount}`, p.x, p.y, Math.min(34, 21 + share * 45), '#ff9078');
    buzz([30, 20, 40 + Math.round(share * 120)]);
  }

  private takeCurse(event: Extract<BattleEvent, { kind: 'curse' }>): void {
    this.curse = event.curse;
    this.hud.cursePulse = 1;
    this.curseFlash = Math.max(this.curseFlash, event.hollowed ? 1 : 0.35);
    if (!event.hollowed || this.hud.hollowed) return;
    this.hud.hollowed = true;
    this.hud.maxHealth = Math.ceil(this.hud.fullHealth / 2);
    this.health = Math.min(this.health, this.hud.maxHealth);
    this.shake = Math.max(this.shake, 0.8);
    buzz([60, 40, 90]);
  }

  /** Fog lifts, or a chain breaks. */
  private reveal(event: Extract<BattleEvent, { kind: 'reveal' }>): void {
    const was = cellAt(this.rows, event.at);
    this.setCell(event.at, event.cell);
    const p = this.onScreen(event.at);
    const u = this.layout.unit;
    if (was?.kind === 'orb' && was.mod === 'chained') {
      this.effects.splinters(p.x, p.y, 16, u * 7, u * 0.12, ['#c9c4ba', '#77736e', '#3a3836']);
      this.effects.ring(p.x, p.y, u * 0.45, u * 0.95, u * 0.1, '#e8e2d4', 0.35, true);
      this.nudges.set(`${event.at.row},${event.at.col}`, { dx: 0, dy: 0, squash: 0.2, since: this.clock });
      return;
    }
    for (let i = 0; i < 5; i++) this.effects.puff(p.x, p.y, u * 1.2, 'ash', 0.6, u * 1.3, 0.6);
  }

  private collect(event: Extract<BattleEvent, { kind: 'collect' }>): void {
    const p = this.onScreen(event.from);
    const own = event.relic === 'remnant';
    for (let i = 0; i < (own ? 16 : 7); i++) this.effects.spark(p, motesAt(this.layout), i * 0.035, own ? 'pale' : 'gold', 0.8, own ? 30 : 20, 110);
    if (!own) return;
    const u = this.layout.unit;
    this.effects.ring(p.x, p.y, u * 0.4, u * 2.6, u * 0.16, '#a9ffe8', 0.6);
    this.effects.puff(p.x, p.y, u * 4, 'pale', 1, 0, 0.6);
  }

  private actStage(enemy: number, then: (run: () => void, wait?: number) => void): ActStage {
    const u = this.layout.unit;
    const { sling, height } = this.layout;
    const actor = (): Point => {
      const f = this.foes.get(enemy);
      return f ? foeAt(this.foeStage(), f) : { x: sling.x, y: this.layout.field.y };
    };
    return {
      effects: this.effects,
      unit: u,
      sling,
      ground: { x: sling.x + u * 0.6, y: height - u * 0.2 },
      then: (after, run) => then(run, after),
      actor,
      cell: (at) => this.onScreen(at),
      change: (at, cell, sprout = false) => {
        this.setCell(at, cell);
        if (sprout && cell) this.sprouts.set(`${at.row},${at.col}`, this.clock);
      },
      jolt: (by) => {
        this.shake = Math.max(this.shake, 0.6);
        this.eachCell((at) => this.nudges.set(`${at.row},${at.col}`, { dx: 0, dy: by, squash: 0, since: this.clock + (at.row % 3) * 0.012 }));
      },
      summoned: (act) => this.foes.summon(act, this.clock).map((f) => this.foeStage().place(f.middle)),
      mended: (act) => {
        const f = this.foes.mend(act);
        return f ? foeAt(this.foeStage(), f) : actor();
      },
      next: this.layout.next[0],
      snatched: () => {
        this.queue = [{ kind: 'stone' }, ...this.queue.slice(1)];
      },
    };
  }

  private eachCell(visit: (at: CellRef, cell: Cell) => void): void {
    this.rows.forEach((cells, row) => cells.forEach((cell, col) => cell && visit({ row, col }, cell)));
  }

  /** Points the sling; `null` leaves it where it was. `guide` is the flight to show, or `null` to show none. */
  setAim(angle: number | null, guide: Trace | null): void {
    if (angle !== null) this.aim = angle;
    this.guide = guide;
  }

  /** Screen pixels to view space. */
  toField(x: number, y: number): Point {
    const { field, unit } = this.layout;
    return { x: (x - field.x) / unit, y: (y - field.y) / unit };
  }

  /** Advances playback by `dt` seconds and draws. */
  frame(dt: number): void {
    this.ease(this.time.advance(dt));
    this.draw();
  }

  private ease(dt: number): void {
    const toward = (rate: number) => 1 - Math.exp(-rate * dt);
    const { hud } = this;
    hud.time += dt;
    hud.health = lerp(hud.health, this.health, toward(18));
    if (hud.ghost < hud.health) hud.ghost = hud.health;
    else if (this.clock - this.woundedAt > 0.45) hud.ghost = lerp(hud.ghost, this.health, toward(4));
    hud.curse = lerp(hud.curse, this.curse, toward(9));
    hud.cursePulse *= Math.exp(-3 * dt);
    hud.motePulse *= Math.exp(-4 * dt);
    hud.motes = Math.abs(this.motes - hud.motes) < 0.6 ? this.motes : lerp(hud.motes, this.motes, toward(7));
    this.shownAim = lerp(this.shownAim, this.aim, toward(40));
    this.kick *= Math.exp(-9 * dt);
    this.shake *= Math.exp(-7 * dt);
    this.flash *= Math.exp(-3.4 * dt);
    this.curseFlash *= Math.exp(-2.6 * dt);
    this.gloom *= Math.exp(-1.9 * dt);
    this.light = lerp(this.light, this.phase === 'lost' ? 0.12 : this.phase === 'won' ? 1.5 : 1, toward(2.2));
    if (this.scrollMove) {
      const { from, to, since, time } = this.scrollMove;
      const t = (this.clock - since) / time;
      this.scroll = lerp(from, to, easeInOut(t));
      if (t >= 1) this.scrollMove = null;
    }
    this.foes.update(dt, this.clock);
    this.effects.update(dt, this.layout.unit, this.layout.width, this.layout.height);
  }

  private moveScroll(from: number, to: number, time: number): void {
    this.scroll = from;
    this.scrollMove = { from, to, since: this.clock, time };
  }

  private setCell(at: CellRef, cell: Cell | null): void {
    if (cell) place(this.rows, at, cell);
    else if (this.rows[at.row]) this.rows[at.row][at.col] = null;
  }

  private shatter(at: CellRef): void {
    const cell = cellAt(this.rows, at);
    if (!cell) return;
    const p = this.onScreen(at);
    this.setCell(at, null);
    this.effects.burst(p.x, p.y, this.layout.unit, hueOf(cell));
    if (cell.kind !== 'orb') return;
    const u = this.layout.unit;
    if (cell.mod === 'ember') {
      this.effects.ring(p.x, p.y, u * 0.5, u * 1.9, u * 0.3, '#ffb347', 0.4);
      this.effects.puff(p.x, p.y, u * 3.6, 'warm', 1, 0, 0.45);
      this.effects.splinters(p.x, p.y, 16, u * 10, u * 0.12, ['#ffb347', '#ff6a1c', '#1b1213']);
      this.shake = Math.max(this.shake, 0.4);
    } else if (cell.mod === 'cursed') this.effects.spark(p, healthAt(this.layout), 0, 'violet', 0.5, 30);
  }

  private land(at: CellRef, cell: Cell): void {
    this.setCell(at, cell);
    const rest = this.inView(at);
    const stop = this.flight?.points.at(-1) ?? rest;
    this.flight = null;
    this.nudges.set(`${at.row},${at.col}`, { dx: stop.x - rest.x, dy: stop.y - rest.y, squash: 0.24, since: this.clock });
    for (const n of neighbours(at)) {
      if (!cellAt(this.rows, n)) continue;
      const p = this.inView(n);
      const d = Math.hypot(p.x - stop.x, p.y - stop.y) || 1;
      this.nudges.set(`${n.row},${n.col}`, { dx: ((p.x - stop.x) / d) * 0.09, dy: ((p.y - stop.y) / d) * 0.09, squash: 0, since: this.clock });
    }
  }

  /** A cell's centre in view space, at the scroll now shown. */
  private inView(at: CellRef): Point {
    const c = cellCentre(at.row, at.col);
    return { x: c.x, y: c.y - this.scroll * ROW_PITCH };
  }
  private toScreen(p: Point): Point {
    const { field, unit } = this.layout;
    return { x: field.x + p.x * unit, y: field.y + p.y * unit };
  }
  private onScreen(at: CellRef): Point {
    return this.toScreen(this.inView(at));
  }

  private draw(): void {
    const { ctx, layout: l } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.backdrop.image, 0, 0, l.width, l.height);
    this.drawFog(0.9);

    ctx.save();
    if (this.shake > 0.02 && !reducedMotion()) {
      ctx.translate(Math.sin(this.clock * 71) * this.shake * 4, Math.cos(this.clock * 83) * this.shake * 5);
    }
    this.drawCeiling();
    this.drawVigilLine();
    this.drawClot();
    this.drawFoes();
    this.drawGuide();
    this.drawFlight();
    this.effects.draw(ctx, this.sprites, l.unit, l.vigilY - l.unit);
    ctx.restore();

    this.drawLights();
    this.drawSling();
    this.effects.drawAmbient(ctx, this.sprites, Math.min(1, this.light));
    for (const [image, strength] of [[VIGNETTES.blood, this.flash], [VIGNETTES.curse, this.curseFlash * 0.75]] as const) {
      if (strength < 0.02) continue;
      ctx.globalAlpha = Math.min(1, strength);
      ctx.drawImage(image, 0, 0, l.width, l.height);
      ctx.globalAlpha = 1;
    }
    const { boss } = this.foes;
    if (boss) drawBossBar(this.foeStage(), boss, l.field.x + 14, l.hud.y + l.hud.h + 4, COLS * l.unit - 28, clamp01((this.clock - this.bossSince - 0.4) / 0.7));
    drawHud(ctx, l, this.hud, this.sprites);
    this.effects.drawAbove(ctx, this.sprites);
    this.drawTitle();
    if (this.banner && this.phase !== 'playing') this.drawBanner();
  }

  private drawFog(strength: number): void {
    const { ctx, layout: l } = this;
    const { fog } = this.backdrop;
    const height = l.unit * 5;
    const width = height * 2;
    const left = l.field.x - WALL;
    const right = left + COLS * l.unit + 2 * WALL;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, right - left, l.height);
    ctx.clip();
    [
      { y: l.vigilY - height * 0.75, speed: 7 },
      { y: l.sling.y - height * 0.45, speed: -11 },
    ].forEach(({ y, speed }, i) => {
      ctx.globalAlpha = strength * (0.75 + 0.2 * Math.sin(this.clock * 0.4 + i * 2));
      const shift = (((this.clock * speed) % width) + width) % width;
      for (let x = shift - width; x < l.width; x += width) ctx.drawImage(fog, x, y, width, height);
    });
    ctx.restore();
  }

  private drawCeiling(): void {
    const { ctx, layout: l } = this;
    const { ceiling, ceilingHeight } = this.backdrop;
    const bottom = l.field.y - this.scroll * ROW_PITCH * l.unit;
    if (bottom > 0) ctx.drawImage(ceiling, 0, bottom - ceilingHeight, l.width, ceilingHeight);
  }

  /** 0 when the clot is well clear of the line, 1 when the next row would touch it. */
  danger(): number {
    return this.phase === 'lost' ? 1 : clamp01((lowestRow(this.rows) - this.scroll - REST_ROW) / (VIGIL_ROW - 1 - REST_ROW));
  }

  private drawVigilLine(): void {
    const { ctx, layout: l } = this;
    const danger = this.danger();
    const left = l.field.x;
    const width = COLS * l.unit;
    const pulse = 0.75 + 0.25 * Math.sin(this.clock * (3 + danger * 5));
    if (danger > 0) {
      const reach = l.unit * 1.5;
      ctx.fillStyle = linear(ctx, 0, l.vigilY - reach, 0, l.vigilY + reach, [
        [0, 'rgba(200,30,12,0)'],
        [0.5, `rgba(215,40,16,${0.42 * danger * pulse})`],
        [1, 'rgba(200,30,12,0)'],
      ]);
      ctx.fillRect(left, l.vigilY - reach, width, reach * 2);
    }
    const colour = danger > 0 ? '#ff7a50' : INK.gold;
    ctx.fillStyle = linear(ctx, left, 0, left + width, 0, [
      [0, alpha(colour, 0.1)],
      [0.2, alpha(colour, 0.6 + 0.35 * danger)],
      [0.5, alpha(colour, 0.85)],
      [0.8, alpha(colour, 0.6 + 0.35 * danger)],
      [1, alpha(colour, 0.1)],
    ]);
    ctx.fillRect(left, l.vigilY - 0.75, width, 1.5);
    ctx.fillStyle = alpha(colour, 0.55);
    for (let i = 1; i < COLS * 2; i++) {
      const size = i % 2 === 0 ? 5 : 3;
      ctx.fillRect(left + (width * i) / (COLS * 2) - 0.5, l.vigilY + 3, 1, size);
    }
    for (const [dx, r] of [[0, 6], [-13, 3], [13, 3]]) {
      diamond(ctx, l.sling.x + dx, l.vigilY, r);
      ctx.fillStyle = '#120d0c';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
  }

  private drawClot(): void {
    const { ctx, layout: l, sprites } = this;
    const u = l.unit;
    const cells: Array<{ cell: Cell; x: number; y: number; row: number; col: number }> = [];
    const first = Math.max(0, Math.floor(this.scroll - l.field.y / (u * ROW_PITCH)) - 1);
    for (let row = first; row < this.rows.length; row++) {
      for (let col = 0; col < rowLength(row); col++) {
        const cell = this.rows[row][col];
        if (!cell) continue;
        const p = this.onScreen({ row, col });
        cells.push({ cell, x: p.x, y: p.y, row, col });
      }
    }
    // One dark mass behind, then its light, then the glass.
    for (const c of cells) stamp(ctx, sprites.shadow, c.x, c.y + u * 0.13, u * 1.75);
    ctx.globalCompositeOperation = 'lighter';
    for (const c of cells) {
      const strength = (0.42 + 0.12 * Math.sin(this.idle * 1.3 + c.row * 1.7 + c.col * 2.3)) * Math.min(1, this.light);
      drawGlow(ctx, sprites, c.cell, c.x, c.y, u * 1.9, strength, this.idle);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const c of cells) this.drawCell(c.cell, c.x, c.y, `${c.row},${c.col}`);
    if (this.gloom > 0.01) {
      ctx.fillStyle = `rgba(5,4,7,${this.gloom * 0.72})`;
      ctx.fillRect(0, 0, l.width, l.vigilY + u);
    }
  }

  /** The dark over the clot and everything in it. */
  private drawShade(): void {
    const { ctx, layout: l } = this;
    const u = l.unit;
    if (this.light < 0.98) {
      ctx.fillStyle = `rgba(5,4,7,${(1 - this.light) * 0.5})`;
      ctx.fillRect(0, 0, l.width, l.vigilY + u);
    }
    if (this.scroll <= 0) return;
    // Whatever is above the view sinks into shadow.
    ctx.fillStyle = linear(ctx, 0, l.hud.y + l.hud.h - 20, 0, l.field.y + u * 0.7, [
      [0, 'rgba(6,5,8,0.95)'],
      [1, 'rgba(6,5,8,0)'],
    ]);
    ctx.fillRect(0, 0, l.width, l.field.y + u * 0.7);
  }

  private drawCell(cell: Cell, x: number, y: number, key: string): void {
    const { ctx, sprites, idle } = this;
    const u = this.layout.unit;
    if (cell.kind === 'enemy') {
      // One the state did not list. It still has to be seen.
      if (!this.foes.get(cell.id)) this.drawStranger(x, y);
      return;
    }
    const sprouted = this.sprouts.get(key);
    if (sprouted !== undefined) {
      const t = (this.clock - sprouted) / 0.34;
      if (t >= 1) this.sprouts.delete(key);
      const k = clamp01(t) - 1;
      drawThing(ctx, sprites, cell, x, y, u * (1 + 2.7 * k ** 3 + 1.7 * k ** 2), idle);
      return;
    }
    const nudge = this.nudges.get(key);
    const age = nudge ? this.clock - nudge.since : 0;
    if (!nudge || age < 0 || age > 0.5) {
      if (nudge && age > 0) this.nudges.delete(key);
      drawThing(ctx, sprites, cell, x, y, u, idle);
      return;
    }
    const spring = Math.exp(-age * 13) * Math.cos(age * 26);
    const squash = nudge.squash * spring;
    ctx.save();
    ctx.translate(x + nudge.dx * u * spring, y + nudge.dy * u * spring);
    ctx.scale(1 + squash, 1 - squash);
    drawThing(ctx, sprites, cell, 0, 0, u, idle);
    ctx.restore();
  }

  private drawStranger(x: number, y: number): void {
    const u = this.layout.unit;
    const art = this.gallery.of('', [{ x: 0, y: 0 }], { x: 0.5, y: 0.5 }, 0);
    for (const image of [art.body, art.lit]) this.ctx.drawImage(image, x - (art.width * u) / 2, y - (art.height * u) / 2, art.width * u, art.height * u);
  }

  private foeStage(): FoeStage {
    const { ctx, clock, idle, sprites, gallery, icons } = this;
    return {
      ctx,
      unit: this.layout.unit,
      clock,
      idle,
      calm: reducedMotion(),
      light: Math.min(1, this.light),
      sprites,
      gallery,
      icons,
      place: (p) => this.toScreen({ x: p.x, y: p.y - this.scroll * ROW_PITCH }),
    };
  }

  /** The lowest point the HUD covers, boss bar and all. */
  private get hudFoot(): number {
    const { hud } = this.layout;
    return hud.y + hud.h + (this.foes.boss ? BOSS_BAR_HEIGHT + 4 : 0);
  }

  /** The Gloam, the dark over them, then their tags and health where nothing hides them. */
  private drawFoes(): void {
    const stage = this.foeStage();
    const seen: Foe[] = [];
    for (const f of this.foes.list()) {
      const p = foeAt(stage, f);
      if (p.y > -f.reach.y * stage.unit * 1.5) seen.push(f);
    }
    const playing = this.phase === 'playing';
    for (const f of seen) drawFoe(stage, f, playing && this.foes.parryable(f.id));
    this.drawShade();
    if (!playing) return;
    for (const f of seen) if (f !== this.foes.boss) drawFoeHealth(stage, f, this.hudFoot);
    for (const f of this.foes.list()) {
      drawTag(stage, f, this.foes.parryable(f.id), this.hudFoot);
    }
  }

  private drawGuide(): void {
    if (!this.guide || !this.loaded || this.busy) return;
    const { ctx, sprites } = this;
    const u = this.layout.unit;
    const { points, lands } = this.guide;
    const glass = hueOf(this.loaded);
    const colour = glass?.sigil ?? INK.bone;
    const legs = Math.min(points.length - 1, this.guideBounces + 1);
    const gap = 0.42;
    let along = -((this.clock * 1.6) % gap);
    let walked = 0;
    for (let i = 0; i < legs; i++) {
      const a = points[i];
      const b = points[i + 1];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      for (; along < walked + length; along += gap) {
        // The first dots would sit under the sling.
        if (along < 1.1 || along > this.guideLength) continue;
        const t = (along - walked) / length;
        const p = this.toScreen({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
        const fade = 1 - (along / this.guideLength) ** 3;
        ctx.globalAlpha = 0.25 + 0.7 * fade;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, u * (0.045 + 0.04 * fade), 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= 0.45;
        drawGlow(ctx, sprites, this.loaded, p.x, p.y, u * 0.55, ctx.globalAlpha, this.idle);
        ctx.globalCompositeOperation = 'source-over';
      }
      walked += length;
    }
    // If the guide sees the whole flight, show where the orb will sit.
    if (lands && legs === points.length - 1 && walked <= this.guideLength) {
      const p = this.onScreen(lands);
      const parry = neighbours(lands).some((n) => {
        const cell = cellAt(this.rows, n);
        return cell?.kind === 'enemy' && this.foes.parryable(cell.id);
      });
      if (parry) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.idle * 9);
        stamp(ctx, sprites.light.warm, p.x, p.y, u * 2.5);
        stamp(ctx, sprites.light.white, p.x, p.y, u * 1.5);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = parry ? 0.75 : 0.28;
      drawThing(ctx, sprites, this.loaded, p.x, p.y, u * 0.94, this.idle);
      ctx.globalAlpha = parry ? 1 : 0.75 + 0.2 * Math.sin(this.clock * 6);
      ctx.lineWidth = parry ? 3 : 1.5;
      ctx.strokeStyle = parry ? '#fff0c4' : colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, u * 0.45, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawFlight(): void {
    const { flight, ctx, sprites } = this;
    if (!flight) return;
    const u = this.layout.unit;
    const { points, marks } = flight;
    const whereAt = (distance: number): Point => {
      const d = Math.max(0, Math.min(marks[marks.length - 1], distance));
      let i = 1;
      while (i < marks.length - 1 && marks[i] < d) i++;
      const t = (d - marks[i - 1]) / (marks[i] - marks[i - 1] || 1);
      return this.toScreen({ x: lerp(points[i - 1].x, points[i].x, t), y: lerp(points[i - 1].y, points[i].y, t) });
    };
    const distance = (this.clock - flight.since) * PACE.shotSpeed;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 9; i >= 0; i--) {
      const p = whereAt(distance - i * 0.26);
      drawGlow(ctx, sprites, flight.shot, p.x, p.y, u * (1.9 - i * 0.12), 0.6 * (1 - i / 10), this.idle);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const p = whereAt(distance);
    drawThing(ctx, sprites, flight.shot, p.x, p.y, u, this.idle);
  }

  /** Candle flames and the warmth around the sling, over everything in the field. */
  private drawLights(): void {
    const { ctx, sprites, layout: l } = this;
    const u = l.unit;
    ctx.globalCompositeOperation = 'lighter';
    this.backdrop.candles.forEach((c, i) => {
      const burn = flicker(this.idle, i);
      ctx.globalAlpha = Math.min(1, 0.34 * burn * this.light);
      stamp(ctx, sprites.light.warm, c.x, c.y, u * 3.4);
      const size = c.size * Math.min(1.25, this.light) * burn;
      if (size < c.size * 0.3) return;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.95;
      flame(ctx, c.x, c.y, size, Math.sin(this.idle * 3.1 + i * 2) * size * 0.14);
      ctx.globalCompositeOperation = 'lighter';
    });
    ctx.globalAlpha = 0.5 * Math.min(1, this.light) * (0.92 + 0.08 * Math.sin(this.clock * 7));
    stamp(ctx, sprites.light.warm, l.sling.x, l.sling.y + u * 0.3, u * 4.6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private bronze(ctx: Ctx, r: number): CanvasGradient {
    return linear(ctx, -r, -r, r, r, [
      [0, INK.goldBright],
      [0.35, INK.gold],
      [0.7, INK.goldDark],
      [1, '#a98645'],
    ]);
  }

  private drawSling(): void {
    const { ctx, layout: l, sprites } = this;
    const u = l.unit;
    const { x, y } = l.sling;
    const t = easeOut((this.clock - this.reload.since) / PACE.reload);
    const socket = l.next[0];

    // The rail the next orbs wait on.
    const shown = this.queue.slice(0, l.next.length);
    const last = l.next[Math.max(0, shown.length - 1)];
    ctx.lineWidth = u * 0.07;
    ctx.strokeStyle = INK.goldDark;
    ctx.beginPath();
    ctx.moveTo(x - u * 0.6, y + u * 0.55);
    ctx.quadraticCurveTo(x - u * 1.4, y + u * 1.02, last.x, last.y + (u * last.scale) / 2 + 3);
    ctx.stroke();
    shown.forEach((_, i) => {
      const s = l.next[i];
      const r = u * s.scale * 0.5;
      ctx.fillStyle = 'rgba(8,6,8,0.75)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, r + 4, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.bronze(ctx, r);
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, TAU);
      ctx.stroke();
      ctx.restore();
    });

    // The ring, marked off like an astrolabe.
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = radial(ctx, 0, 0, u * 0.8, [
      [0, 'rgba(10,8,10,0.95)'],
      [1, 'rgba(24,18,14,0.9)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.78, 0, TAU);
    ctx.fill();
    ctx.lineWidth = u * 0.1;
    ctx.strokeStyle = this.bronze(ctx, u * 0.78);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(20,12,4,0.8)';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ctx.moveTo(Math.cos(a) * u * 0.74, Math.sin(a) * u * 0.74);
      ctx.lineTo(Math.cos(a) * u * 0.82, Math.sin(a) * u * 0.82);
    }
    ctx.stroke();

    // The yoke that turns to the aim.
    ctx.rotate(this.shownAim);
    ctx.translate(0, this.kick * u * 0.22);
    ctx.fillStyle = this.bronze(ctx, u);
    ctx.strokeStyle = '#140d06';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.2, u * 0.86);
      ctx.bezierCurveTo(side * u * 0.86, u * 0.66, side * u * 0.98, -u * 0.3, side * u * 0.5, -u * 1.02);
      ctx.bezierCurveTo(side * u * 0.72, -u * 0.34, side * u * 0.64, u * 0.42, side * u * 0.12, u * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * u * 0.5, -u * 1.02, u * 0.075, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, u * 0.76, u * 0.2, 0, TAU);
    ctx.fill();
    ctx.stroke();
    diamond(ctx, 0, u * 0.76, u * 0.1);
    ctx.fillStyle = '#ffdf9a';
    ctx.fill();
    ctx.fillStyle = alpha(INK.goldBright, 0.85);
    ctx.beginPath();
    ctx.moveTo(0, -u * 1.2);
    ctx.lineTo(u * 0.12, -u * 0.9);
    ctx.lineTo(0, -u * 0.98);
    ctx.lineTo(-u * 0.12, -u * 0.9);
    ctx.fill();
    ctx.restore();

    const orb = (shot: Shot, px: number, py: number, size: number, bright: number): void => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, sprites, shot, px, py, size * 2.1, bright, this.idle);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      drawThing(ctx, sprites, shot, px, py, size, this.idle);
    };
    this.queue.slice(0, l.next.length).forEach((shot, i) => {
      const s = l.next[i];
      if (i === 0 && this.reload.swap) orb(shot, lerp(x, s.x, t), lerp(y, s.y, t), u * lerp(1, s.scale, t), 0.4);
      else {
        const from = l.next[i + 1] ?? { x: s.x - u * 0.4, y: s.y, scale: 0 };
        orb(shot, lerp(from.x, s.x, t), lerp(from.y, s.y, t), u * lerp(from.scale, s.scale, t), 0.4);
      }
    });
    if (this.loaded) {
      const pulse = 0.75 + 0.15 * Math.sin(this.clock * 2.6);
      orb(this.loaded, lerp(socket.x, x, t), lerp(socket.y, y, t), u * lerp(socket.scale, 1, t), pulse);
    }

    ctx.font = font(10);
    ctx.fillStyle = alpha(INK.bone, 0.6);
    spaced(ctx, 'SWAP', socket.x, socket.y + (u * socket.scale) / 2 + 18, 2);
  }

  private drawTitle(): void {
    const age = this.clock - this.titleSince;
    if (age > PACE.title) return;
    const { ctx, layout: l } = this;
    const y = l.vigilY - l.unit * 1.25;
    ctx.globalAlpha = Math.min(clamp01((age - 0.3) * 2), clamp01((PACE.title - age) * 1.6));
    // Long names are set smaller, to stay inside the shaft.
    const size = Math.min(25, l.unit * 0.52, (COLS * l.unit * 0.94) / this.title.length);
    ctx.font = font(size);
    ctx.fillStyle = INK.bone;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    spaced(ctx, this.title.toUpperCase(), l.sling.x, y, size * (0.18 + 0.08 * easeOut(age / PACE.title)));
    ctx.shadowBlur = 0;
    const w = l.unit * 2.6;
    ctx.fillStyle = linear(ctx, l.sling.x - w, 0, l.sling.x + w, 0, [
      [0, alpha(INK.gold, 0)],
      [0.5, INK.gold],
      [1, alpha(INK.gold, 0)],
    ]);
    ctx.fillRect(l.sling.x - w, y + 13, w * 2, 1);
    ctx.globalAlpha = 1;
  }

  private drawBanner(): void {
    const { ctx, layout: l } = this;
    const age = this.clock - this.phaseSince;
    const won = this.phase === 'won';
    const shown = easeInOut(age / 0.9);
    const mid = l.height * 0.44;
    ctx.fillStyle = `rgba(4,3,5,${(won ? 0.4 : 0.62) * shown})`;
    ctx.fillRect(0, 0, l.width, l.height);
    const half = 124;
    ctx.fillStyle = linear(ctx, 0, mid - half, 0, mid + half, [
      [0, 'rgba(0,0,0,0)'],
      [0.22, `rgba(0,0,0,${0.88 * shown})`],
      [0.78, `rgba(0,0,0,${0.88 * shown})`],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(0, mid - half, l.width, half * 2);

    const text = won ? 'VIGIL KEPT' : 'THE LIGHT FAILS';
    const colour = won ? INK.goldBright : '#b3261c';
    const size = Math.min(40, (l.width / text.length) * (won ? 1.05 : 1.02));
    ctx.globalAlpha = shown;
    ctx.font = font(size);
    ctx.fillStyle = colour;
    ctx.shadowColor = won ? '#ff9a3c' : '#7a0f08';
    ctx.shadowBlur = 22;
    spaced(ctx, text, l.width / 2, mid + size * 0.2, size * (0.1 + 0.07 * easeOut(age / 3)));
    ctx.shadowBlur = 0;
    const w = Math.min(170, l.width * 0.4) * shown;
    for (const dy of [-size * 1.05, size * 0.72]) {
      ctx.fillStyle = linear(ctx, l.width / 2 - w, 0, l.width / 2 + w, 0, [
        [0, alpha(colour, 0)],
        [0.5, alpha(colour, 0.8)],
        [1, alpha(colour, 0)],
      ]);
      ctx.fillRect(l.width / 2 - w, mid + dy, w * 2, 1);
    }
    ctx.globalAlpha = clamp01((age - 0.9) * 1.6);
    ctx.font = font(15);
    ctx.fillStyle = INK.bone;
    spaced(ctx, `${this.motes.toLocaleString('en-US')} motes gathered`, l.width / 2, mid + size * 0.72 + 27, 0.6);
    ctx.globalAlpha *= 0.62 + 0.3 * Math.sin(this.clock * 2.6);
    ctx.font = font(14, 'italic');
    spaced(ctx, 'Touch to go on', l.width / 2, mid + half - 34, 1);
    ctx.globalAlpha = 1;
  }
}
