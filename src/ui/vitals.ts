import { loadoutOf } from '../world/character';
import type { GameState } from '../world/types';
import { MOTE, PHIAL } from './art';
import { art, el } from './dom';
import { count } from './words';

const FULL_CURSE = 100;

/** Health, phials, motes and level in one strip. */
export function vitals({ carried, character }: GameState): HTMLElement {
  const hollowed = carried.curse >= FULL_CURSE;
  const whole = loadoutOf(character).maxHealth;
  const max = hollowed ? Math.ceil(whole / 2) : whole;
  const health = Math.min(max, Math.ceil(carried.health));
  const bar = el('div', { class: 'health', role: 'img', 'aria-label': `Health ${health} of ${max}` }, el('i', { style: `width:${(100 * health) / max}%` }), el('b', {}, `${health} / ${max}`));
  return el(
    'div',
    { class: 'vitals' },
    bar,
    carried.curse > 0 && el('span', { class: 'curse' }, hollowed ? 'Hollowed' : `Curse ${Math.round(carried.curse)}`),
    el('span', { title: 'Phials', 'aria-label': `${carried.phials} phials` }, art(PHIAL), String(carried.phials)),
    el('span', { class: 'motes', title: 'Motes carried', 'aria-label': `${character.motes} motes` }, art(MOTE), count(character.motes)),
    el('span', { class: 'level' }, el('small', {}, 'Level'), String(character.level)),
  );
}
