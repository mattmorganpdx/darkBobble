// What is laid over the field when a chamber ends.
import type { RelicKind } from '../sim/types';
import type { Died, Finished, Found } from '../world/types';
import { button, el } from './dom';
import { itemArt } from './gear-art';
import { effectsOf, foundLines } from './gear-words';
import { row as thing } from './pieces';
import type { Screen } from './shell';
import { count, plural } from './words';

/** Milliseconds the banner has the screen to itself. */
export const TOLD_AFTER = { won: 1500, slain: 4200, lost: 2900 };

export interface Victory {
  chamber: string;
  won: Finished;
  relics: Partial<Record<RelicKind, number>>;
}

const row = (name: string, value: string, look = ''): HTMLElement => el('div', { class: look }, el('dt', {}, name), el('dd', {}, value));

/** Each thing found, by name: where, and what it does or what was given in its place. */
export const foundList = (found: Found[]): HTMLElement =>
  el(
    'div',
    { class: 'found' },
    ...foundLines(found).map(({ item, name, from, instead }) =>
      thing({ icon: itemArt(item), name, tag: from, lines: [instead ? `You have one already. ${instead} instead.` : effectsOf(item).join(' ')] }),
    ),
  );

/** What to say of a chest or a key that was cut loose and gave nothing. */
function emptied({ found, locked }: Finished, relics: Victory['relics']): HTMLElement[] {
  const had = (source: Found['source']): boolean => found.some((f) => f.source === source);
  return [
    ...(locked ? [row('The chest', 'Locked. It needs a key', 'gold')] : relics.chest && !had('chest') ? [row('The chest', 'Empty since you had it')] : []),
    ...(relics.key && !had('key') ? [row('The key', 'You have had it')] : []),
  ];
}

export function victoryScreen({ chamber, won, relics }: Victory, onward: () => void): Screen {
  const { motes, reclaimed, opened, slain } = won;
  return {
    name: 'victory',
    el: el(
      'div',
      { class: `screen outcome victory ${slain ? 'boss' : ''} ${won.found.length > 0 ? 'finds' : ''}`, style: `--after:${slain ? TOLD_AFTER.slain : TOLD_AFTER.won}ms` },
      el('div', { class: 'banner gold' }, el('h1', {}, slain ? 'Vigil Kept' : 'Chamber Stilled'), el('p', {}, chamber)),
      el(
        'section',
        { class: 'tally' },
        reclaimed > 0 && el('p', { class: 'banner pale' }, 'Motes Reclaimed'),
        won.found.length > 0 && foundList(won.found),
        el(
          'dl',
          {},
          row('Motes freed', count(motes - reclaimed)),
          reclaimed > 0 && row('From your remnant', count(reclaimed), 'pale'),
          !!relics.motes && row('Caches cut loose', count(relics.motes)),
          ...emptied(won, relics),
          !!relics.lever && row('The lever', opened ? 'Thrown' : 'Thrown already'),
          opened && row('Shortcut opened', opened.name, 'gold'),
          row('Motes carried', count(won.state.character.motes), 'sum'),
        ),
        button('Go on', onward, { look: 'main', cue: 'confirm', id: 'onward' }),
      ),
    ),
  };
}

export function deathScreen(chamber: string, { remnant, lost }: Died, onward: () => void): Screen {
  return {
    name: 'death',
    el: el(
      'div',
      { class: 'screen outcome death', style: `--after:${TOLD_AFTER.lost}ms` },
      el('div', { class: 'banner blood' }, el('h1', {}, 'The Light Fails')),
      el(
        'section',
        { class: 'tally' },
        remnant
          ? el('p', {}, el('b', {}, plural(remnant.motes, 'mote')), ` ${remnant.motes === 1 ? 'stays' : 'stay'} behind in ${chamber}. Come back and cut them loose.`)
          : el('p', {}, 'You carried nothing, and leave nothing behind.'),
        lost > 0 && el('p', { class: 'dim' }, `The ${plural(lost, 'mote')} you left before are gone for good.`),
        button('Wake', onward, { look: 'main', cue: 'none', id: 'onward' }),
      ),
    ),
  };
}
