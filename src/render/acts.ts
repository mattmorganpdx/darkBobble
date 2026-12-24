// What each action of the Gloam looks like: who throws what at whom, and when the board changes under it.
import type { BattleEvent, Cell, CellRef, Point } from '../sim/types';
import { LASH_REACH, type Effects } from './effects';
import type { LightName } from './sprites';

type Act = Extract<BattleEvent, { kind: 'act' }>;

/** What an action can do to the scene. The renderer provides it. */
export interface ActStage {
  effects: Effects;
  unit: number;
  sling: Point;
  /** Where blows land. */
  ground: Point;
  /** Does something `after` seconds from the start of the action. */
  then(after: number, run: () => void): void;
  /** The middle of the one acting, on screen now. */
  actor(): Point;
  cell(at: CellRef): Point;
  /** Changes a cell. `sprout` has it grow from nothing. */
  change(at: CellRef, cell: Cell | null, sprout?: boolean): void;
  /** Knocks every orb down a little and lets it spring back. */
  jolt(by: number): void;
  summoned(act: Act): Point[];
  /** Gives back where the one mended is. */
  mended(act: Act): Point;
  /** Where the next orb waits. It is the one that is snatched: the sling is empty while the Gloam act. */
  next: Point;
  snatched(): void;
}

/** Seconds from the start for the enemy to gather itself. */
const WINDUP = 0.2;
const TRAVEL = 0.24;
/** Seconds between one cell and the next, and at most over all of them. */
const STAGGER = 0.06;
const STAGGER_MOST = 0.4;

/** A light for each cell, then the cell changes as its light arrives. */
function seed(act: Act, stage: ActStage, light: LightName, land: (at: CellRef, cell: Cell | null, p: Point) => void): number {
  const { effects, unit } = stage;
  const step = Math.min(STAGGER, STAGGER_MOST / Math.max(1, act.cells.length));
  act.cells.forEach(({ at, cell }, i) => {
    const leave = WINDUP + i * step;
    stage.then(leave, () => effects.spark(stage.actor(), stage.cell(at), 0, light, TRAVEL, unit * 0.75, unit * 0.8));
    stage.then(leave + TRAVEL, () => land(at, cell, stage.cell(at)));
  });
  return WINDUP + act.cells.length * step + TRAVEL + 0.16;
}

/** Schedules an action's effect. Returns the seconds it takes. */
export function showAct(act: Act, stage: ActStage): number {
  const { effects, unit: u } = stage;
  switch (act.action.kind) {
    case 'strike':
      stage.then(WINDUP, () => {
        const from = stage.actor();
        const bend = (from.x < stage.ground.x ? -1 : 1) * u * 1.4;
        effects.lash(from, stage.ground, u * 0.62, '#c4281a', bend);
        effects.lash(from, { x: stage.ground.x + u * 0.8, y: stage.ground.y }, u * 0.3, '#8a1712', -bend * 0.6);
      });
      stage.then(WINDUP + LASH_REACH, () => {
        effects.gash(stage.ground.x, stage.ground.y - u * 0.7, u * 1.5);
        effects.splinters(stage.ground.x, stage.ground.y - u * 0.5, 14, u * 9, u * 0.1, ['#ff8a5a', '#c4281a', '#fff0d8']);
      });
      // The wound comes as the blow lands.
      return WINDUP + LASH_REACH;
    case 'press':
      stage.then(WINDUP, () => {
        const p = stage.actor();
        effects.ring(p.x, p.y, u * 0.5, u * 4, u * 0.14, '#b8a888', 0.5);
        stage.jolt(0.16);
        effects.dust(stage.sling.x, stage.cell({ row: 0, col: 0 }).y, u, 50);
      });
      return WINDUP + 0.22;
    case 'petrify':
      return seed(act, stage, 'ash', (at, cell, p) => {
        stage.change(at, cell);
        effects.splinters(p.x, p.y, 10, u * 4, u * 0.09, ['#bdb6aa', '#77716a', '#48443f']);
        effects.ring(p.x, p.y, u * 0.3, u * 0.75, u * 0.12, '#cfc8bc', 0.3);
      });
    case 'shroud':
      return seed(act, stage, 'ash', (at, cell, p) => {
        stage.change(at, cell);
        for (let i = 0; i < 4; i++) effects.puff(p.x, p.y, u * 1.3, 'ash', 0.6, u * 0.6, 0.8);
      });
    case 'taint':
      return seed(act, stage, 'violet', (at, cell, p) => {
        stage.change(at, cell);
        effects.puff(p.x, p.y, u * 2, 'violet', 1, 0, 0.55);
        effects.ring(p.x, p.y, u * 0.75, u * 0.45, u * 0.1, '#c88cff', 0.4);
      });
    case 'grow':
      return seed(act, stage, 'warm', (at, cell, p) => {
        stage.change(at, cell, true);
        effects.puff(p.x, p.y, u * 1.4, 'warm', 0.7, 0, 0.4);
      });
    case 'mend': {
      stage.then(WINDUP, () => {
        const p = stage.actor();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          effects.spark({ x: p.x + Math.cos(a) * u * 2.1, y: p.y + Math.sin(a) * u * 2.1 }, p, (i % 4) * 0.04, 'green', 0.4, u * 0.42, u * 0.5);
        }
      });
      stage.then(WINDUP + 0.42, () => {
        const p = stage.mended(act);
        effects.ring(p.x, p.y, u * 0.4, u * 1.1, u * 0.1, '#a9e88c', 0.4);
        effects.puff(p.x, p.y, u * 2.4, 'green', 0.7, 0, 0.5);
        effects.label(`+${act.mended?.amount ?? 0}`, p.x, p.y, 20, '#b9f09c');
      });
      return WINDUP + 0.62;
    }
    case 'summon':
      stage.then(WINDUP, () => {
        for (const { at } of act.cells) {
          const p = stage.cell(at);
          effects.ring(p.x, p.y, u * 1.2, u * 0.3, u * 0.14, '#ff8a5a', 0.3);
          effects.puff(p.x, p.y, u * 2, 'violet', 1, 0, 0.6);
        }
      });
      stage.then(WINDUP + 0.26, () => {
        for (const { at, cell } of act.cells) stage.change(at, cell);
        for (const p of stage.summoned(act)) {
          effects.splinters(p.x, p.y, 14, u * 5, u * 0.1, ['#17121a', '#4a3a58', '#ff8a5a'], 0.2);
          effects.ring(p.x, p.y, u * 0.4, u * 1, u * 0.1, '#c88cff', 0.35);
        }
      });
      return WINDUP + 0.55;
    case 'snatch':
      stage.then(WINDUP, () => {
        const from = stage.actor();
        effects.lash(from, stage.next, u * 0.42, '#5d4a66', (from.x < stage.next.x ? 1 : -1) * u * 1.2);
      });
      stage.then(WINDUP + LASH_REACH, () => {
        stage.snatched();
        effects.ring(stage.next.x, stage.next.y, u * 1.1, u * 0.4, u * 0.16, '#cfc8bc', 0.35);
        effects.splinters(stage.next.x, stage.next.y, 16, u * 5, u * 0.1, ['#bdb6aa', '#77716a', '#48443f']);
      });
      return WINDUP + LASH_REACH + 0.26;
    case 'recolour':
      return seed(act, stage, 'white', (at, cell, p) => {
        stage.change(at, cell, true);
        effects.puff(p.x, p.y, u * 1.7, 'white', 0.8, 0, 0.35);
        effects.ring(p.x, p.y, u * 0.6, u * 0.3, u * 0.08, '#dff2ff', 0.3);
      });
  }
}
