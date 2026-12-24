// Short-lived things: shards, freed souls, falling orbs, sparks, drifting embers and numbers. Positions are CSS pixels.
import type { Cell } from '../sim/types';
import { clamp01, easeOut, font, stamp, TAU, type Ctx } from './canvas';
import { alpha, INK, type Glass } from './palette';
import type { Sprites } from './sprites';

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  age: number;
  life: number;
  colour: string;
}
interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  colour: string;
}
interface Wisp {
  x: number;
  y: number;
  sway: number;
  rise: number;
  age: number;
  life: number;
  size: number;
  image: HTMLCanvasElement;
}
interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  /** Seconds before it lets go. */
  wait: number;
  cell: Cell;
}
interface Spark {
  from: { x: number; y: number };
  to: { x: number; y: number };
  bend: number;
  age: number;
  life: number;
}
interface Label {
  text: string;
  x: number;
  y: number;
  age: number;
  size: number;
  colour: string;
}
interface Ember {
  x: number;
  y: number;
  vy: number;
  phase: number;
  size: number;
}

/** Cosmetic only, so ordinary randomness is fine here. */
const spread = (n: number): number => (Math.random() - 0.5) * 2 * n;
const alive = <T extends { age: number; life: number }>(items: T[]): T[] => items.filter((i) => i.age < i.life);

export class Effects {
  private shards: Shard[] = [];
  private rings: Ring[] = [];
  private wisps: Wisp[] = [];
  private bodies: Body[] = [];
  private sparks: Spark[] = [];
  private labels: Label[] = [];
  private embers: Ember[] = [];

  clear(): void {
    this.shards = [];
    this.rings = [];
    this.wisps = [];
    this.bodies = [];
    this.sparks = [];
    this.labels = [];
  }

  burst(x: number, y: number, unit: number, glass: Glass | null, sprites: Sprites): void {
    const colours = glass ? [glass.core, glass.glow, glass.sigil] : ['#77716a', '#48443f', '#2c2a28'];
    for (let i = 0; i < 11; i++) {
      const a = Math.random() * TAU;
      const speed = unit * (1.5 + Math.random() * 5);
      this.shards.push({
        x: x + Math.cos(a) * unit * 0.2,
        y: y + Math.sin(a) * unit * 0.2,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - unit * 1.5,
        turn: Math.random() * TAU,
        spin: spread(14),
        size: unit * (0.05 + Math.random() * 0.13),
        age: 0,
        life: 0.35 + Math.random() * 0.4,
        colour: colours[i % colours.length],
      });
    }
    if (!glass) return;
    this.rings.push({ x, y, age: 0, life: 0.32, size: unit, colour: glass.core });
    this.wisps.push({ x, y, sway: Math.random() * TAU, rise: unit * (1.6 + Math.random()), age: 0, life: 1.1 + Math.random() * 0.5, size: unit * 0.42, image: sprites.light.white });
  }

