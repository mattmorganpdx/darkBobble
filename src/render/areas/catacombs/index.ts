import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';

/** Seconds a step takes, or a thread to be lost. */
const STEP = 0.36;

export const catacombs: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  accents: { line: '#d2b46a', air: 'pale', path: '#5f5237', steps: '#e2cd97', place: '#d2b46a', near: '#f6e3ac', door: '#e2b04c', seam: '#ffbe4a' },
  traits: {
    /** They drag themselves a step along the wall, or bind what they have grown, or the thread between them parts. */
    twinned({ cells }, stage) {
      const { effects, unit: u } = stage;
      const isStep = cells.some(({ cell }) => cell?.kind === 'enemy');
      stage.then(0, () => {
        const p = stage.actor();
        if (isStep) {
          for (const { at, cell } of cells) stage.change(at, cell);
          stage.jolt(0.07);
          effects.dust(p.x, p.y + u, u * 0.7, 18);
          return;
        }
        if (cells.length > 0) return;
        effects.ring(p.x, p.y, u * 0.3, u * 2.4, u * 0.1, '#ff5a3c', 0.45);
        effects.splinters(p.x, p.y, 22, u * 7, u * 0.09, ['#ff5a3c', '#ffb09a', '#f3e7c6']);
        effects.label('The thread parts', p.x, p.y - u, 15, '#ffb09a');
      });
      if (isStep) return STEP;
      for (const { at, cell } of cells) {
        stage.then(0, () => effects.spark(stage.actor(), stage.cell(at), 0, 'gold', STEP * 0.7, u * 0.6, u * 0.7));
        stage.then(STEP * 0.7, () => {
          const p = stage.cell(at);
          stage.change(at, cell);
          effects.ring(p.x, p.y, u * 0.8, u * 0.45, u * 0.1, '#e2cd97', 0.3);
        });
      }
      return STEP;
    },
  },
};
