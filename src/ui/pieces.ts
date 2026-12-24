// Parts shared by the gear screens: a header, a row about one thing, and numbers before and after.
import { MOTE } from './art';
import { art, button, el } from './dom';
import { itemArt } from './gear-art';
import type { Change } from './words';
import { count } from './words';

type Child = Node | string | null | undefined | false;

export const plate = (title: string, ...beside: Child[]): HTMLElement => el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, title), ...beside));

export const motes = (n: number): HTMLElement => el('span', { class: 'purse', 'aria-label': `${count(n)} motes` }, art(MOTE), count(n));
export const shards = (n: number): HTMLElement => el('span', { class: 'purse', 'aria-label': `${count(n)} glass shards` }, art(itemArt({ kind: 'shards', count: n })), count(n));

export interface Row {
  icon: string;
  name: string;
  /** Beside the name, small. */
  tag?: string;
  lines?: Child[];
  /** At the right. */
  side?: Child;
}
export interface RowPress {
  id: string;
  press(): void;
  /** Leave out for a row that goes somewhere, and is not chosen among others. */
  chosen?: boolean;
  /** Has just changed. */
  fresh?: boolean;
  dim?: boolean;
}

/** One thing in a list. Without `on` it is only for reading. */
export function row({ icon, name, tag, lines = [], side }: Row, on?: RowPress): HTMLElement {
  const parts = [
    art(icon),
    el('span', { class: 'what' }, el('span', { class: 'name' }, name, tag && el('em', {}, tag)), ...lines.map((line) => line && el('small', {}, line))),
    side && el('span', { class: 'side' }, side),
  ];
  if (!on) return el('div', { class: 'row' }, ...parts);
  const node = button(parts, on.press, { id: on.id });
  node.className = `row press ${on.fresh ? 'raised' : ''} ${on.dim ? 'dim' : ''}`;
  if (on.chosen !== undefined) node.setAttribute('aria-pressed', String(on.chosen));
  return node;
}

export const heading = (text: string, beside?: string): HTMLElement => el('h2', { class: 'heading' }, el('span', {}, text), !!beside && el('small', {}, beside));

/** `Health 100 → 125 · Guide 7.5 → 5`, better in green and worse in red. */
export const changeLine = (changes: Change[], none: string): HTMLElement =>
  el(
    'p',
    { class: 'changes' },
    ...changes.map(({ label, from, to, worse }) => el('span', {}, `${label} ${from} → `, el('b', { class: worse ? 'worse' : 'better' }, to))),
    changes.length === 0 && el('span', {}, none),
  );