  dust(x: number, y: number, unit: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.shards.push({ x: x + spread(unit * 4), y, vx: spread(unit * 0.4), vy: unit * Math.random(), turn: 0, spin: spread(4), size: unit * (0.02 + Math.random() * 0.05), age: 0, life: 0.6 + Math.random() * 0.5, colour: '#8a8174' });
    }
  }

  drop(cell: Cell, x: number, y: number, unit: number, wait: number): void {
    this.bodies.push({ cell, x, y, vx: spread(unit * 0.7), vy: 0, turn: 0, spin: spread(1.6), wait });
  }

  /** A mote of light that flies to the counter. */
  spark(from: { x: number; y: number }, to: { x: number; y: number }, delay = 0): void {
    this.sparks.push({ from, to, bend: spread(60), age: -delay, life: 0.6 });
  }

  label(text: string, x: number, y: number, size: number, colour = INK.goldBright): void {
    this.labels.push({ text, x, y, size, colour, age: 0 });
  }

  update(dt: number, unit: number, width: number, height: number): void {
    const gravity = unit * 30;
    for (const s of this.shards) {
      s.age += dt;
      s.vy += gravity * 0.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.turn += s.spin * dt;
    }
    for (const r of this.rings) r.age += dt;
    for (const w of this.wisps) {
      w.age += dt;
      w.y -= w.rise * dt;
      w.x += Math.sin(w.sway + w.age * 5) * unit * 0.5 * dt;
    }
    for (const b of this.bodies) {
      if ((b.wait -= dt) > 0) continue;
      b.vy += gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
    }
    for (const s of this.sparks) s.age += dt;
    for (const l of this.labels) l.age += dt;
    this.shards = alive(this.shards);
    this.rings = alive(this.rings);
    this.wisps = alive(this.wisps);
    this.sparks = alive(this.sparks);
    this.bodies = this.bodies.filter((b) => b.y < height + unit);
    this.labels = this.labels.filter((l) => l.age < 1.1);

    while (this.embers.length < 22) {
      this.embers.push({ x: Math.random() * width, y: this.embers.length < 21 ? Math.random() * height : height, vy: 8 + Math.random() * 16, phase: Math.random() * TAU, size: 2 + Math.random() * 3.5 });
    }
    for (const e of this.embers) {
      e.phase += dt;
      e.y -= e.vy * dt;
      e.x += Math.sin(e.phase * 0.9) * 7 * dt;
    }
    this.embers = this.embers.filter((e) => e.y > -10 && e.x < width + 10);
  }

  drawAmbient(ctx: Ctx, sprites: Sprites, light: number): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      ctx.globalAlpha = (0.35 + 0.3 * Math.sin(e.phase * 2.3)) * light;
      stamp(ctx, sprites.light.warm, e.x, e.y, e.size * 2.4);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** `fadeFrom` is the height falling orbs start to vanish at. */
  draw(ctx: Ctx, sprites: Sprites, unit: number, fadeFrom: number): void {
    for (const b of this.bodies) {
      ctx.globalAlpha = clamp01(1 - (b.y - fadeFrom) / (unit * 2.4));
      if (ctx.globalAlpha === 0) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      stamp(ctx, sprites.cell(b.cell), 0, 0, unit);
      ctx.restore();
    }
    for (const s of this.shards) {
      ctx.globalAlpha = 1 - (s.age / s.life) ** 2;
      ctx.fillStyle = s.colour;
      const c = Math.cos(s.turn) * s.size;
      const n = Math.sin(s.turn) * s.size;
      ctx.beginPath();
      ctx.moveTo(s.x + c, s.y + n);
      ctx.lineTo(s.x - n * 0.5, s.y + c * 0.5);
      ctx.lineTo(s.x - c * 0.7, s.y - n * 0.7);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const t = r.age / r.life;
      ctx.globalAlpha = (1 - t) ** 2;
      ctx.lineWidth = r.size * 0.12 * (1 - t);
      ctx.strokeStyle = r.colour;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.size * (0.35 + 0.55 * easeOut(t)), 0, TAU);
      ctx.stroke();
      stamp(ctx, sprites.light.white, r.x, r.y, r.size * (1.9 - t));
    }
    for (const w of this.wisps) {
      const t = w.age / w.life;
      ctx.globalAlpha = Math.sin(Math.min(1, t * 1.6 + 0.15) * Math.PI) * 0.75;
      stamp(ctx, w.image, w.x, w.y, w.size * (1.2 - t * 0.6));
      ctx.globalAlpha *= 0.4;
      stamp(ctx, w.image, w.x, w.y + w.size * 0.5, w.size * 0.7);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Drawn over the HUD, because that is where the sparks are going. */
  drawAbove(ctx: Ctx, sprites: Sprites): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      if (s.age < 0) continue;
      for (let i = 0; i < 4; i++) {
        const t = clamp01(s.age / s.life - i * 0.04) ** 1.7;
        ctx.globalAlpha = 0.9 - i * 0.2;
        stamp(ctx, sprites.light.gold, s.from.x + (s.to.x - s.from.x) * t + s.bend * Math.sin(t * Math.PI), s.from.y + (s.to.y - s.from.y) * t, 20 - i * 3);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    for (const l of this.labels) {
      const y = l.y - easeOut(l.age / 1.1) * l.size * 1.8;
      ctx.globalAlpha = clamp01((1.1 - l.age) * 2.5);
      ctx.font = font(l.size, 'bold');
      ctx.lineWidth = l.size * 0.22;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = alpha(INK.night, 0.8);
      ctx.strokeText(l.text, l.x, y);
      ctx.fillStyle = l.colour;
      ctx.fillText(l.text, l.x, y);
    }
    ctx.globalAlpha = 1;
  }
}

