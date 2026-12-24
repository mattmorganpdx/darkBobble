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
import { cellAt, lowestRow, neighbours, place, type Rows } from '../sim/grid';
import { paintBackdrop, type Backdrop } from './backdrop';
import { clamp01, diamond, easeInOut, easeOut, font, lerp, linear, radial, spaced, stamp, TAU, type Ctx } from './canvas';
import { Effects } from './effects';
import { drawHud, motesAt, type HudView } from './hud';
import { layoutFor, WALL, type Insets, type Layout } from './layout';
import { alpha, INK } from './palette';
import { hueOf, makeSprites, type Sprites } from './sprites';

/** Playback timing. Seconds, and orb diameters per second. */
const PACE = {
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
  wound: 0.25,
  beforeEnd: 0.35,
  /** From the banner appearing to a tap being taken. */
  end: 0.9,
  intro: 0.85,
  title: 2.6,
};

interface Step {
  at: number;
  run(): void;
}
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

const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (pattern: number | number[]): void => void navigator.vibrate?.(pattern);

function safeInsets(): Insets {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const s = getComputedStyle(probe);
  const insets = { top: parseFloat(s.paddingTop), right: parseFloat(s.paddingRight), bottom: parseFloat(s.paddingBottom), left: parseFloat(s.paddingLeft) };
  probe.remove();
  return insets;
}

export class Renderer {
  layout!: Layout;
  private readonly ctx: Ctx;
  private dpr = 1;
  private sprites!: Sprites;
  private backdrop!: Backdrop;
  private readonly effects = new Effects();

  // Playback.
  private clock = 0;
  private busyUntil = 0;
  private steps: Step[] = [];

