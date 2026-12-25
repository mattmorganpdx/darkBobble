// Short-lived things: shards, freed souls, falling orbs, sparks, tendrils, drifting embers and numbers. Positions are
// CSS pixels. Everything comes from capped pools.
import type { Cell, Point } from '../sim/types';
import { clamp01, easeOut, font, lerp, linear, stamp, TAU, type Ctx } from './canvas';
import { alpha, INK, type Glass } from './palette';
import { Pool } from './pool';
import type { LightName, Sprites } from './sprites';
import { drawThing } from './things';

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  /** Share of gravity it feels. */
  weight: number;
  age: number;
  life: number;
  colour: string;
}
interface Ring {
  x: number;
  y: number;
  /** Radius at the start and the end. */
  from: number;
  to: number;
  width: number;
  /** Broken into pieces. */
  cracked: boolean;
  age: number;
  life: number;
  colour: string;
}
interface Wisp {
  x: number;
  y: number;
  sway: number;
  rise: number;
  size: number;
  age: number;
  life: number;
}
interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  strength: number;
  light: LightName;
  age: number;
  life: number;
}
interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  cell: Cell;
  age: number;
  life: number;
}
/** A light that flies from one place to another. */
interface Spark {
  from: Point;
  to: Point;
  bend: number;
  size: number;
  light: LightName;
  age: number;
  life: number;
}
/** A dark limb thrown from an enemy at something. */
interface Lash {
  from: Point;
  to: Point;
  bend: number;
  width: number;
  colour: string;
  age: number;
  life: number;
}
/** Three gashes, where a blow lands. */
interface Gash {
  x: number;
  y: number;
  size: number;
  age: number;
  life: number;
}
/** Lightning from one place to another. */
interface Beam {
  from: Point;
  to: Point;
  width: number;
  /** How far it strays from the straight, as a share of its length. */
  stray: number;
  colour: string;
  age: number;
  life: number;
}
/** A line of light across the field that travels from one height to another. */
interface Band {
  from: number;
  to: number;
  colour: string;
  age: number;
  life: number;
}
interface Label {
  text: string;
  x: number;
  y: number;
  size: number;
  colour: string;
  age: number;
  life: number;
}
interface Ember {
  x: number;
  y: number;
  vy: number;
  phase: number;
  size: number;
}

/** Orb diameters a second, each second. */
export const GRAVITY = 30;
const LABEL_LIFE = 1.1;
/** Where along its life a lash reaches its mark. */
export const LASH_LIFE = 0.42;
export const LASH_REACH = 0.16;

/** Cosmetic only, so ordinary randomness is fine here. */
const spread = (n: number): number => (Math.random() - 0.5) * 2 * n;
const origin = (): Point => ({ x: 0, y: 0 });

/** On a curve from one point to another, bowed sideways by `bend`. */
function bowed(from: Point, to: Point, bend: number, t: number): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const long = Math.hypot(dx, dy) || 1;
  const off = bend * Math.sin(t * Math.PI);
  return { x: from.x + dx * t - (dy / long) * off, y: from.y + dy * t + (dx / long) * off };
}

/** Drifting on the air. */
const EMBERS = 22;

