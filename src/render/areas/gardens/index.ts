import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';

export const gardens: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  accents: { line: '#a58bc9', air: 'ash', path: '#4d4363', steps: '#c3aee0', place: '#a996c4', near: '#e6d6f7', door: '#d9608f', seam: '#ff5fa0' },
  traits: {
    // It comes down as a sheet, from one wall to the other.
    dust(event, { effects, unit: u, actor, cell, change, then }) {
      const row = event.cells.map(({ at }) => at);
      then(0, () => {
        const p = actor();
        for (let i = 0; i < 3; i++) effects.puff(p.x + (i - 1) * u * 1.6, p.y, u * 3, 'violet', 0.8, u * 0.5, 0.9);
        for (const at of row) {
          const to = cell(at);
          for (let i = 0; i < 3; i++) effects.spark({ x: to.x + (i - 1) * u * 0.4, y: p.y }, to, i * 0.07, i === 1 ? 'violet' : 'ash', 0.42, u * 0.5, 0);
        }
      });
      then(0.5, () => {
        for (const { at, cell: orb } of event.cells) {
          const p = cell(at);
          change(at, orb);
          effects.puff(p.x, p.y, u * 1.9, 'violet', 1, 0, 0.55);
        }
      });
      return 0.75;
    },
  },
};
