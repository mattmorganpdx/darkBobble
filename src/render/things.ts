// Draws whatever fills a cell or sits in the sling, moving parts and all.
import { HUMOURS, type Cell, type OrbMod, type Shot } from '../sim/types';
import { flame, flicker, stamp, type Ctx } from './canvas';
import type { Sprites } from './sprites';

/** Seconds a wild orb spends on each humour. */
const WILD_STEP = 0.9;

const modOf = (thing: Cell | Shot): OrbMod | undefined => (thing.kind === 'orb' && 'mod' in thing ? thing.mod : thing.kind === 'ember' ? 'ember' : undefined);

/** `size` is the orb's diameter. `time` drives what moves; hold it still for reduced motion. Enemies are drawn elsewhere. */
export function drawThing(ctx: Ctx, sprites: Sprites, thing: Cell | Shot, x: number, y: number, size: number, time: number): void {
  const opacity = ctx.globalAlpha;
  switch (thing.kind) {
    case 'enemy':
      return;
    case 'stone':
      return stamp(ctx, sprites.stone, x, y, size);
    case 'wild': {
      const at = time / WILD_STEP;
      const i = Math.floor(at);
      stamp(ctx, sprites.wild[i % sprites.wild.length], x, y, size);
      ctx.globalAlpha = opacity * Math.max(0, (at - i) * 2 - 1);
      stamp(ctx, sprites.wild[(i + 1) % sprites.wild.length], x, y, size);
      ctx.globalAlpha = opacity;
      return;
    }
    case 'relic':
      stamp(ctx, sprites.relics[thing.relic], x, y, size);
      if (thing.relic === 'remnant') {
        ctx.globalAlpha = opacity * 0.95;
        flame(ctx, x, y + size * 0.3, size * 0.32 * flicker(time * 0.6, 1), Math.sin(time * 2.1) * size * 0.05, '#6fe9d2', '#ffffff');
        ctx.globalAlpha = opacity;
      }
      return;
  }
  const mod = modOf(thing);
  if (mod === 'fog') {
    stamp(ctx, sprites.fogged, x, y, size);
    ctx.save();
    ctx.translate(x, y);
    // Told apart by where they are, so a bank of them does not turn as one.
    ctx.rotate(time * 0.35 + x * 0.3 + y * 0.17);
    stamp(ctx, sprites.over.fog, 0, 0, size);
    ctx.restore();
    return;
  }
  stamp(ctx, sprites.orbs[thing.kind === 'ember' ? 'ember' : thing.humour], x, y, size);
  if (mod) stamp(ctx, sprites.over[mod], x, y, size);
}

/** The light a thing gives off, to be drawn behind it. Expects additive blending; `strength` is 0 to 1. */
export function drawGlow(ctx: Ctx, sprites: Sprites, thing: Cell | Shot, x: number, y: number, size: number, strength: number, time: number): void {
  const put = (image: HTMLCanvasElement, across: number, k: number): void => {
    ctx.globalAlpha = Math.max(0, Math.min(1, k * strength));
    stamp(ctx, image, x, y, across);
  };
  switch (thing.kind) {
    case 'stone':
    case 'enemy':
      return;
    case 'wild': {
      const i = Math.floor(time / WILD_STEP + 0.25);
      return put(sprites.glows[HUMOURS[i % HUMOURS.length]], size * 2, 1.2);
    }
    case 'relic':
      if (thing.relic === 'remnant') return put(sprites.light.pale, size * 2.9, 1.7 + 0.35 * Math.sin(time * 1.7));
      return put(sprites.light.gold, size, 1);
  }
  const mod = modOf(thing);
  if (mod === 'fog') return put(sprites.light.ash, size, 0.7);
  if (mod === 'cursed') return put(sprites.light.violet, size * 1.2, 1.9 + 0.4 * Math.sin(time * 2.4 + x));
  put(sprites.glows[thing.kind === 'ember' ? 'ember' : thing.humour], size, 1);
  if (mod === 'ember') put(sprites.light.warm, size * 1.25, 1.5 * flicker(time * 0.5, x));
}

/** How far from its middle `drawGlow` lights anything, as a share of `size`. */
export function glowReach(thing: Cell | Shot): number {
  if (thing.kind === 'wild') return 1;
  if (thing.kind === 'relic') return thing.relic === 'remnant' ? 1.45 : 0.5;
  const mod = modOf(thing);
  return mod === 'ember' ? 0.625 : mod === 'cursed' ? 0.6 : 0.5;
}
