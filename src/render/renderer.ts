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
  type Boons,
  type Cell,
  type CellRef,
  type ItemKind,
  type Point,
  type RiteEffect,
  type Shot,
  type Trace,
} from '../sim/types';
import { ENEMIES } from '../data/enemies';
import { cellAt, cellKey, lowestRow, neighbours, place, type Rows } from '../sim/grid';
import { canCast } from '../sim/rites';
import { PLAIN_SLING, SNUFFED_GUIDE, TWIN_SPREAD } from '../sim/tuning';
import type { Mark } from '../world/messages';
import { showAct, type ActStage } from './acts';
import { themeOf } from './areas';
import { paintBackdrop, type Backdrop } from './backdrop-kit';
import { clamp01, diamond, easeInOut, easeOut, flame, flicker, font, lerp, linear, radial, spaced, sprite, stamp, TAU, type Ctx } from './canvas';
import { drawChoice, drawControls, drawNotes, drawVeil, emptyHand, middleOf, rectOf, type Choice, type GearView, type Hand } from './controls';
import { Effects, GRAVITY } from './effects';
import { along, lengthOf, nearestTo, pathOf, type Path } from './flight';
import { drawBossBar, drawFoe, drawFoeHealth, drawTag, foeAt, GLIDE, type FoeStage } from './foe-art';
import { Foes, type Foe } from './foes';
import { drawPitch, makeGearIcons, riteColour, type GearIcons } from './gear-icons';
import { drawHud, healthAt, motesAt, type HudView } from './hud';
import { makeIntentIcons, type IntentIcons } from './intents';
import { BOSS_BAR_HEIGHT, controlsFor, layoutFor, marksFor, WALL, type Controls, type Insets, type Layout } from './layout';
import { drawBoons, drawPouch, drawRibbons, perkName, pouchAt, ribbonAt, type Ribbon } from './marks';
import { look } from './look';
import { PACE } from './pace';
import { alpha, GLASS, INK } from './palette';
import { Gallery } from './portraits';
import { frameTook, levelChanged, LEVELS, qualityLevel } from './quality';
import { showRite, type RiteStage } from './rite-acts';
import { drawScratches } from './scratches';
import { bronze, drawSlingArt } from './slings';
import { SoftLayer } from './soft';
import { hueOf, makeSprites, type Sprites } from './sprites';
import { drawGlow, drawThing, glowReach } from './things';
import { Timeline } from './timeline';

/** Seconds by which orbs cut loose together may let go after one another. */
const FALL_STAGGER = 0.09;

interface Flight {
  shot: Shot;
  path: Path;
  since: number;
  /** Pitch was poured on it. */
  pitched: boolean;
}
/** A cell knocked off its centre and springing back. */
interface Nudge {
  dx: number;
  dy: number;
  /** How flat it is squashed on arrival. */
  squash: number;
  since: number;
}

/** Where a chamber is, for what the battle itself does not know. */
export interface Place {
  /** `AreaDef.theme`. */
  theme?: string;
  marks?: Mark[];
  /** Ids of the marks already read. */
  read?: readonly string[];
}

/** The furthest from its cell an orb is seen to spring from, in orb diameters. */
const NUDGE_MOST = 0.6;

/** How much sooner a flash is over when the player would have less of them, and the most of one there is then. */
const CALM = { fade: 3, flash: 0.5 };

const buzz = (pattern: number | number[]): void => void (look.haptics && navigator.vibrate?.(pattern));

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

const sameShot = (a: Shot | null | undefined, b: Shot | null | undefined): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const guideOf = ({ snuffed, loadout }: BattleState): number => (snuffed ? Math.min(SNUFFED_GUIDE, loadout.guideLength) : loadout.guideLength);
/** Whether each rite would come to anything, if there were charge for it. */
const worthOf = (state: BattleState): boolean[] => state.loadout.rites.map((rite, slot) => canCast({ ...state, charge: rite.cost }, slot));

export class Renderer {
  layout!: Layout;
  /** Hears every event played, once and in order, at the moment it is shown. */
  onEvent: ((event: BattleEvent) => void) | null = null;
  /** Whether to draw the end banner. Off when the UI shows its own. */
  banner = true;
  private readonly ctx: Ctx;
  private dpr = 1;
  /** What it is drawn at now: an index into `LEVELS`. */
  private level = qualityLevel();
  private lastFrame = 0;
  private readonly shadows = new SoftLayer();
  private readonly glows = new SoftLayer();
  private sprites!: Sprites;
  private backdrop!: Backdrop;
  private theme = themeOf('');
  /** Messages on the walls, and which have been read. */
  private marks: Mark[] = [];
  private readonly read = new Set<string>();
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
  /** In the air, in the order they will land. A twin throws two. */
  private flights: Flight[] = [];
  private loaded: Shot | null = null;
  private queue: Shot[] = [];
  private reload: { since: number; from: 'queue' | 'swap' | 'nowhere' } = { since: -1, from: 'queue' };
  private hud: HudView = { health: 1, maxHealth: 1, fullHealth: 1, ghost: 1, curse: 0, hollowed: false, cursePulse: 0, phials: 0, motes: 0, motePulse: 0, misses: 0, missLimit: 5, time: 0 };
  private health = 1;
  private curse = 0;
  private woundedAt = -Infinity;
  private bossSince = 0;
  /** Whether the chamber was entered with a boss in it: the field keeps its place after the boss is gone. */
  private hasBoss = false;
  private motes = 0;
  private phase: BattlePhase = 'playing';
  private phaseSince = 0;
  private title = '';
  private titleSince = -Infinity;
  private guideLength = 0;
  private guideBounces = 0;
  private sling: BattleState['loadout']['sling'] = PLAIN_SLING;

