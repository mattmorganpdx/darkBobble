import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';

const AMBER = '#ff9a3c';

export const foundry: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  accents: { line: '#ff8a3c', air: 'red', path: '#5a3a28', steps: '#e8a868', place: '#a9a49a', near: '#ffc184', door: '#ff8a4a', seam: '#ffb04a' },
  icons: {
    // The door is a bell, and its seam is where the mould came apart.
    boss: `<path class="back" d="M-25 28 C-15 18 -18 2 -14 -14 C-11 -28 -5 -32 0 -32 C5 -32 11 -28 14 -14 C18 2 15 18 25 28 Z"/><path d="M-25 28 C-15 18 -18 2 -14 -14 C-11 -28 -5 -32 0 -32 C5 -32 11 -28 14 -14 C18 2 15 18 25 28 Z M-15 -8 C-6 -5 6 -5 15 -8 M-20 21 C-8 25 8 25 20 21 M-5 -32 C-5 -39 5 -39 5 -32"/><path class="seam" d="M0 -31 V28"/><g class="seal"><circle cx="0" cy="8" r="8"/><path d="M-5 8 C-2 4 2 4 5 8 C2 12 -2 12 -5 8 Z"/><circle class="eyes" cx="0" cy="8" r="1.700"/></g>`,
  },
  traits: {
    /** The row is drawn up into it, cell by cell. With no row, its clapper draws back: this is the place, and now is the time. */
    toll(event, stage) {
      const { effects, unit: u } = stage;
      if (event.cells.length === 0) {
        stage.then(0, () => {
          const p = stage.actor();
          for (const far of [1.5, 1]) effects.ring(p.x, p.y + u * 1.74, u * far, u * 0.42, u * 0.12, '#ffd878', 0.55);
        });
        return 0;
      }
      event.cells.forEach(({ at, cell }, i) => {
        stage.then(i * 0.04, () => {
          const p = stage.cell(at);
          stage.change(at, cell);
          effects.spark(p, stage.actor(), 0, 'warm', 0.3, u * 0.9, u * 0.3);
          effects.puff(p.x, p.y, u * 1.2, 'red', 0.6, 0, 0.4);
        });
      });
      return 0.3 + event.cells.length * 0.04;
    },
    /** It comes down on each hole white, and is stone by the time it stops. */
    pour(event, stage) {
      const { effects, unit: u } = stage;
      event.cells.forEach(({ at, cell }, i) => {
        stage.then(i * 0.07, () => effects.spark(stage.actor(), stage.cell(at), 0, 'warm', 0.24, u, u * 0.6));
        stage.then(i * 0.07 + 0.24, () => {
          const p = stage.cell(at);
          stage.change(at, cell);
          effects.splinters(p.x, p.y, 8, u * 4, u * 0.09, ['#ffe2a4', AMBER, '#77716a']);
          effects.ring(p.x, p.y, u * 0.3, u * 0.8, u * 0.12, AMBER, 0.35);
        });
      });
      return event.cells.length > 0 ? 0.35 + event.cells.length * 0.07 : 0;
    },
    /** One long breath out. */
    stoke(_, stage) {
      const { effects, unit: u } = stage;
      stage.then(0, () => {
        const p = stage.actor();
        effects.ring(p.x, p.y, u * 0.5, u * 2.7, u * 0.16, AMBER, 0.5);
        effects.puff(p.x, p.y, u * 3, 'warm', 0.8, 0, 0.5);
      });
      return 0.3;
    },
  },
};
