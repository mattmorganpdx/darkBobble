import { el } from './dom';

/** What there is to press on a keyboard in a chamber. It is listened for in src/input/input.ts. */
const KEYS = [
  ['← →', 'Aim'],
  ['↑ or Space', 'Fire'],
  ['S', 'Swap'],
  ['1 2 3 4', 'Rites'],
  ['5 6 7', 'Pitch, cure, wick'],
  ['Q', 'Phial'],
  ['Esc', 'Pause'],
];

/** Whether the player has a mouse, and so most likely keys. */
export const hasKeys = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches;

export const keysList = (): HTMLElement => el('dl', { class: 'keys' }, ...KEYS.map(([key, does]) => el('div', {}, el('dt', {}, key), el('dd', {}, does))));