export class Effects {
  /** Of the splinters and the drifting embers, how many are to be seen: 1 for all. */
  share = 1;
  private readonly shards = new Pool<Shard>(280, () => ({ x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, size: 0, weight: 0, age: 0, life: 0, colour: '' }));
  private readonly rings = new Pool<Ring>(48, () => ({ x: 0, y: 0, from: 0, to: 0, width: 0, cracked: false, age: 0, life: 0, colour: '' }));
  private readonly wisps = new Pool<Wisp>(48, () => ({ x: 0, y: 0, sway: 0, rise: 0, size: 0, age: 0, life: 0 }));
  private readonly puffs = new Pool<Puff>(90, () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 0, strength: 0, light: 'ash', age: 0, life: 0 }));
  private readonly bodies = new Pool<Body>(110, () => ({ x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, cell: { kind: 'stone' }, age: 0, life: 0 }));
  private readonly sparks = new Pool<Spark>(90, () => ({ from: origin(), to: origin(), bend: 0, size: 0, light: 'gold', age: 0, life: 0 }));
  private readonly lashes = new Pool<Lash>(12, () => ({ from: origin(), to: origin(), bend: 0, width: 0, colour: '', age: 0, life: 0 }));
  private readonly gashes = new Pool<Gash>(4, () => ({ x: 0, y: 0, size: 0, age: 0, life: 0 }));
  private readonly beams = new Pool<Beam>(4, () => ({ from: origin(), to: origin(), width: 0, stray: 0, colour: '', age: 0, life: 0 }));
  private readonly bands = new Pool<Band>(8, () => ({ from: 0, to: 0, colour: '', age: 0, life: 0 }));
  private readonly labels = new Pool<Label>(16, () => ({ text: '', x: 0, y: 0, size: 0, colour: '', age: 0, life: 0 }));
  private readonly embers: Ember[] = [];

  clear(): void {
    for (const pool of [this.shards, this.rings, this.wisps, this.puffs, this.bodies, this.sparks, this.lashes, this.gashes, this.beams, this.bands, this.labels]) pool.clear();
  }

  /** Splinters thrown out from a point. `speed` is pixels a second at most. */
  splinters(x: number, y: number, count: number, speed: number, size: number, colours: string[], weight = 0.5): void {
    for (let i = 0; i < count * this.share; i++) {
      const s = this.shards.take(0.35 + Math.random() * 0.4);
      const a = Math.random() * TAU;
      const v = speed * (0.25 + 0.75 * Math.random());
      s.x = x + Math.cos(a) * size;
      s.y = y + Math.sin(a) * size;
      s.vx = Math.cos(a) * v;
      s.vy = Math.sin(a) * v - speed * 0.25 * weight;
      s.turn = a;
      s.spin = spread(14);
      s.size = size * (0.4 + Math.random());
      s.weight = weight;
      s.colour = colours[i % colours.length];
    }
  }

  ring(x: number, y: number, from: number, to: number, width: number, colour: string, life = 0.35, cracked = false): void {
    const r = this.rings.take(life);
    Object.assign(r, { x, y, from, to, width, colour, cracked });
  }

  /** An orb goes free. */
  burst(x: number, y: number, unit: number, glass: Glass | null): void {
    this.splinters(x, y, 11, unit * 6.5, unit * 0.13, glass ? [glass.core, glass.glow, glass.sigil] : ['#77716a', '#48443f', '#2c2a28']);
    if (!glass) return;
    this.ring(x, y, unit * 0.35, unit * 0.9, unit * 0.12, glass.core, 0.32);
    this.puff(x, y, unit * 1.5, 'white', 0.9, 0, 0.24);
    const w = this.wisps.take(1.1 + Math.random() * 0.5);
    w.x = x;
    w.y = y;
    w.sway = Math.random() * TAU;
    w.rise = unit * (1.6 + Math.random());
    w.size = unit * 0.42;
  }

  dust(x: number, y: number, unit: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const s = this.shards.take(0.6 + Math.random() * 0.5);
      Object.assign(s, { x: x + spread(unit * 4), y, vx: spread(unit * 0.4), vy: unit * Math.random(), turn: 0, spin: spread(4), size: unit * (0.02 + Math.random() * 0.05), weight: 0.5, colour: '#8a8174' });
    }
  }

  /** A soft cloud that swells and thins out. */
  puff(x: number, y: number, size: number, light: LightName, strength = 0.6, drift = 0, life = 0.6): void {
    const p = this.puffs.take(life);
    p.x = x + spread(drift * 0.4);
    p.y = y + spread(drift * 0.4);
    p.vx = spread(drift);
    p.vy = spread(drift) - drift * 0.4;
    p.size = size;
    p.light = light;
    p.strength = strength;
  }

  drop(cell: Cell, x: number, y: number, unit: number, wait: number): void {
    const b = this.bodies.take(1.4, wait);
    b.cell = cell;
    b.x = x;
    b.y = y;
    b.vx = spread(unit * 0.7);
    b.vy = 0;
    b.turn = 0;
    b.spin = spread(1.6);
  }

  spark(from: Point, to: Point, delay = 0, light: LightName = 'gold', life = 0.6, size = 20, bend = 60): void {
    const s = this.sparks.take(life, delay);
    s.from.x = from.x;
    s.from.y = from.y;
    s.to.x = to.x;
    s.to.y = to.y;
    s.bend = spread(bend);
    s.size = size;
    s.light = light;
  }

  lash(from: Point, to: Point, width: number, colour: string, bend: number): void {
    const l = this.lashes.take(LASH_LIFE);
    l.from.x = from.x;
    l.from.y = from.y;
    l.to.x = to.x;
    l.to.y = to.y;
    l.width = width;
    l.colour = colour;
    l.bend = bend;
  }

  gash(x: number, y: number, size: number): void {
    Object.assign(this.gashes.take(0.5), { x, y, size });
  }

  beam(from: Point, to: Point, width: number, colour: string, life = 0.34, stray = 0.045): void {
    const b = this.beams.take(life);
    Object.assign(b.from, from);
    Object.assign(b.to, to);
    b.width = width;
    b.stray = stray;
    b.colour = colour;
  }

  band(from: number, to: number, colour: string, life: number, delay = 0): void {
    Object.assign(this.bands.take(life, delay), { from, to, colour });
  }

  label(text: string, x: number, y: number, size: number, colour = INK.goldBright): void {
    // Numbers that come up together step aside for one another.
    let crowd = 0;
    this.labels.each((l) => {
      if (l.age < 0.35 && Math.hypot(l.x - x, l.y - y) < size * 1.5) crowd++;
    });
    const l = this.labels.take(LABEL_LIFE);
    l.text = text;
    l.x = x + (crowd % 2 ? 1 : -1) * Math.ceil(crowd / 2) * size * 1.3;
    l.y = y - (crowd % 3) * size * 0.35;
    l.size = size;
    l.colour = colour;
  }

  update(dt: number, unit: number, width: number, height: number): void {
    const gravity = unit * GRAVITY;
    this.shards.update(dt, (s) => {
      s.vy += gravity * s.weight * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.turn += s.spin * dt;
    });
    this.wisps.update(dt, (w) => {
      w.y -= w.rise * dt;
      w.x += Math.sin(w.sway + w.age * 5) * unit * 0.5 * dt;
    });
    this.puffs.update(dt, (p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    });
    this.bodies.update(dt, (b) => {
      b.vy += gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
    });
    for (const pool of [this.rings, this.sparks, this.lashes, this.gashes, this.beams, this.bands, this.labels]) pool.update(dt);

    const embers = Math.ceil(EMBERS * this.share);
    if (this.embers.length > embers) this.embers.length = embers;
    while (this.embers.length < embers) {
      this.embers.push({ x: Math.random() * width, y: Math.random() * height, vy: 8 + Math.random() * 16, phase: Math.random() * TAU, size: 2 + Math.random() * 3.5 });
    }
    for (const e of this.embers) {
      e.phase += dt;
      e.y -= e.vy * dt;
      e.x += Math.sin(e.phase * 0.9) * 7 * dt;
      if (e.y > -10 && e.x < width + 10) continue;
      e.x = Math.random() * width;
      e.y = height;
    }
  }

  drawAmbient(ctx: Ctx, sprites: Sprites, light: number, air: LightName = 'warm'): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      ctx.globalAlpha = (0.35 + 0.3 * Math.sin(e.phase * 2.3)) * light;
      stamp(ctx, sprites.light[air], e.x, e.y, e.size * 2.4);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** `fadeFrom` is the height falling orbs start to vanish at. */
  draw(ctx: Ctx, sprites: Sprites, unit: number, fadeFrom: number): void {
    this.bodies.each((b) => {
      const opacity = clamp01(1 - (b.y - fadeFrom) / (unit * 2.4));
      if (opacity === 0) return;
      ctx.globalAlpha = opacity;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      drawThing(ctx, sprites, b.cell, 0, 0, unit, b.age);
      ctx.restore();
    });
    this.shards.each((s) => {
      ctx.globalAlpha = clamp01(1 - (s.age / s.life) ** 2);
      ctx.fillStyle = s.colour;
      const c = Math.cos(s.turn) * s.size;
      const n = Math.sin(s.turn) * s.size;
      ctx.beginPath();
      ctx.moveTo(s.x + c, s.y + n);
      ctx.lineTo(s.x - n * 0.5, s.y + c * 0.5);
      ctx.lineTo(s.x - c * 0.7, s.y - n * 0.7);
      ctx.fill();
    });
    ctx.globalCompositeOperation = 'lighter';
    this.puffs.each((p) => {
      const t = p.age / p.life;
      ctx.globalAlpha = clamp01(p.strength * (1 - t) * Math.min(1, t * 8 + 0.3));
      stamp(ctx, sprites.light[p.light], p.x, p.y, p.size * (0.7 + 0.6 * easeOut(t)));
    });
    this.bands.each((b) => this.drawBand(ctx, b, unit));
    this.rings.each((r) => this.drawRing(ctx, r));
    this.wisps.each((w) => {
      const t = w.age / w.life;
      ctx.globalAlpha = clamp01(Math.sin(Math.min(1, t * 1.6 + 0.15) * Math.PI) * 0.75);
      stamp(ctx, sprites.light.white, w.x, w.y, w.size * (1.2 - t * 0.6));
      ctx.globalAlpha *= 0.4;
      stamp(ctx, sprites.light.white, w.x, w.y + w.size * 0.5, w.size * 0.7);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawRing(ctx: Ctx, r: Ring): void {
    const t = clamp01(r.age / r.life);
    const radius = lerp(r.from, r.to, easeOut(t));
    ctx.globalAlpha = (1 - t) ** 1.6;
    ctx.lineWidth = Math.max(0.5, r.width * (1 - t * 0.7));
    ctx.strokeStyle = r.colour;
    if (!r.cracked) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, TAU);
      ctx.stroke();
      return;
    }
    // Pieces of uneven length, each sliding out on its own.
    const pieces = 9;
    for (let i = 0; i < pieces; i++) {
      const a = (i / pieces) * TAU + 0.3 + t * 0.25 * (i % 2 ? 1 : -1);
      const long = 0.3 + 0.22 * ((i * 7) % 3) * 0.5;
      const out = radius * (1 + 0.16 * ((i * 5) % 4) * t);
      ctx.beginPath();
      ctx.arc(r.x, r.y, out, a, a + long);
      ctx.lineTo(r.x + Math.cos(a + long + 0.08) * out * 1.12, r.y + Math.sin(a + long + 0.08) * out * 1.12);
      ctx.stroke();
    }
  }

  private drawBand(ctx: Ctx, b: Band, unit: number): void {
    if (b.age < 0) return;
    const t = clamp01(b.age / b.life);
    const y = lerp(b.from, b.to, t);
    const behind = (b.to > b.from ? -1 : 1) * unit * 1.6;
    ctx.globalAlpha = Math.min(1, (1 - t) * 4, t * 8 + 0.2);
    ctx.fillStyle = linear(ctx, 0, y, 0, y + behind, [
      [0, alpha(b.colour, 0.55)],
      [0.12, alpha(b.colour, 0.28)],
      [1, alpha(b.colour, 0)],
    ]);
    ctx.fillRect(0, Math.min(y, y + behind), ctx.canvas.width, Math.abs(behind));
    ctx.fillStyle = alpha('#ffffff', 0.7);
    ctx.fillRect(0, y - 1, ctx.canvas.width, 2);
  }

  private drawBeam(ctx: Ctx, b: Beam): void {
    const t = clamp01(b.age / b.life);
    const [dx, dy] = [b.to.x - b.from.x, b.to.y - b.from.y];
    const steps = 9;
    // It jumps to a new shape a few times before it is gone.
    const shape = Math.floor(t * 4);
    for (const [k, colour, opacity] of [[2.6, b.colour, 0.3], [1, b.colour, 0.9], [0.4, '#ffffff', 1]] as const) {
      ctx.globalAlpha = opacity * (1 - t) ** 0.7;
      ctx.lineWidth = b.width * k * (1 - t * 0.6);
      ctx.strokeStyle = colour;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const off = i === 0 || i === steps ? 0 : Math.sin(i * i * 3.1 + shape * 7.7) * b.stray;
        const p = i / steps;
        ctx.lineTo(b.from.x + dx * p - dy * off, b.from.y + dy * p + dx * off);
      }
      ctx.stroke();
    }
  }

  private drawLash(ctx: Ctx, l: Lash): void {
    const t = l.age / l.life;
    const head = clamp01(l.age / LASH_REACH);
    const tail = clamp01((t - 0.45) / 0.55) ** 1.5;
    if (tail >= head) return;
    const steps = 18;
    for (const [k, colour, opacity] of [[1, '#0c0407', 0.95], [0.62, l.colour, 0.95], [0.22, '#fff0d8', 0.9]] as const) {
      ctx.globalAlpha = opacity * (1 - tail);
      ctx.fillStyle = colour;
      ctx.beginPath();
      // Down one side of the limb and back up the other.
      for (let i = 0; i <= steps * 2 + 1; i++) {
        const back = i > steps;
        const s = back ? steps * 2 + 1 - i : i;
        const at = lerp(tail, head, s / steps);
        const p = bowed(l.from, l.to, l.bend, at);
        const q = bowed(l.from, l.to, l.bend, at + 0.01);
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const half = (l.width / 2) * k * Math.sin(Math.PI * Math.min(1, 0.18 + (s / steps) * 0.82)) * (back ? -1 : 1);
        ctx.lineTo(p.x - ((q.y - p.y) / d) * half, p.y + ((q.x - p.x) / d) * half);
      }
      ctx.fill();
    }
  }

  /** Drawn over the HUD and the sling, because that is where these are going. */
  drawAbove(ctx: Ctx, sprites: Sprites): void {
    this.lashes.each((l) => this.drawLash(ctx, l));
    this.gashes.each((g) => {
      const t = g.age / g.life;
      const cut = easeOut(t * 3);
      for (const [k, colour] of [[1, '#3a0503'], [0.5, '#ff5a34'], [0.18, '#fff2e0']] as const) {
        ctx.globalAlpha = clamp01((1 - t) * 1.6);
        ctx.fillStyle = colour;
        for (let i = -1; i <= 1; i++) {
          const x = g.x + i * g.size * 0.34;
          const long = g.size * (i === 0 ? 1.1 : 0.85);
          ctx.beginPath();
          ctx.moveTo(x + long * 0.36, g.y - long);
          const end = { x: x + long * 0.36 - long * 0.72 * cut, y: g.y - long + long * 2 * cut };
          const wide = g.size * 0.12 * k;
          ctx.quadraticCurveTo(x + wide, g.y + wide, end.x, end.y);
          ctx.quadraticCurveTo(x - wide, g.y - wide, x + long * 0.36, g.y - long);
          ctx.fill();
        }
      }
    });
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    this.beams.each((b) => this.drawBeam(ctx, b));
    this.sparks.each((s) => {
      if (s.age < 0) return;
      const image = sprites.light[s.light];
      for (let i = 0; i < 4; i++) {
        const t = clamp01(s.age / s.life - i * 0.04) ** 1.7;
        const p = bowed(s.from, s.to, s.bend, t);
        ctx.globalAlpha = 0.9 - i * 0.2;
        stamp(ctx, image, p.x, p.y, s.size * (1 - i * 0.15));
      }
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    this.labels.each((l) => {
      const t = l.age / l.life;
      const punch = 1 + 0.7 * Math.max(0, 1 - l.age / 0.13) ** 2;
      const y = l.y - easeOut(t) * l.size * 1.8;
      ctx.globalAlpha = clamp01((l.life - l.age) * 2.5);
      ctx.font = font(l.size * punch, 'bold');
      ctx.lineWidth = l.size * 0.22;
      ctx.strokeStyle = alpha(INK.night, 0.85);
      ctx.strokeText(l.text, l.x, y);
      ctx.fillStyle = l.colour;
      ctx.fillText(l.text, l.x, y);
    });
    ctx.globalAlpha = 1;
  }
}