  // Gear.
  /** Where the rites and items of this chamber are to be pressed. */
  controls: Controls = { rites: [], items: [], charge: null };
  /** Set by the input. */
  hand: Hand = emptyHand();
  private choosing = { slot: -1, since: 0 };
  private gear: GearView = { rites: [], charge: 0, chargeMax: 0, bar: 0, ghost: 0, pulse: 0, castable: [], flare: [], items: { pitch: 0, cure: 0, wick: 0 }, time: 0 };
  private gearIcons!: GearIcons;
  private boons: Boons = { still: 0, ward: 0, mend: 0, pitch: 0 };
  private boonFlare: Boons = { still: 0, ward: 0, mend: 0, pitch: 0 };
  /** When the Gloam stopped, on the idle clock. */
  private stilledAt = 0;
  private hushed = false;
  private wardSince = 0;
  private ribbons: Ribbon[] = [];
  private pouchSince = -Infinity;
  /** Where the last shot came to rest. */
  private landed: CellRef | null = null;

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
    this.level = qualityLevel();
    const { density, particles } = LEVELS[this.level];
    this.dpr = Math.min(devicePixelRatio || 1, density);
    this.effects.share = particles;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.layout = layoutFor(width, height, safeInsets(), this.hasBoss, look.mirrored);
    this.sprites = makeSprites(this.layout.unit * this.dpr);
    this.gallery = new Gallery(this.layout.unit * this.dpr);
    this.icons = makeIntentIcons(32 * this.dpr);
    this.gearIcons = makeGearIcons(40 * this.dpr);
    this.placeControls();
    this.backdrop = paintBackdrop(this.theme.scene, this.layout, this.dpr);
    for (const layer of [this.shadows, this.glows]) layer.resize(width, height);
  }

  private placeControls(): void {
    const { rites, items } = this.gear;
    this.controls = controlsFor(this.layout, rites.length, (Object.keys(items) as ItemKind[]).filter((k) => items[k] > 0));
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
    return look.calm ? 0 : this.clock;
  }

  /** Shows a chamber from its current state, with its name. */
  load(state: BattleState, title: string, { theme = '', marks = [], read = [] }: Place = {}): void {
    this.time.clear();
    this.effects.clear();
    this.foes.load(state);
    this.marks = marks;
    this.read.clear();
    for (const id of read) this.read.add(id);
    const walls = themeOf(theme);
    if (this.hasBoss !== !!this.foes.boss || walls !== this.theme) {
      this.hasBoss = !!this.foes.boss;
      this.theme = walls;
      this.resize();
    }
    for (const f of this.foes.list()) this.gallery.prepare(f);
    this.nudges.clear();
    this.sprouts.clear();
    this.flights = [];
    this.guide = null;
    this.landed = null;
    this.rows = state.rows.map((row) => [...row]);
    this.loaded = state.loaded;
    this.queue = [...state.queue];
    this.reload = { since: this.clock, from: 'queue' };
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
    this.guideLength = guideOf(state);
    this.guideBounces = state.loadout.guideBounces;
    this.sling = state.loadout.sling;
    this.hand = emptyHand();
    this.boons = { ...state.boons };
    this.hushed = state.rules?.hushed === true;
    this.boonFlare = { still: 0, ward: 0, mend: 0, pitch: 0 };
    this.stilledAt = this.idle;
    this.wardSince = this.clock;
    this.ribbons = [];
    this.pouchSince = -Infinity;
    this.gear = {
      rites: state.loadout.rites,
      charge: state.charge,
      chargeMax: state.chargeMax,
      bar: state.charge,
      ghost: state.charge,
      pulse: 0,
      castable: worthOf(state),
      flare: state.loadout.rites.map(() => 0),
      items: { ...state.items },
      time: 0,
    };
    this.placeControls();
    this.phase = state.phase;
    this.phaseSince = this.clock;
    this.title = title;
    this.titleSince = this.clock;
    this.scroll = state.scroll;
    this.moveScroll(look.calm ? state.scroll : state.scroll + 9, state.scroll, PACE.intro);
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
    /** When each shot in the air gets to where it is going, and when they were thrown. */
    let arrivals: number[] = [];
    let thrown = at;
    /** A rite that is still at work as what it does is shown. */
    let spoken: RiteEffect['kind'] | null = null;
    let until = at;
    for (const [i, event] of events.entries()) {
      if (event.kind === 'end') at += PACE.beforeEnd;
      if (event.kind === 'attach') at = Math.max(at, arrivals.shift() ?? at);
      if (event.kind === 'queue') at = Math.max(at, until);
      then(() => this.onEvent?.(event));
      switch (event.kind) {
        case 'shot': {
          const second = events[i - 1]?.kind === 'shot';
          if (!second) {
            thrown = at;
            arrivals = [];
          }
          const path = this.pathOf(event.trace);
          then(() => this.launch(event.shot, path, second));
          const { through } = event.trace;
          if (through && this.sling.shot === 'needle') then(() => this.pierce(through), nearestTo(path, this.inView(through)) / PACE.shotSpeed);
          arrivals.push(Math.max(thrown + lengthOf(path) / PACE.shotSpeed, ...arrivals));
          if (events[i + 1]?.kind !== 'shot') at = arrivals[0];
          break;
        }
        case 'attach':
          then(() => this.land(event.at, event.cell));
          at += PACE.land;
          break;
        case 'pop': {
          if (events[i - 1]?.kind === 'shot') {
            // Broken by a shot that has yet to come to rest.
            then(() => this.crush(event.cells[0]));
            focus = event.cells[0];
            at += PACE.crush;
            break;
          }
          if (spoken === 'unbind') {
            spoken = null;
            const colour = event.humour ? GLASS[event.humour].core : '#ffffff';
            const [top, foot] = [this.layout.field.y, this.layout.vigilY];
            then(() => this.effects.band(top, foot, colour, PACE.sweep));
            for (const ref of event.cells) then(() => this.shatter(ref), PACE.sweep * clamp01((this.onScreen(ref).y - top) / (foot - top)));
            then(() => buzz([10, 30, 20, 30, 40]));
            focus = event.cells[event.cells.length >> 1];
            at += PACE.sweep;
            break;
          }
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
              this.effects.drop(cell, p.x, p.y, this.layout.unit, Math.random() * FALL_STAGGER);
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
            const [loaded, next] = [sameShot(event.loaded, this.loaded), sameShot(event.queue[0], this.queue[0])];
            // One given by a rite or a charm takes the place of what was there. If neither moved, only the queue has grown.
            if (!loaded || !next) this.reload = { since: this.clock, from: !this.loaded ? 'queue' : next ? 'nowhere' : 'swap' };
            this.loaded = event.loaded;
            this.queue = event.queue;
          });
          at += PACE.reload;
          break;
        case 'heal':
          then(() => this.heal(event));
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
        case 'shield':
          then(() => this.shield(event));
          at += PACE.shield;
          break;
        case 'blocked':
          then(() => this.block(event));
          at += PACE.blocked;
          break;
        case 'move':
          then(() => {
            this.foes.move(event, this.clock);
            this.setCell(event.from, event.cell);
            this.setCell(event.to, { kind: 'enemy', id: event.enemy });
            // The orb goes the other way.
            const [was, is] = [this.inView(event.to), this.inView(event.from)];
            this.nudges.set(`${event.from.row},${event.from.col}`, { dx: (was.x - is.x) * NUDGE_MOST, dy: (was.y - is.y) * NUDGE_MOST, squash: 0, since: this.clock });
          });
          at += Math.max(PACE.move, GLIDE);
          break;
        case 'blast':
          then(() => this.blast(event));
          at += PACE.blast;
          break;
        case 'trait': {
          const stage = this.actStage(event.enemy, then);
          const own = this.theme.traits?.[event.trait];
          then(() => this.foes.reseat(event, this.clock));
          at += own ? own(event, stage) : this.showTrait(event, stage);
          break;
        }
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
          if (spoken === 'lamplight') {
            // The light gets to the nearest first.
            const p = this.onScreen(event.at);
            const { sling } = this.layout;
            const reached = (Math.hypot(p.x - sling.x, p.y - sling.y) / (sling.y - this.layout.field.y)) * PACE.wash;
            then(() => this.reveal(event), Math.min(PACE.wash, reached));
            break;
          }
          then(() => this.reveal(event));
          at += PACE.reveal;
          break;
        case 'charge': {
          const from = focus;
          then(() => this.takeCharge(event, from && this.onScreen(from)));
          break;
        }
        case 'rite': {
          spoken = event.effect;
          then(() => {
            this.gear.flare[event.slot] = 1;
            buzz(18);
          });
          const start = at;
          at += showRite(event, this.riteStage(event.slot, (after, run) => this.time.at(start + after, run)));
          if (event.effect === 'lamplight') until = at + PACE.wash;
          break;
        }
        case 'perk':
          then(() => {
            this.ribbons.push({ text: perkName(event.from), since: this.clock });
            const p = ribbonAt(this.layout, this.hudFoot, this.ribbons.length - 1);
            this.effects.splinters(p.x + 30, p.y, 8, 120, 3, [INK.goldBright, '#ffffff', INK.gold], 0.2);
          });
          break;
        case 'boon':
          then(() => this.setBoon(event));
          if (event.boon === 'ward') at += event.left > 0 ? 0.12 : 0.08;
          break;
        case 'item':
          then(() => this.useItem(event));
          at += PACE.item;
          break;
        case 'loot':
          then(() => {
            const p = this.onScreen(event.at);
            this.pouchSince = this.clock;
            this.effects.spark(p, pouchAt(this.layout, this.hudFoot), 0, 'white', 0.85, 26, 90);
            this.effects.spark(p, pouchAt(this.layout, this.hudFoot), 0.05, 'gold', 0.85, 38, 90);
            this.effects.splinters(p.x, p.y, 7, this.layout.unit * 3, this.layout.unit * 0.07, ['#fff6d8', INK.goldBright], 0);
          });
          break;
        case 'end':
          then(() => {
            this.phase = event.phase;
            this.phaseSince = this.clock;
            this.guide = null;
            buzz(event.phase === 'won' ? [20, 60, 20, 60, 60] : event.phase === 'lost' ? 180 : 30);
          });
          at += PACE.end;
          break;
      }
    }
    at = Math.max(at, until);
    if (after) this.squareAt(at, after);
    this.time.busyUntil(at);
  }

  /** Copies what the sim says now, to show at `at`: by then it may have moved on. */
  private squareAt(at: number, state: BattleState): void {
    const rows = state.rows.map((row) => [...row]);
    const enemies = state.enemies.map((e) => ({ ...e }));
    const player = { ...state.player };
    const { charge, boons, items, loaded, queue, phase } = state;
    const castable = worthOf(state);
    const guideLength = guideOf(state);
    this.time.at(at, () => {
      this.rows = rows;
      this.guideLength = guideLength;
      // Once it is over nothing is loaded again.
      if (phase === 'playing') [this.loaded, this.queue] = [loaded, [...queue]];
      this.boons = { ...boons };
      Object.assign(this.gear, { charge, castable, items: { ...items } });
      this.hud.phials = player.phials;
      const living = new Set(enemies.filter((e) => e.health > 0).map((e) => e.id));
      for (const f of this.foes.list()) if (!living.has(f.id)) this.foes.remove(f.id);
      enemies.forEach((e) => this.foes.square(e));
      this.health = player.health;
      this.curse = player.curse;
      this.hud.maxHealth = player.maxHealth;
      this.hud.hollowed = player.hollowed;
    });
  }

  /** A `lob` that goes over something is seen to. */
  private pathOf(trace: Trace): Path {
    return pathOf(trace, this.sling.shot === 'lob' && trace.through !== undefined);
  }

  private launch(shot: Shot, path: Path, second: boolean): void {
    const [from, to] = path.points;
    const angle = Math.atan2(to.x - from.x, from.y - to.y);
    if (second) this.queue = this.queue.slice(1);
    else if (this.sling.shot === 'twin') this.aim = angle + TWIN_SPREAD;
    else this.aim = angle;
    // Only the first is pitched.
    this.flights.push({ shot, path, since: this.clock, pitched: !second && this.boons.pitch > 0 });
    this.loaded = null;
    this.guide = null;
    this.kick = 1;
  }

  /** A heavy shot breaks what it met. */
  private crush(at: CellRef): void {
    const u = this.layout.unit;
    const p = this.onScreen(at);
    this.shatter(at);
    this.effects.ring(p.x, p.y, u * 0.4, u * 1.7, u * 0.2, '#fff0d0', 0.36, true);
    this.effects.puff(p.x, p.y, u * 2.8, 'white', 1, 0, 0.25);
    this.effects.splinters(p.x, p.y, 18, u * 11, u * 0.17, ['#ffffff', '#c9c4ba', '#3a3836'], 0.8);
    this.shake = Math.max(this.shake, 0.75);
    this.time.hold(PACE.crushFreeze);
    buzz(35);
  }

  /** A needle goes through. */
  private pierce(at: CellRef): void {
    const u = this.layout.unit;
    const p = this.onScreen(at);
    const flight = this.flights[0];
    const from = flight && this.toScreen(along(flight.path, (this.clock - flight.since) * PACE.shotSpeed - 0.6));
    const angle = from ? Math.atan2(p.y - from.y, p.x - from.x) : -Math.PI / 2;
    const [dx, dy] = [Math.cos(angle) * u * 1.3, Math.sin(angle) * u * 1.3];
    this.effects.beam({ x: p.x - dx, y: p.y - dy }, { x: p.x + dx, y: p.y + dy }, u * 0.08, '#dfeaf6', 0.3, 0);
    this.effects.ring(p.x, p.y, u * 0.2, u * 0.85, u * 0.07, '#ffffff', 0.3);
    if (cellAt(this.rows, at)?.kind === 'enemy') this.effects.splinters(p.x, p.y, 10, u * 7, u * 0.09, ['#c4281a', '#ffffff', '#7a1410'], 0.3);
  }

  private riteStage(slot: number, then: RiteStage['then']): RiteStage {
    const { layout: l } = this;
    const rect = rectOf(this.controls, { kind: 'rite', slot });
    return {
      effects: this.effects,
      unit: l.unit,
      sling: l.sling,
      button: rect ? middleOf(rect) : l.sling,
      vigilY: l.vigilY,
      top: l.field.y,
      colour: this.gear.rites[slot] ? riteColour(this.gear.rites[slot]) : '#ffffff',
      then,
      cell: (at) => this.onScreen(at),
      foe: (id) => {
        const f = this.foes.get(id);
        return f ? foeAt(this.foeStage(), f) : null;
      },
      heave: (by) => this.eachCell((at) => this.nudges.set(`${at.row},${at.col}`, { dx: 0, dy: by, squash: 0, since: this.clock + (this.rows.length - at.row) * 0.014 })),
    };
  }

  private takeCharge(event: Extract<BattleEvent, { kind: 'charge' }>, from: Point | null): void {
    const { gear, controls, effects } = this;
    const before = gear.charge;
    gear.charge = event.charge;
    gear.chargeMax = event.max;
    gear.rites.forEach(({ cost }, slot) => {
      if (before < cost && event.charge >= cost) gear.flare[slot] = 1;
    });
    if (event.amount <= 0 || !controls.charge) return;
    gear.pulse = 1;
    const to = { x: controls.charge.x + controls.charge.w / 2, y: controls.charge.y + controls.charge.h * (1 - event.charge / event.max) };
    if (from) for (let i = 0; i < Math.min(7, 1 + event.amount / 3); i++) effects.spark(from, to, i * 0.04, 'pale', 0.5, 17, 80);
  }

  private setBoon({ boon, left }: Extract<BattleEvent, { kind: 'boon' }>): void {
    const had = this.boons[boon];
    this.boons = { ...this.boons, [boon]: left };
    this.boonFlare[boon] = 1;
    const u = this.layout.unit;
    const { sling } = this.layout;
    switch (boon) {
      case 'still': {
        if (had === 0) this.stilledAt = this.idle;
        if (left > 0) return;
        const stage = this.foeStage();
        for (const f of this.foes.list()) {
          const p = foeAt(stage, f);
          this.effects.splinters(p.x, p.y, 10, u * 4, u * 0.09, ['#ffffff', '#bfe2ff', '#7fb2dc']);
        }
        return;
      }
      case 'ward': {
        if (left > had) this.wardSince = this.clock;
        if (left >= had) return;
        const y = sling.y - u * 1.45;
        this.effects.ring(sling.x, sling.y, u * 1.55, u * 2.3, u * 0.14, '#ffe9b0', 0.5, true);
        this.effects.splinters(sling.x, y, 26, u * 9, u * 0.15, ['#ffe9b0', '#f0d596', '#ffffff']);
        this.effects.puff(sling.x, y, u * 3.2, 'gold', 1, 0, 0.35);
        buzz([20, 20, 20]);
        return;
      }
      case 'pitch': {
        if (left > 0 || !this.landed) return;
        const p = this.onScreen(this.landed);
        this.effects.ring(p.x, p.y, u * 0.4, u * 2.1, u * 0.34, '#ff9a3c', 0.45);
        this.effects.ring(p.x, p.y, u * 0.3, u * 1.4, u * 0.16, '#fff0c8', 0.35);
        this.effects.puff(p.x, p.y, u * 5, 'warm', 1, 0, 0.55);
        for (let i = 0; i < 5; i++) this.effects.puff(p.x, p.y, u * 1.5, 'ash', 0.5, u * 1.6, 0.9);
        this.effects.splinters(p.x, p.y, 26, u * 12, u * 0.15, ['#1b1213', '#ff6a1c', '#ffb347']);
        this.shake = Math.max(this.shake, 0.7);
        buzz(45);
      }
    }
  }

  private useItem({ item, left }: Extract<BattleEvent, { kind: 'item' }>): void {
    this.gear.items = { ...this.gear.items, [item]: left };
    const rect = rectOf(this.controls, { kind: 'item', item });
    const { effects } = this;
    const { sling, unit: u } = this.layout;
    const from = rect ? middleOf(rect) : sling;
    effects.ring(from.x, from.y, u * 0.5, u * 1.1, u * 0.1, INK.goldBright, 0.3);
    if (item === 'pitch') {
      for (let i = 0; i < 6; i++) effects.spark(from, sling, i * 0.02, 'warm', PACE.item - 0.06, u * 0.6, u);
      effects.splinters(from.x, from.y, 8, u * 4, u * 0.1, ['#1b1213', '#3a2a22']);
    } else if (item === 'cure') {
      const to = { x: this.layout.hud.x + 40, y: this.layout.hud.y + 34 };
      for (let i = 0; i < 9; i++) effects.spark(from, { x: to.x + i * 14, y: to.y }, i * 0.02, i % 2 ? 'green' : 'white', PACE.item, 26, 80);
    } else {
      effects.puff(from.x, from.y - 8, u * 3, 'warm', 1, 0, 0.7);
      for (let i = 0; i < 9; i++) effects.puff(from.x, from.y - 14, u * 1.1, 'ash', 0.6, u * 1.2, 1.1);
    }
    buzz(15);
  }

  private heal(event: Extract<BattleEvent, { kind: 'heal' }>): void {
    this.health = event.health;
    this.hud.phials = event.phials;
    const { layout: l, effects } = this;
    const to = healthAt(l);
    // A phial warms, a mending rite comes up from the sling, and a charm gives from its name.
    const [from, light, colour] = {
      phial: [{ x: l.phials.x + 21, y: l.phials.y + 20 }, 'warm', '#ffc27a'],
      rite: [l.sling, 'green', '#b9f09c'],
      perk: [ribbonAt(l, this.hudFoot), 'gold', '#ffe39a'],
    }[event.source] as [Point, 'warm' | 'green' | 'gold', string];
    for (let i = 0; i < 6; i++) effects.spark(from, { x: l.hud.x + 20 + i * 26, y: l.hud.y + 18 }, i * 0.03, light, 0.4, 34);
    effects.label(`+${event.amount}`, to.x, to.y, 21, colour);
  }

  private hurt(event: Extract<BattleEvent, { kind: 'hurt' }>): void {
    this.foes.hurt(event, this.clock);
    const f = this.foes.get(event.enemy);
    if (!f) return;
    if (event.source === 'drop') this.foes.drop(event.enemy);
    const u = this.layout.unit;
    // Knocked up, away from the sling, by a blow that landed on it.
    f.push = { x: 0, y: { strike: -0.16, burst: -0.2, rite: -0.2, free: -0.07, drop: -0.07, perk: -0.05 }[event.source] };
    const p = foeAt(this.foeStage(), f);
    const weak = event.weak && f.weakness ? GLASS[f.weakness] : null;
    const size = event.crit ? 34 : event.weak ? 27 : 21;
    this.effects.label(event.crit ? `${event.amount}!` : String(event.amount), p.x, p.y - f.reach.y * u * 0.2, size, event.crit ? '#ffd35c' : (weak?.sigil ?? { burst: '#ffb06a', rite: '#cfe4ff', perk: '#f0d596' }[event.source as string] ?? '#ffffff'));
    this.effects.splinters(p.x, p.y, event.crit ? 16 : 7, u * (event.crit ? 9 : 5), u * 0.09, event.crit ? ['#ffd35c', '#fff3cc', '#c9861a'] : ['#1a1218', '#6a5a5a', '#c4281a']);
    if (event.crit) this.effects.ring(p.x, p.y, u * 0.4, u * 1.5, u * 0.14, '#ffd35c', 0.32);
    if (event.source === 'burst') this.effects.splinters(p.x, p.y, 14, u * 8, u * 0.12, ['#ffb347', '#ff6a1c', '#1b1213']);
    if (event.source === 'perk') this.effects.ring(p.x, p.y, u * 0.9, u * 0.3, u * 0.08, INK.goldBright, 0.3);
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
    if (ENEMIES[f.def]?.traits?.includes('shed')) {
      // Its wax runs, and takes what was stuck to it along.
      this.effects.splinters(p.x, p.y, 40, u * 12, u * 0.2, ['#efc885', '#b98f5a', '#ff8a2c']);
      this.effects.ring(p.x, p.y, reach * 0.8, reach * 1.8, u * 0.4, '#e0a050', 0.55);
    }
    this.time.hold(PACE.freeze);
    buzz([12, 30, 35]);
  }

  /** It breaks like the glass it is made of, or closes again. */
  private shield(event: Extract<BattleEvent, { kind: 'shield' }>): void {
    this.foes.shield(event);
    const f = this.foes.get(event.enemy);
    if (!f) return;
    // One that a trait puts up has no humour of its own.
    const humour = ENEMIES[f.def]?.shield ?? 'bone';
    const u = this.layout.unit;
    const p = foeAt(this.foeStage(), f);
    const reach = Math.max(f.reach.x, f.reach.y) * u;
    const { core, glow, sigil } = GLASS[humour];
    if (event.up) {
      this.effects.ring(p.x, p.y, reach * 2, reach * 1.1, u * 0.12, core, 0.4);
      return;
    }
    this.effects.ring(p.x, p.y, reach * 1.1, reach * 1.9, u * 0.18, core, 0.5, true);
    this.effects.splinters(p.x, p.y, 34, u * 10, u * 0.18, [core, glow, sigil, '#ffffff']);
    this.effects.puff(p.x, p.y, reach * 3.4, 'white', 0.9, 0, 0.3);
    this.shake = Math.max(this.shake, 0.4);
    buzz([15, 25, 30]);
  }

  /** The blow rings off it. */
  private block(event: Extract<BattleEvent, { kind: 'blocked' }>): void {
    this.foes.block(event, this.clock);
    const f = this.foes.get(event.enemy);
    if (!f) return;
    const u = this.layout.unit;
    const p = foeAt(this.foeStage(), f);
    const reach = Math.max(f.reach.x, f.reach.y) * u;
    this.effects.label(event.by === 'shield' ? 'Shielded' : 'Hidden', p.x, p.y - f.reach.y * u * 0.2, 15, '#b9c2cc');
    if (event.by === 'shield') this.effects.splinters(p.x, p.y, 8, u * 6, u * 0.07, ['#ffffff', '#b9c2cc']);
    else this.effects.ring(p.x, p.y, reach * 1.2, reach * 0.7, u * 0.06, '#8d8798', 0.3);
  }

  private blast(event: Extract<BattleEvent, { kind: 'blast' }>): void {
    const u = this.layout.unit;
    const spots = event.cells.map((at) => this.onScreen(at));
    const p = { x: spots.reduce((sum, q) => sum + q.x, 0) / spots.length, y: spots.reduce((sum, q) => sum + q.y, 0) / spots.length };
    this.effects.ring(p.x, p.y, u * 0.4, u * 2.2, u * 0.32, '#ff9a3c', 0.45);
    this.effects.ring(p.x, p.y, u * 0.3, u * 1.5, u * 0.16, '#fff0c8', 0.35);
    this.effects.puff(p.x, p.y, u * 5.4, 'warm', 1, 0, 0.55);
    for (let i = 0; i < 5; i++) this.effects.puff(p.x, p.y, u * 1.6, 'ash', 0.5, u * 1.6, 0.9);
    this.effects.splinters(p.x, p.y, 30, u * 13, u * 0.16, ['#1b1213', '#ff6a1c', '#ffb347']);
    this.shake = Math.max(this.shake, 0.9);
    buzz([50, 20, 30]);
  }

  /** For a trait its area has not drawn: a light goes to each cell, and the cell changes as it arrives. */
  private showTrait(event: Extract<BattleEvent, { kind: 'trait' }>, stage: ActStage): number {
    const u = this.layout.unit;
    stage.then(0, () => {
      const p = stage.actor();
      this.effects.ring(p.x, p.y, u * 0.6, u * 1.7, u * 0.12, '#c88cff', 0.4);
    });
    for (const { at, cell } of event.cells) {
      stage.then(0, () => this.effects.spark(stage.actor(), stage.cell(at), 0, 'violet', PACE.trait * 0.8, u * 0.7, u * 0.8));
      stage.then(PACE.trait * 0.8, () => {
        const p = stage.cell(at);
        stage.change(at, cell, true);
        this.effects.puff(p.x, p.y, u * 1.7, 'violet', 0.8, 0, 0.45);
      });
    }
    return PACE.trait;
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
    if (event.amount < 0 || (this.hud.hollowed && !event.hollowed)) {
      // Lifted: it goes up off the bar, and gives back what it had taken.
      const { hud } = this.layout;
      for (let i = 0; i < 8; i++) this.effects.puff(hud.x + 30 + i * 18, hud.y + 36, 34, i % 2 ? 'violet' : 'white', 0.8, 26, 0.7);
      this.hud.hollowed = event.hollowed;
      if (!event.hollowed) this.hud.maxHealth = this.hud.fullHealth;
      return;
    }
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
      if (this.flights.length > 0) this.shake = Math.max(this.shake, 0.4);
      return;
    }
    if (was?.kind === 'stone' || (was?.kind === 'orb' && was.mod === 'cursed')) {
      // The shell comes away, or the curse does.
      const stone = was.kind === 'stone';
      this.effects.splinters(p.x, p.y, 16, u * 6, u * 0.14, stone ? ['#bdb6aa', '#77716a', '#48443f'] : ['#c88cff', '#7a3fc0', '#ffffff']);
      this.effects.puff(p.x, p.y, u * 1.9, 'white', 0.9, 0, 0.35);
      this.nudges.set(`${event.at.row},${event.at.col}`, { dx: 0, dy: 0, squash: 0.26, since: this.clock });
      return;
    }
    for (let i = 0; i < 5; i++) this.effects.puff(p.x, p.y, u * 1.2, 'ash', 0.6, u * 1.3, 0.6);
  }

  private collect(event: Extract<BattleEvent, { kind: 'collect' }>): void {
    const p = this.onScreen(event.from);
    const own = event.relic === 'remnant';
    const { phials } = this.layout;
    const to = event.relic === 'phial' ? { x: phials.x + 21, y: phials.y + phials.h / 2 } : motesAt(this.layout);
    for (let i = 0; i < (own ? 16 : 7); i++) this.effects.spark(p, to, i * 0.035, own ? 'pale' : 'gold', 0.8, own ? 30 : 20, 110);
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

  /** Seconds, as played back, for what is falling to come down past the vigil line, where it goes out of sight: half of it has by then. */
  landsIn({ cells }: Extract<BattleEvent, { kind: 'fall' }>): number {
    const drops = cells.map(({ at }) => VIGIL_ROW * ROW_PITCH - this.inView(at).y).sort((a, b) => a - b);
    return (FALL_STAGGER / 2 + Math.sqrt((2 * Math.max(0.5, drops[drops.length >> 1] ?? 0)) / GRAVITY)) / look.pace;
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

  /** Advances playback by `dt` seconds and draws. What is played back may go faster; waiting for the player does not. */
  frame(dt: number): void {
    const now = performance.now();
    frameTook(now - this.lastFrame);
    this.lastFrame = now;
    // Everything is painted again for it, which takes a moment: not while something is in the air.
    if (this.level !== qualityLevel() && !this.busy) this.refine();
    this.ease(this.time.advance(this.busy ? dt * look.pace : dt));
    this.draw();
  }

  /** Changes how finely everything is drawn. */
  private refine(): void {
    this.resize();
    for (const f of this.foes.list()) this.gallery.prepare(f);
    levelChanged();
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
    const fade = look.calm ? CALM.fade : 1;
    this.flash *= Math.exp(-3.4 * fade * dt);
    this.curseFlash *= Math.exp(-2.6 * fade * dt);
    this.gloom *= Math.exp(-1.9 * fade * dt);
    const { gear } = this;
    gear.time += dt;
    gear.bar = lerp(gear.bar, gear.charge, toward(gear.charge < gear.bar ? 22 : 9));
    gear.ghost = gear.ghost < gear.bar ? gear.bar : lerp(gear.ghost, gear.bar, toward(4));
    gear.pulse *= Math.exp(-3.5 * dt);
    gear.flare = gear.flare.map((f) => f * Math.exp(-3 * dt));
    for (const boon of Object.keys(this.boonFlare) as Array<keyof Boons>) this.boonFlare[boon] *= Math.exp(-3 * dt);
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
    const stop = this.flights.shift()?.path.points.at(-1) ?? rest;
    this.landed = at;
    // One that breaks its way in stops well short of where it sits.
    const far = Math.min(1, NUDGE_MOST / (Math.hypot(stop.x - rest.x, stop.y - rest.y) || 1));
    this.nudges.set(`${at.row},${at.col}`, { dx: (stop.x - rest.x) * far, dy: (stop.y - rest.y) * far, squash: 0.24, since: this.clock });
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
    this.drawMarks();

    ctx.save();
    if (this.shake > 0.02 && !look.calm) {
      ctx.translate(Math.sin(this.clock * 71) * this.shake * 4, Math.cos(this.clock * 83) * this.shake * 5);
    }
    this.drawCeiling();
    this.drawVigilLine();
    this.drawClot();
    this.drawFoes();
    this.drawGuide();
    this.drawFlights();
    this.effects.draw(ctx, this.sprites, l.unit, l.vigilY - l.unit);
    ctx.restore();

    this.drawLights();
    this.drawSling();
    this.drawWard();
    const gearStage = { ctx, l, controls: this.controls, gear: this.gear, hand: this.hand, icons: this.gearIcons, sprites: this.sprites };
    drawControls(gearStage);
    this.effects.drawAmbient(ctx, this.sprites, Math.min(1, this.light), this.theme.accents.air);
    for (const [image, strength] of [[VIGNETTES.blood, this.flash], [VIGNETTES.curse, this.curseFlash * 0.75]] as const) {
      if (strength < 0.02) continue;
      ctx.globalAlpha = Math.min(look.calm ? CALM.flash : 1, strength);
      ctx.drawImage(image, 0, 0, l.width, l.height);
      ctx.globalAlpha = 1;
    }
    const { boss } = this.foes;
    if (boss && l.bossBarY !== null) drawBossBar(this.foeStage(), boss, l.field.x + 14, l.bossBarY, COLS * l.unit - 28, clamp01((this.clock - this.bossSince - 0.4) / 0.7));
    drawHud(ctx, l, this.hud, this.sprites);
    drawBoons(ctx, l, this.gearIcons, this.boons, this.boonFlare, this.sprites);
    this.ribbons = drawRibbons(ctx, l, this.hudFoot, this.ribbons, this.clock);
    drawPouch(ctx, l, this.hudFoot, this.pouchSince, this.clock, this.sprites);
    this.effects.drawAbove(ctx, this.sprites);
    this.drawTitle();
    const { choice } = this.hand;
    if (choice && this.phase === 'playing') {
      if (this.choosing.slot !== choice.slot) this.choosing = { slot: choice.slot, since: this.clock };
      drawVeil(gearStage, choice, (this.clock - this.choosing.since) / 0.18);
      this.drawTargets(choice);
      drawChoice(gearStage, choice);
    } else this.choosing.slot = -1;
    if (this.phase === 'playing') drawNotes(gearStage);
    if (this.phase === 'retreated') {
      ctx.fillStyle = `rgba(4,3,5,${easeInOut((this.clock - this.phaseSince) / (PACE.end * 0.9))})`;
      ctx.fillRect(0, 0, l.width, l.height);
    }
    if (this.banner && (this.phase === 'won' || this.phase === 'lost')) this.drawBanner();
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
      ctx.globalAlpha = strength * (0.75 + 0.2 * Math.sin(this.idle * 0.4 + i * 2));
      const shift = (((this.idle * speed) % width) + width) % width;
      for (let x = shift - width; x < l.width; x += width) ctx.drawImage(fog, x, y, width, height);
    });
    ctx.restore();
  }

  private drawMarks(): void {
    const { ctx, sprites, marks } = this;
    marksFor(this.layout, marks).forEach((rect, i) => drawScratches(ctx, rect, marks[i], this.read.has(marks[i].id), this.idle, Math.min(1, this.light), sprites));
  }

  /** The message at a point on the screen, unless something hangs in front of it. */
  markAt(x: number, y: number): Mark | null {
    const i = marksFor(this.layout, this.marks).findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (i < 0) return null;
    const { x: vx, y: vy } = this.toField(x, y);
    let isCovered = false;
    this.eachCell((at) => {
      const p = this.inView(at);
      if (Math.hypot(p.x - vx, p.y - vy) < 0.5) isCovered = true;
    });
    return isCovered ? null : this.marks[i];
  }

  /** It is only a scratch once it has been read. The chamber's name makes way for it. */
  markRead(id: string): void {
    this.titleSince = -Infinity;
    this.read.add(id);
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
    const colour = danger > 0 ? '#ff7a50' : this.theme.accents.line;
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
        const guise = cell.kind === 'enemy' ? this.foes.guise(this.foes.get(cell.id)) : null;
        cells.push({ cell: guise ?? cell, x: p.x, y: p.y, row, col });
      }
    }
    // One dark mass behind, then its light, then the glass.
    const [shadows, glows] = [this.shadows.begin(), this.glows.begin('lighter')];
    /** The highest and the lowest of them, and how far the light of any reaches. */
    let [top, foot, reach] = [Infinity, -Infinity, 0];
    for (const c of cells) {
      stamp(shadows, sprites.shadow, c.x, c.y + u * 0.13, u * 1.75);
      const strength = (0.42 + 0.12 * Math.sin(this.idle * 1.3 + c.row * 1.7 + c.col * 2.3)) * Math.min(1, this.light);
      drawGlow(glows, sprites, c.cell, c.x, c.y, u * 1.9, strength, this.idle);
      top = Math.min(top, c.y);
      foot = Math.max(foot, c.y);
      reach = Math.max(reach, glowReach(c.cell) * 1.9);
    }
    const [left, right] = [l.field.x, l.field.x + COLS * u];
    this.shadows.lay(ctx, left - u * 0.4, top - u * 0.75, right + u * 0.4, foot + u * 1.02);
    ctx.globalCompositeOperation = 'lighter';
    this.glows.lay(ctx, left - u * (reach - 0.5), top - u * reach, right + u * (reach - 0.5), foot + u * reach);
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

  /** Where an aimed rite's target is to be touched. A Gloam above the view answers for its tag, which waits at the top. */
  targetAt(at: CellRef): Point {
    const p = this.onScreen(at);
    const isFoe = cellAt(this.rows, at)?.kind === 'enemy';
    return isFoe ? { x: p.x, y: Math.max(p.y, this.hudFoot + 24) } : p;
  }

  /** Lights what an aimed rite may be aimed at, over the dark, and brightest what the finger is on. */
  private drawTargets(choice: Choice): void {
    const { ctx, sprites, idle } = this;
    const u = this.layout.unit;
    const reached = this.reachOf(choice);
    const beat = 0.5 + 0.5 * Math.sin(this.gear.time * 6);
    const foes = new Set<number>();
    for (const at of choice.cells) {
      const cell = cellAt(this.rows, at);
      if (!cell) continue;
      if (cell.kind === 'enemy') {
        foes.add(cell.id);
        continue;
      }
      const p = this.onScreen(at);
      if (p.y < this.layout.hud.y + this.layout.hud.h - u * 0.2) continue;
      const on = reached.has(cellKey(at));
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, sprites, cell, p.x, p.y, u * (on ? 2.9 : 2), on ? 1 : 0.6 + 0.25 * beat, idle);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = choice.focus !== null && !on ? 0.55 : 1;
      drawThing(ctx, sprites, cell, p.x, p.y, u * (on ? 1.05 : 1), idle);
      ctx.globalAlpha = on ? 1 : 0.35 + 0.35 * beat;
      ctx.lineWidth = on ? 3 : 1.6;
      ctx.strokeStyle = on ? '#ffffff' : INK.goldBright;
      ctx.beginPath();
      ctx.arc(p.x, p.y, u * 0.5, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const stage = this.foeStage();
    for (const id of foes) {
      const f = this.foes.get(id);
      if (!f) continue;
      const on = f.cells.some((c) => reached.has(cellKey(c)));
      const p = foeAt(stage, f);
      const reach = Math.max(f.reach.x, f.reach.y) * u;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = on ? 1 : 0.45 + 0.3 * beat;
      stamp(ctx, sprites.light.white, p.x, p.y, reach * (on ? 4.6 : 3.8));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      drawFoe(stage, f, true);
      drawTag(stage, f, this.foes.parryable(id), this.hudFoot);
    }
  }

  /** What a rite would act on where the finger is now, as far as the player can know it. */
  private reachOf({ slot, focus, cells }: Choice): Set<number> {
    if (focus === null) return new Set();
    const seen = (at: CellRef): Cell | null => cellAt(this.rows, at);
    const humourAt = (cell: Cell | null) => (cell?.kind === 'orb' && cell.mod !== 'fog' ? cell.humour : null);
    if (typeof focus === 'string') return new Set(cells.filter((at) => humourAt(seen(at)) === focus).map(cellKey));
    const on = seen(focus);
    if (on?.kind === 'enemy') return new Set(cells.filter((at) => (seen(at) as typeof on | null)?.id === on.id).map(cellKey));
    const near = new Set([focus, ...neighbours(focus)].map(cellKey));
    if (this.gear.rites[slot].effect.kind === 'absolve') return new Set(cells.map(cellKey).filter((k) => near.has(k)));
    const humour = humourAt(on);
    return new Set([focus, ...cells.filter((at) => humour !== null && humourAt(seen(at)) === humour)].map(cellKey));
  }

  private foeStage(): FoeStage {
    const { ctx, clock, sprites, gallery, icons } = this;
    const stilled = this.boons.still > 0;
    const idle = stilled ? this.stilledAt : this.idle;
    return {
      ctx,
      unit: this.layout.unit,
      clock,
      idle,
      calm: look.calm,
      light: Math.min(1, this.light),
      sprites,
      gallery,
      icons,
      stilled,
      hushed: this.hushed,
      place: (p) => this.toScreen({ x: p.x, y: p.y - this.scroll * ROW_PITCH }),
    };
  }

  /** The lowest point the HUD covers, boss bar and all. */
  private get hudFoot(): number {
    const { hud, bossBarY } = this.layout;
    return this.foes.boss && bossBarY !== null ? bossBarY + BOSS_BAR_HEIGHT : hud.y + hud.h;
  }

  /** The Gloam, the dark over them, then their tags and health where nothing hides them. */
  private drawFoes(): void {
    const stage = this.foeStage();
    const seen: Foe[] = [];
    const foes = this.foes.list().filter((f) => !this.foes.guise(f));
    for (const f of foes) {
      const p = foeAt(stage, f);
      if (p.y > -f.reach.y * stage.unit * 1.5) seen.push(f);
    }
    const playing = this.phase === 'playing';
    for (const f of seen) drawFoe(stage, f, playing && this.foes.parryable(f.id));
    this.drawShade();
    if (!playing) return;
    for (const f of seen) if (f !== this.foes.boss) drawFoeHealth(stage, f, this.hudFoot);
    for (const f of foes) {
      drawTag(stage, f, this.foes.parryable(f.id), this.hudFoot);
    }
  }

  private drawGuide(): void {
    const { guide, loaded } = this;
    if (!guide || !loaded || this.busy || this.hand.choice) return;
    this.drawWay(guide, loaded, this.boons.pitch > 0);
    const [next] = this.queue;
    if (guide.second && next) this.drawWay(guide.second, next, false);
    this.ctx.globalAlpha = 1;
  }

  /** The way one shot would go, as far as the guide sees, and what it would do at the end of it. */
  private drawWay(trace: Trace, shot: Shot, pitched: boolean): void {
    const { ctx, sprites } = this;
    const u = this.layout.unit;
    const { points, lands, through, drives } = trace;
    const path = this.pathOf(trace);
    const colour = hueOf(shot)?.sigil ?? INK.bone;
    const { sight } = this.foes;
    const guideLength = Math.min(this.guideLength, sight);
    const legs = Math.min(points.length - 1, sight < Infinity ? 1 : this.guideBounces + 1);
    const seen = Math.min(path.marks[legs], guideLength);
    const gap = 0.42;
    // The first dots would sit under the sling.
    for (let d = gap - ((this.clock * 1.6) % gap); d < seen; d += gap) {
      if (d < 1.1) continue;
      const at = along(path, d);
      const fade = 1 - (d / guideLength) ** 3;
      const p = this.toScreen(at);
      if (path.arced) {
        // Its shadow keeps to the wall.
        const under = this.toScreen(along({ ...path, arced: false }, d));
        ctx.globalAlpha = 0.5 * fade;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(under.x, under.y, u * 0.07, u * 0.045, 0, 0, TAU);
        ctx.fill();
      }
      const near = 1 + at.lift * 0.9;
      ctx.globalAlpha = 0.25 + 0.7 * fade;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, u * (0.045 + 0.04 * fade) * near, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, sprites, shot, p.x, p.y, u * 0.55 * near, (0.25 + 0.7 * fade) * 0.45, this.idle);
      ctx.globalCompositeOperation = 'source-over';
    }
    const whole = lengthOf(path) <= seen + 1e-9;
    if (lands && whole) this.drawLanding(lands, shot, colour, pitched || shot.kind === 'ember', through);
    if (drives && whole) this.drawThrough(path, drives, true);
    if (through && nearestTo(path, this.inView(through)) <= seen + 1e-9) this.drawThrough(path, through);
  }

  private drawLanding(lands: CellRef, shot: Shot, colour: string, bursts: boolean, through?: CellRef): void {
    const { ctx, sprites } = this;
    const u = this.layout.unit;
    const p = this.onScreen(lands);
    // What a needle goes through is struck as well.
    const parry = [...neighbours(lands), ...(through ? [through] : [])].some((n) => {
      const cell = cellAt(this.rows, n);
      return cell?.kind === 'enemy' && this.foes.parryable(cell.id) && this.boons.still === 0;
    });
    if (parry) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.idle * 9);
      stamp(ctx, sprites.light.warm, p.x, p.y, u * 2.5);
      stamp(ctx, sprites.light.white, p.x, p.y, u * 1.5);
      ctx.globalCompositeOperation = 'source-over';
    }
    const taken = cellAt(this.rows, lands) !== null;
    if (taken) {
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = '#050407';
      ctx.beginPath();
      ctx.arc(p.x, p.y, u * 0.49, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = parry ? 0.75 : taken ? 0.5 : 0.28;
    drawThing(ctx, sprites, shot, p.x, p.y, u * (taken ? 0.7 : 0.94), this.idle);
    ctx.globalAlpha = parry ? 1 : 0.75 + 0.2 * Math.sin(this.clock * 6);
    ctx.lineWidth = parry ? 3 : 1.5;
    ctx.strokeStyle = parry ? '#fff0c4' : colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, u * 0.45, 0, TAU);
    ctx.stroke();
    if (bursts) {
      // How far it will burst.
      ctx.setLineDash([u * 0.16, u * 0.12]);
      ctx.lineDashOffset = -this.idle * u * 0.5;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ff9a4a';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, u * 1.46, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /** Marks what the shot does more to than touch: cracks over what it breaks, a line through what it pierces or into what it is driven into, a hoop over what it clears. */
  private drawThrough(path: Path, at: CellRef, driven = false): void {
    const { ctx } = this;
    const u = this.layout.unit;
    const p = this.onScreen(at);
    const strokes = (draw: () => void): void => {
      for (const [width, colour] of [[u * 0.13, 'rgba(10,6,8,0.9)'], [u * 0.055, '#ffffff']] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        draw();
        ctx.stroke();
      }
    };
    ctx.save();
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.idle * 7);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.translate(p.x, p.y);
    switch (this.sling.shot) {
      case 'shatter':
        strokes(() => {
          // From where the shot comes in, out to every side.
          for (const crack of [[0.04, 0.2, 0.2, 0.06, 0.5, 0.16], [-0.06, 0.2, -0.22, 0.02, -0.5, 0.1], [0.02, 0.16, -0.08, -0.12, 0.06, -0.26, -0.04, -0.52], [0.2, 0.06, 0.24, -0.2, 0.4, -0.32], [-0.22, 0.02, -0.26, -0.2, -0.42, -0.3], [0, 0.18, 0.02, 0.5]]) {
            for (let i = 0; i < crack.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, crack[i] * u, crack[i + 1] * u);
          }
        });
        break;
      case 'needle': {
        const d = nearestTo(path, this.inView(at));
        const [a, b] = [along(path, d - 0.3), along(path, d + 0.3)];
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        if (driven) {
          // It stops in the middle, and the wound spreads from there.
          strokes(() => {
            ctx.moveTo(-u * 0.7, 0);
            ctx.lineTo(0, 0);
            for (const turn of [-1.9, -0.95, 0, 0.95, 1.9]) {
              ctx.moveTo(Math.cos(turn) * u * 0.18, Math.sin(turn) * u * 0.18);
              ctx.lineTo(Math.cos(turn) * u * 0.42, Math.sin(turn) * u * 0.42);
            }
          });
          break;
        }
        strokes(() => {
          ctx.moveTo(-u * 0.7, 0);
          ctx.lineTo(u * 0.72, 0);
          ctx.moveTo(u * 0.52, -u * 0.14);
          ctx.lineTo(u * 0.72, 0);
          ctx.lineTo(u * 0.52, u * 0.14);
          ctx.moveTo(-u * 0.1, -u * 0.46);
          ctx.arc(0, 0, u * 0.47, -1.78, -1.36);
          ctx.moveTo(-u * 0.1, u * 0.46);
          ctx.arc(0, 0, u * 0.47, 1.78, 1.36, true);
        });
        break;
      }
      case 'lob':
        strokes(() => {
          ctx.moveTo(-u * 0.46, 0);
          ctx.arc(0, 0, u * 0.46, Math.PI, 0);
        });
        break;
    }
    ctx.restore();
  }

  private drawFlights(): void {
    const { ctx, sprites } = this;
    const u = this.layout.unit;
    const { shot: how } = this.sling;
    for (const { shot, path, since, pitched } of this.flights) {
      const distance = (this.clock - since) * PACE.shotSpeed;
      const whereAt = (d: number): Point & { near: number } => {
        const at = along(path, d);
        return { ...this.toScreen(at), near: 1 + at.lift * 0.45 };
      };
      if (path.arced) {
        const under = this.toScreen(along({ ...path, arced: false }, distance));
        ctx.globalAlpha = 0.8;
        stamp(ctx, sprites.shadow, under.x, under.y + u * 0.2, u * 1.1);
      }
      ctx.globalCompositeOperation = 'lighter';
      // A needle draws a longer, thinner line behind it than the others.
      const [step, thin] = how === 'needle' ? [0.42, 0.6] : [0.26, 1];
      for (let i = 9; i >= 0; i--) {
        const p = whereAt(distance - i * step);
        drawGlow(ctx, sprites, shot, p.x, p.y, u * (1.9 - i * 0.12) * (i > 0 ? thin : 1) * p.near, 0.6 * (1 - i / 10), this.idle);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      const p = whereAt(distance);
      drawThing(ctx, sprites, shot, p.x, p.y, u * p.near, this.idle);
      if (pitched) drawPitch(ctx, p.x, p.y, u * p.near, this.idle);
      if (how === 'shatter') {
        ctx.lineWidth = u * 0.09;
        ctx.strokeStyle = INK.goldBright;
        ctx.beginPath();
        ctx.arc(p.x, p.y, u * 0.52, 0, TAU);
        ctx.stroke();
      }
    }
  }

  /** A shield of light over the sling, for as long as a strike would break on it. */
  private drawWard(): void {
    if (this.boons.ward <= 0) return;
    const { ctx, layout: l } = this;
    const u = l.unit;
    const shown = easeOut((this.clock - this.wardSince) / 0.4);
    const half = 0.78 * shown;
    const beat = 0.85 + 0.15 * Math.sin(this.idle * 2.4);
    ctx.save();
    ctx.translate(l.sling.x, l.sling.y);
    ctx.rotate(-Math.PI / 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, 0, 0, u * 1.62, [
      [0.6, 'rgba(255,214,130,0)'],
      [0.93, `rgba(255,214,130,${0.34 * beat})`],
      [1, 'rgba(255,240,200,0.05)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, u * 1.62, -half, half);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    for (const [r, width, a] of [[1.56, 0.075, 0.95], [1.4, 0.025, 0.6]]) {
      ctx.lineWidth = u * width;
      ctx.strokeStyle = `rgba(255,229,165,${a * beat * shown})`;
      ctx.beginPath();
      ctx.arc(0, 0, u * r, -half, half);
      ctx.stroke();
    }
    for (const k of [-0.7, 0, 0.7]) {
      diamond(ctx, Math.cos(half * k) * u * 1.56, Math.sin(half * k) * u * 1.56, u * (k === 0 ? 0.13 : 0.08));
      ctx.fillStyle = `rgba(255,244,214,${shown})`;
      ctx.fill();
    }
    ctx.restore();
  }

  /** Candle flames and the warmth around the sling, over everything in the field. */
  private drawLights(): void {
    const { ctx, sprites, layout: l } = this;
    const u = l.unit;
    ctx.globalCompositeOperation = 'lighter';
    this.backdrop.candles.forEach((c, i) => {
      // Put out where the rites stand in front.
      if (this.controls.rites.some((r) => c.x > r.x - 4 && c.x < r.x + r.w + 4)) return;
      const burn = flicker(this.idle, i);
      ctx.globalAlpha = Math.min(1, 0.34 * burn * this.light);
      stamp(ctx, sprites.light.warm, c.x, c.y, u * 3.4);
      const size = c.size * Math.min(1.25, this.light) * burn;
      if (size < c.size * 0.3) return;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.95;
      flame(ctx, c.x, c.y, size, Math.sin(this.idle * 3.1 + i * 2) * size * 0.14, ...(c.colours ?? []));
      ctx.globalCompositeOperation = 'lighter';
    });
    ctx.globalAlpha = 0.5 * Math.min(1, this.light) * (0.92 + 0.08 * Math.sin(this.clock * 7));
    stamp(ctx, sprites.light.warm, l.sling.x, l.sling.y + u * 0.3, u * 4.6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawSling(): void {
    const { ctx, layout: l, sprites } = this;
    const u = l.unit;
    const { x, y } = l.sling;
    const moved = easeOut((this.clock - this.reload.since) / PACE.reload);
    const socket = l.next[0];

    // The rail the next orbs wait on.
    const side = l.mirrored ? -1 : 1;
    const shown = this.queue.slice(0, l.next.length);
    const last = l.next[Math.max(0, shown.length - 1)];
    ctx.lineWidth = u * 0.07;
    ctx.strokeStyle = INK.goldDark;
    ctx.beginPath();
    ctx.moveTo(x - side * u * 0.6, y + u * 0.55);
    ctx.quadraticCurveTo(x - side * u * 1.4, y + u * 1.02, last.x, last.y + (u * last.scale) / 2 + 3);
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
      ctx.strokeStyle = bronze(ctx, r);
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, TAU);
      ctx.stroke();
      ctx.restore();
    });

    ctx.save();
    ctx.translate(x, y);
    drawSlingArt(ctx, this.sling, u, this.shownAim, this.kick);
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
      if (i === 0 && this.reload.from === 'swap') orb(shot, lerp(x, s.x, moved), lerp(y, s.y, moved), u * lerp(1, s.scale, moved), 0.4);
      else {
        const from = l.next[i + 1] ?? { x: s.x - side * u * 0.4, y: s.y, scale: 0 };
        const t = this.reload.from === 'nowhere' ? 1 : moved;
        orb(shot, lerp(from.x, s.x, t), lerp(from.y, s.y, t), u * lerp(from.scale, s.scale, t), 0.4);
      }
    });
    if (this.loaded) {
      const pulse = 0.75 + 0.15 * Math.sin(this.clock * 2.6);
      const gift = this.reload.from === 'nowhere';
      const [px, py] = gift ? [x, y] : [lerp(socket.x, x, moved), lerp(socket.y, y, moved)];
      const size = u * lerp(gift ? 0.3 : socket.scale, 1, moved);
      orb(this.loaded, px, py, size, pulse);
      if (this.boons.pitch > 0) drawPitch(ctx, px, py, size, this.idle);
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
