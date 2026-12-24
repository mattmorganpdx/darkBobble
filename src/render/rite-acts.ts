// What each rite looks like as it is spoken. What it does to the board and the Gloam follows in events of its own.
import type { BattleEvent, CellRef, Point } from '../sim/types';
import type { Effects } from './effects';
import { TAU } from './canvas';

type Rite = Extract<BattleEvent, { kind: 'rite' }>;

/** What a rite can do to the scene. The renderer provides it. */
export interface RiteStage {
  effects: Effects;
  unit: number;
  sling: Point;
  /** The middle of the button it was spoken from. */
  button: Point;
  vigilY: number;
  /** The top of the field. */
  top: number;
  /** The colour it is known by. */
  colour: string;
  then(after: number, run: () => void): void;
  cell(at: CellRef): Point;
  foe(id: number): Point | null;
  /** Lifts every orb a little and lets it spring back. */
  heave(by: number): void;
}

/** Schedules a rite's effect. Returns the seconds before what it does may be shown. */
export function showRite(rite: Rite, stage: RiteStage): number {
  stage.then(0, () => begin(rite, stage));
  return LEADS[rite.effect];
}

const LEAVE = 0.26;
/** Seconds before what each does may be shown. */
const LEADS: Record<Rite['effect'], number> = { load: 0.3, unbind: 0.3, still: 0.42, lamplight: 0, reprieve: 0.16, bolt: 0.22, ward: 0.28, mend: 0.3, absolve: 0.31 };

function begin(rite: Rite, stage: RiteStage): void {
  const { effects, unit: u, sling, button, colour } = stage;
  effects.ring(button.x, button.y, u * 0.5, u * 1.5, u * 0.12, colour, 0.4);
  switch (rite.effect) {
    case 'load':
      for (let i = 0; i < 9; i++) effects.spark(button, sling, i * 0.018, i % 3 ? 'warm' : 'white', LEAVE, u * (0.9 - i * 0.05), u * 0.9);
      stage.then(LEAVE, () => {
        effects.puff(sling.x, sling.y, u * 3.4, 'warm', 1, 0, 0.5);
        effects.ring(sling.x, sling.y, u * 1.2, u * 0.5, u * 0.16, colour, 0.35);
        effects.splinters(sling.x, sling.y, 16, u * 6, u * 0.09, [colour, '#ffffff', '#ff7a2c'], -0.3);
      });
      break;
    case 'unbind':
      // Every one of them stirs, then the line comes down and they go as it reaches them.
      for (const at of rite.cells) {
        const p = stage.cell(at);
        effects.ring(p.x, p.y, u * 0.85, u * 0.5, u * 0.09, '#ffffff', 0.34);
      }
      break;
    case 'still':
      effects.ring(sling.x, sling.y, u * 0.6, u * 13, u * 0.5, '#bfe2ff', 0.7);
      effects.ring(sling.x, sling.y, u * 0.6, u * 11, u * 0.16, '#ffffff', 0.8);
      for (const id of rite.enemies) {
        const p = stage.foe(id);
        if (!p) continue;
        const wait = Math.min(0.4, Math.hypot(p.x - sling.x, p.y - sling.y) / (u * 26));
        stage.then(wait, () => {
          effects.ring(p.x, p.y, u * 1.4, u * 0.55, u * 0.12, '#dff2ff', 0.4, true);
          effects.splinters(p.x, p.y, 12, u * 3.4, u * 0.09, ['#ffffff', '#bfe2ff', '#7fb2dc'], 0.1);
        });
      }
      break;
    case 'lamplight':
      effects.ring(sling.x, sling.y, u * 0.6, u * 14, u * 0.8, '#ffd58a', 0.95);
      effects.ring(sling.x, sling.y, u * 0.6, u * 14, u * 0.2, '#fff6dc', 0.95);
      effects.puff(sling.x, sling.y, u * 9, 'warm', 0.9, 0, 0.9);
      break;
    case 'reprieve':
      for (const [i, wait] of [0, 0.09, 0.18].entries()) effects.band(stage.vigilY, stage.top, i === 0 ? '#e6f2d0' : '#b9cfa0', 0.5, wait);
      stage.heave(-0.16);
      break;
    case 'bolt': {
      const p = rite.enemies.map(stage.foe).find((it) => it !== null);
      if (!p) return;
      const from = { x: sling.x, y: sling.y - u * 0.6 };
      for (let i = 0; i < 6; i++) effects.spark(button, from, i * 0.015, 'white', 0.18, u * 0.6, u * 0.6);
      stage.then(0.18, () => {
        effects.beam(from, p, u * 0.17, colour);
        effects.puff(p.x, p.y, u * 3.2, 'white', 1, 0, 0.35);
        effects.splinters(p.x, p.y, 18, u * 9, u * 0.1, ['#ffffff', colour, '#7f9fd0'], 0.2);
      });
      break;
    }
    case 'ward':
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 9 - 0.5) * 1.6;
        effects.spark(button, { x: sling.x + Math.cos(a) * u * 1.6, y: sling.y + Math.sin(a) * u * 1.6 }, i * 0.012, 'gold', 0.26, u * 0.5, u * 0.6);
      }
      break;
    case 'mend':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        effects.spark({ x: sling.x + Math.cos(a) * u * 1.7, y: sling.y + Math.sin(a) * u * 1.7 }, sling, (i % 5) * 0.03, 'green', 0.4, u * 0.5, u * 0.7);
      }
      break;
    case 'absolve':
      for (const at of rite.cells) {
        const p = stage.cell(at);
        effects.spark(button, p, 0, 'white', LEAVE, u * 0.8, u);
        stage.then(LEAVE, () => {
          effects.ring(p.x, p.y, u * 1.1, u * 0.5, u * 0.1, '#ffffff', 0.35);
          effects.puff(p.x, p.y, u * 2, 'white', 0.9, 0, 0.4);
        });
      }
      break;
  }
}
