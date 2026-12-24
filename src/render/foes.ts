// What the screen knows about each Gloam. Like the renderer's board it lags behind the sim: it changes as events are
// shown. No drawing here.
import { ENEMIES } from '../data/enemies';
import { healthOf, isHidden } from '../sim/enemies';
import { NO_SCALE } from '../sim/tuning';
import { cellCentre, type BattleEvent, type BattleState, type Cell, type CellRef, type Enemy, type EnemyAction, type Humour, type Point, type Scale } from '../sim/types';

type EventOf<K extends BattleEvent['kind']> = Extract<BattleEvent, { kind: K }>;

export interface Foe {
  id: number;
  def: string;
  name: string;
  weakness: Humour | null;
  cells: CellRef[];
  /** The middle of its cells in board space, and how far they reach either side of it, in orb diameters. */
  middle: Point;
  reach: { x: number; y: number };
  health: number;
  maxHealth: number;
  /** Health as drawn: `bar` follows at once, `ghost` a moment later. */
  bar: number;
  ghost: number;
  intent: EnemyAction | null;
  /** 0 while it acts, before it has shown what comes next. */
  countdown: number;
  staggered: boolean;
  phase: number;
  /** Behind its shield, and nothing gets through but the drop. */
  shielded: boolean;
  /** When each thing last happened to it, on the playback clock. */
  since: Record<'born' | 'hurt' | 'reel' | 'act' | 'phase' | 'move' | 'block', number>;
  /** Knocked off its place by a shot: which way, in orb diameters. */
  push: Point;
  /** Where it has just come from, relative to where it is, in orb diameters. */
  came: Point;
  /** Set once it has been cut loose: where it is now relative to its cells, in orb diameters. */
  fall: { x: number; y: number; vx: number; vy: number; turn: number; spin: number } | null;
}

/** Orb diameters a second, each second. The same as for falling orbs. */
const GRAVITY = 30;
/** Seconds the pale part of a health bar waits before it drains. */
const GHOST_WAIT = 0.35;
const NEVER = -100;

export function spanOf(cells: CellRef[]): Pick<Foe, 'middle' | 'reach'> {
  const at = cells.map((c) => cellCentre(c.row, c.col));
  const [left, right] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
  const [top, bottom] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
  return { middle: { x: (left + right) / 2, y: (top + bottom) / 2 }, reach: { x: (right - left) / 2 + 0.5, y: (bottom - top) / 2 + 0.5 } };
}

function foe(id: number, def: string, cells: CellRef[], maxHealth: number, now: number): Foe {
  const known = ENEMIES[def];
  return {
    id,
    def,
    name: known?.name ?? 'Gloam',
    weakness: known?.weakness ?? null,
    cells: cells.map((c) => ({ ...c })),
    ...spanOf(cells),
    health: maxHealth,
    maxHealth,
    bar: maxHealth,
    ghost: maxHealth,
    intent: null,
    countdown: 0,
    staggered: false,
    phase: 0,
    shielded: known?.shield !== undefined,
    since: { born: now, hurt: NEVER, reel: NEVER, act: NEVER, phase: NEVER, move: NEVER, block: NEVER },
    push: { x: 0, y: 0 },
    came: { x: 0, y: 0 },
    fall: null,
  };
}

export class Foes {
  private readonly all = new Map<number, Foe>();
  /** Whose health is the wide bar. */
  boss: Foe | null = null;
  private scale: Scale = NO_SCALE;

  load(state: BattleState): void {
    this.all.clear();
    this.scale = state.scale ?? NO_SCALE;
    for (const e of state.enemies) {
      // The slain stay in the state.
      if (e.health <= 0) continue;
      const f = foe(e.id, e.def, e.cells, e.maxHealth, NEVER);
      f.health = f.bar = f.ghost = e.health;
      this.all.set(e.id, f);
      this.square(e);
    }
    this.pickBoss();
  }

  /** The first that still lives. Once none does, the last of them, as long as it is there to be seen. */
  private pickBoss(): void {
    this.boss = this.list().find((f) => ENEMIES[f.def]?.boss) ?? null;
  }

  get(id: number): Foe | undefined {
    return this.all.get(id);
  }
  list(): Foe[] {
    return [...this.all.values()];
  }

  /** Whether hurting it now can stagger it. */
  parryable(id: number): boolean {
    const f = this.all.get(id);
    return !!f && f.countdown === 1 && !f.staggered && !f.fall && !this.guise(f);
  }

  /** What it passes for, while it `poses`. */
  guise(f: Foe | undefined): Cell | null {
    const relic = f && f.phase === 0 && !f.fall && ENEMIES[f.def]?.poses;
    return relic ? { kind: 'relic', relic, value: 0 } : null;
  }

  /** How far the aim guide may go, in orb diameters, with one that `shears` it about. */
  get sight(): number {
    return Math.min(Infinity, ...this.list().map((f) => ENEMIES[f.def]?.shears ?? Infinity));
  }

  hurt(event: EventOf<'hurt'>, now: number): void {
    const f = this.all.get(event.enemy);
    if (!f) return;
    // A summoned one arrives without saying how much health it has: the first blow tells.
    f.maxHealth = Math.max(f.maxHealth, event.health + event.amount);
    f.health = event.health;
    f.since.hurt = now;
  }

