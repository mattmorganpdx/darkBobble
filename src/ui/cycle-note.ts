// What is said of the cycles after the first: on the title, and on the card that ends the one before.
import { ONLY_NUMBERS } from '../data/cycle-changes';
import { changeOf } from '../world/cycle';
import { el } from './dom';
import { count } from './words';

/** On the title: what the cycle under way was the first to have. */
export const cycleNote = (cycle: number): HTMLElement => el('p', { class: 'turned' }, el('b', {}, `Cycle ${count(cycle)}. `), changeOf(cycle)?.does ?? ONLY_NUMBERS);

/** At the end of a cycle: what the next will be the first to have, and that there will be something for it; or that there is nothing new to come. */
export function turnNote(cycle: number): HTMLElement {
  const change = changeOf(cycle);
  return el('p', { class: 'turned' }, change ? el('b', {}, `${change.name}.`) : null, change ? ` ${change.does} The Poor-Box will have something new.` : ONLY_NUMBERS);
}
