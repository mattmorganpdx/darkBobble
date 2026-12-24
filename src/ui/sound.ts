import type { Levels } from '../audio';
import { el } from './dom';

const SLIDERS: Array<[keyof Levels, string]> = [
  ['master', 'All sound'],
  ['sfx', 'Glass and Gloam'],
  ['music', 'Music'],
];

/** Three sliders. `change` runs as one moves, `settle` when it is let go. */
export function soundSliders(levels: Levels, change: (levels: Levels) => void, settle: () => void): HTMLElement {
  const now = { ...levels };
  return el(
    'div',
    { class: 'sliders' },
    ...SLIDERS.map(([key, name]) => {
      const shown = el('output', {}, String(Math.round(now[key] * 100)));
      const slider = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(now[key] * 100)), 'data-id': key });
      const fill = (): void => slider.style.setProperty('--at', `${slider.value}%`);
      fill();
      slider.addEventListener('input', () => {
        now[key] = Number(slider.value) / 100;
        shown.textContent = slider.value;
        fill();
        change({ ...now });
      });
      slider.addEventListener('change', settle);
      return el('label', {}, el('span', {}, name), shown, slider);
    }),
  );
}