  /** Out of reach until its countdown is lower. */
  hidden(f: Foe): boolean {
    return isHidden(f) && !f.fall;
  }

  shield({ enemy, up }: EventOf<'shield'>): void {
    const f = this.all.get(enemy);
    if (f) f.shielded = up;
  }

  block({ enemy }: EventOf<'blocked'>, now: number): void {
    const f = this.all.get(enemy);
    if (f) f.since.block = now;
  }

  move({ enemy, from, to }: EventOf<'move'>, now: number): void {
    const f = this.all.get(enemy);
    if (!f) return;
    const [was, is] = [cellCentre(from.row, from.col), cellCentre(to.row, to.col)];
    Object.assign(f, { cells: [{ ...to }], ...spanOf([to]), came: { x: was.x - is.x, y: was.y - is.y } });
    f.since.move = now;
  }

  /** A trait may move one of many cells. All of them, where they are now, are then among those it changed. */
  reseat({ cells }: EventOf<'trait'>, now: number): void {
    const to = new Map<number, CellRef[]>();
    for (const { at, cell } of cells) if (cell?.kind === 'enemy') to.set(cell.id, [...(to.get(cell.id) ?? []), { ...at }]);
    for (const [id, at] of to) {
      const f = this.all.get(id);
      if (!f) continue;
      const was = f.middle;
      Object.assign(f, { cells: at, ...spanOf(at) });
      f.came = { x: was.x - f.middle.x, y: was.y - f.middle.y };
      f.since.move = now;
    }
  }

  /** It does what it was about to. Until its next intent it threatens nothing. */
  act(id: number, now: number): void {
    const f = this.all.get(id);
    if (!f) return;
    f.countdown = 0;
    f.since.act = now;
  }

  stagger(id: number, now: number): void {
    const f = this.all.get(id);
    if (!f) return;
    f.staggered = true;
    f.since.reel = now;
  }

  enterPhase(event: EventOf<'phase'>, now: number): void {
    const f = this.all.get(event.enemy);
    if (!f) return;
    f.phase = event.phase;
    f.since.phase = now;
  }

  intend(event: EventOf<'intent'>): void {
    const f = this.all.get(event.enemy);
    if (!f) return;
    f.intent = event.intent;
    f.countdown = event.countdown;
    // It shows what comes next once it is back on its feet.
    f.staggered = false;
  }

  /** New Gloam among the cells an action changed. */
  summon(event: EventOf<'act'>, now: number): Foe[] {
    const cells = new Map<number, CellRef[]>();
    for (const { at, cell } of event.cells) {
      if (cell?.kind === 'enemy' && !this.all.has(cell.id)) cells.set(cell.id, [...(cells.get(cell.id) ?? []), at]);
    }
    return [...cells].map(([id, at]) => {
      const def = event.action.summons ?? '';
      const f = foe(id, def, at, healthOf(def, this.scale), now);
      this.all.set(id, f);
      return f;
    });
  }

  /** Gives back whoever an action mended. */
  mend({ mended }: EventOf<'act'>): Foe | undefined {
    const f = mended && this.all.get(mended.enemy);
    if (f) f.health = mended.health;
    return f;
  }

  /** Cuts it loose. Asking twice changes nothing. */
  drop(id: number): void {
    const f = this.all.get(id);
    if (f && !f.fall) f.fall = { x: 0, y: 0, vx: (id % 2 ? 1 : -1) * 0.35, vy: 0, turn: 0, spin: (id % 2 ? 1 : -1) * 0.9 };
  }

  remove(id: number): void {
    const last = this.boss;
    this.all.delete(id);
    if (last?.id !== id) return;
    this.pickBoss();
    this.boss ??= last;
  }

  /** Takes what the sim says as the truth, once playback has caught up with it. */
  square(enemy: Pick<Enemy, 'id' | 'health' | 'maxHealth' | 'intent' | 'countdown' | 'staggered' | 'phase' | 'shielded'> & Partial<Pick<Enemy, 'cells'>>): void {
    const f = this.all.get(enemy.id);
    if (!f) return;
    if (enemy.cells?.length) Object.assign(f, { cells: enemy.cells.map((c) => ({ ...c })), ...spanOf(enemy.cells) });
    f.shielded = enemy.shielded === true;
    f.health = enemy.health;
    f.maxHealth = enemy.maxHealth;
    f.intent = enemy.intent;
    f.countdown = enemy.countdown;
    f.staggered = enemy.staggered;
    f.phase = enemy.phase;
  }

  update(dt: number, now: number): void {
    const toward = (rate: number) => 1 - Math.exp(-rate * dt);
    for (const f of this.all.values()) {
      f.bar += (f.health - f.bar) * toward(20);
      if (f.ghost < f.bar) f.ghost = f.bar;
      else if (now - f.since.hurt > GHOST_WAIT) f.ghost += (f.health - f.ghost) * toward(5);
      if (!f.fall) continue;
      f.fall.vy += GRAVITY * dt;
      f.fall.x += f.fall.vx * dt;
      f.fall.y += f.fall.vy * dt;
      f.fall.turn += f.fall.spin * dt;
    }
  }
}