  // What is on screen.
  private rows: Rows = [];
  private nudges = new Map<string, Nudge>();
  private scroll = 0;
  private scrollMove: { from: number; to: number; since: number; time: number } | null = null;
  private flight: Flight | null = null;
  private loaded: Shot | null = null;
  private queue: Shot[] = [];
  private reload: { since: number; swap: boolean } = { since: -1, swap: false };
  private hud: HudView = { health: 1, maxHealth: 1, ghost: 1, phials: 0, motes: 0, misses: 0, missLimit: 5, time: 0 };
  private health = 1;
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
    this.backdrop = paintBackdrop(this.layout, this.dpr);
  }

  /** Playing events back. Hold input until this is false. */
  get busy(): boolean {
    return this.clock < this.busyUntil;
  }

  /** Shows a chamber from its current state, with its name. */
  load(state: BattleState, title: string): void {
    this.steps = [];
    this.effects.clear();
    this.nudges.clear();
    this.flight = null;
    this.guide = null;
    this.rows = state.rows.map((row) => [...row]);
    this.loaded = state.loaded;
    this.queue = [...state.queue];
    this.reload = { since: this.clock, swap: false };
    this.health = state.player.health;
    this.motes = state.player.motes;
    this.hud = {
      health: this.health,
      maxHealth: state.player.maxHealth,
      ghost: this.health,
      phials: state.player.phials,
      motes: this.motes,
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
    this.busyUntil = this.clock + PACE.intro;
  }

  /** Queues a command's events for playback. */
  play(events: BattleEvent[]): void {
    let at = Math.max(this.clock, this.busyUntil);
    /** Where the last orbs went free, for the motes number. */
    let focus: CellRef | null = null;
    const then = (run: () => void, after = 0): void => {
      this.steps.push({ at: at + after, run });
    };
    for (const event of events) {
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
              this.effects.drop(cell, p.x, p.y, this.layout.unit, Math.random() * 0.09);
            }
            buzz([10, 25, Math.min(60, 12 + event.cells.length * 4)]);
          });
          focus = event.cells[0].at;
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
          });
          break;
        }
        case 'collect':
          focus = event.from;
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
            this.effects.label(`+${event.amount}`, this.layout.phials.x + 60, this.layout.phials.y + 60, 19, '#ffc27a');
          });
          break;
        case 'wound':
          then(() => {
            this.health = event.health;
            this.shake = 1;
            this.flash = 1;
            buzz([30, 20, 50]);
          });
          at += PACE.wound;
          break;
        case 'reveal':
          then(() => this.setCell(event.at, event.cell));
          break;
        case 'act':
          then(() => event.cells.forEach((c) => this.setCell(c.at, c.cell)));
          at += PACE.wound;
          break;
        case 'slain':
          then(() => event.cells.forEach((ref) => this.shatter(ref)));
          at += PACE.wound;
          break;
        case 'end':
          at += PACE.beforeEnd;
          then(() => {
            this.phase = event.phase;
            this.phaseSince = this.clock;
            this.guide = null;
            buzz(event.phase === 'won' ? [20, 60, 20, 60, 60] : 180);
          });
          at += PACE.end;
          break;
        // The Gloam's numbers, intents and staggers get their own art with the enemies.
        case 'hurt':
        case 'stagger':
        case 'phase':
        case 'intent':
        case 'curse':
          break;
      }
    }
    this.busyUntil = at;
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
    this.clock += dt;
    // Steps are queued in time order except within one pop, so take whatever is due.
    const due = this.steps.filter((s) => s.at <= this.clock);
    if (due.length > 0) {
      this.steps = this.steps.filter((s) => s.at > this.clock);
      for (const step of due.sort((a, b) => a.at - b.at)) step.run();
    }
    this.ease(dt);
    this.draw();
  }

  private ease(dt: number): void {
    const toward = (rate: number) => 1 - Math.exp(-rate * dt);
    const { hud } = this;
    hud.time += dt;
    hud.health = lerp(hud.health, this.health, toward(18));
    hud.ghost = this.health > hud.ghost ? hud.health : lerp(hud.ghost, this.health, toward(2.4));
    hud.motes = Math.abs(this.motes - hud.motes) < 0.6 ? this.motes : lerp(hud.motes, this.motes, toward(7));
    this.shownAim = lerp(this.shownAim, this.aim, toward(40));
    this.kick *= Math.exp(-9 * dt);
    this.shake *= Math.exp(-7 * dt);
    this.flash *= Math.exp(-4 * dt);
    this.light = lerp(this.light, this.phase === 'lost' ? 0.12 : this.phase === 'won' ? 1.5 : 1, toward(2.2));
    if (this.scrollMove) {
      const { from, to, since, time } = this.scrollMove;
      const t = (this.clock - since) / time;
      this.scroll = lerp(from, to, easeInOut(t));
      if (t >= 1) this.scrollMove = null;
    }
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
    this.effects.burst(p.x, p.y, this.layout.unit, hueOf(cell), this.sprites);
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
    this.drawGuide();
    this.drawFlight();
    this.effects.draw(ctx, this.sprites, l.unit, l.vigilY - l.unit);
    ctx.restore();

    this.drawLights();
    this.drawSling();
    this.effects.drawAmbient(ctx, this.sprites, Math.min(1, this.light));
    drawHud(ctx, l, this.hud, this.sprites);
    this.effects.drawAbove(ctx, this.sprites);
    this.drawTitle();
    if (this.flash > 0.02) {
      ctx.fillStyle = `rgba(150,16,8,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, l.width, l.height);
    }
    if (this.phase !== 'playing') this.drawBanner();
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
  private danger(): number {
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
      const glow = sprites.glow(c.cell);
      if (!glow) continue;
      ctx.globalAlpha = (0.42 + 0.12 * Math.sin(this.clock * 1.3 + c.row * 1.7 + c.col * 2.3)) * Math.min(1, this.light);
      stamp(ctx, glow, c.x, c.y, u * 1.9);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const c of cells) this.drawCell(c.cell, c.x, c.y, `${c.row},${c.col}`);
    if (this.light < 0.98) {
      ctx.fillStyle = `rgba(5,4,7,${(1 - this.light) * 0.5})`;
      ctx.fillRect(0, 0, l.width, l.vigilY + u);
    }
    // Whatever is above the view sinks into shadow.
    ctx.fillStyle = linear(ctx, 0, l.hud.y + l.hud.h - 20, 0, l.field.y + u * 0.7, [
      [0, 'rgba(6,5,8,0.95)'],
      [1, 'rgba(6,5,8,0)'],
    ]);
    if (this.scroll > 0) ctx.fillRect(0, 0, l.width, l.field.y + u * 0.7);
  }

  private drawCell(cell: Cell, x: number, y: number, key: string): void {
    const { ctx, sprites } = this;
    const u = this.layout.unit;
    const nudge = this.nudges.get(key);
    const age = nudge ? this.clock - nudge.since : 0;
    if (!nudge || age > 0.5) {
      if (nudge) this.nudges.delete(key);
      stamp(ctx, sprites.cell(cell), x, y, u);
      return;
    }
    const spring = Math.exp(-age * 13) * Math.cos(age * 26);
    const squash = nudge.squash * spring;
    const w = u * (1 + squash);
    const h = u * (1 - squash);
    ctx.drawImage(sprites.cell(cell), x + nudge.dx * u * spring - w / 2, y + nudge.dy * u * spring - h / 2, w, h);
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
        const glow = sprites.glow(this.loaded);
        if (glow) stamp(ctx, glow, p.x, p.y, u * 0.55);
        ctx.globalCompositeOperation = 'source-over';
      }
      walked += length;
    }
    // If the guide sees the whole flight, show where the orb will sit.
    if (lands && legs === points.length - 1 && walked <= this.guideLength) {
      const p = this.onScreen(lands);
      ctx.globalAlpha = 0.28;
      stamp(ctx, sprites.shot(this.loaded), p.x, p.y, u * 0.94);
      ctx.globalAlpha = 0.75 + 0.2 * Math.sin(this.clock * 6);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = colour;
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
    const glow = sprites.glow(flight.shot);
    if (glow) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 9; i >= 0; i--) {
        const p = whereAt(distance - i * 0.26);
        ctx.globalAlpha = 0.6 * (1 - i / 10);
        stamp(ctx, glow, p.x, p.y, u * (1.9 - i * 0.12));
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    const p = whereAt(distance);
    stamp(ctx, sprites.shot(flight.shot), p.x, p.y, u);
  }

  /** Candle flames and the warmth around the sling, over everything in the field. */
  private drawLights(): void {
    const { ctx, sprites, layout: l } = this;
    const u = l.unit;
    ctx.globalCompositeOperation = 'lighter';
    this.backdrop.candles.forEach((c, i) => {
      const flicker = 0.82 + 0.12 * Math.sin(this.clock * 9 + i * 4) + 0.06 * Math.sin(this.clock * 23 + i * 7);
      ctx.globalAlpha = Math.min(1, 0.34 * flicker * this.light);
      stamp(ctx, sprites.light.warm, c.x, c.y, u * 3.4);
      const size = c.size * Math.min(1.25, this.light) * flicker;
      if (size < c.size * 0.3) return;
      ctx.globalCompositeOperation = 'source-over';
      const lean = Math.sin(this.clock * 3.1 + i * 2) * size * 0.14;
      for (const [k, colour] of [[1, '#ff7a1c'], [0.62, '#ffe2a0']] as const) {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(c.x + lean, c.y - size * 1.9 * k);
        ctx.quadraticCurveTo(c.x + size * 0.62 * k, c.y - size * 0.45 * k, c.x, c.y);
        ctx.quadraticCurveTo(c.x - size * 0.62 * k, c.y - size * 0.45 * k, c.x + lean, c.y - size * 1.9 * k);
        ctx.fill();
      }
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
      const glow = sprites.glow(shot);
      if (glow) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = bright;
        stamp(ctx, glow, px, py, size * 2.1);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      stamp(ctx, sprites.shot(shot), px, py, size);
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
    ctx.font = font(Math.min(25, l.unit * 0.52));
    ctx.fillStyle = INK.bone;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    spaced(ctx, this.title.toUpperCase(), l.sling.x, y, 5 + easeOut(age / PACE.title) * 2);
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
