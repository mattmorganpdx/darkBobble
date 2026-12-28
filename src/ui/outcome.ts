// What is laid over the field when a chamber ends.
import { WORDS } from '../data/areas';
import type { RelicKind } from '../sim/types';
import type { AreaSketch, Died, Finished, Found, Gain, GameState } from '../world/types';
import { PHIAL } from './art';
import { button, el } from './dom';
import { itemArt, slotArt } from './gear-art';
import { effectsOf, foundLines } from './gear-words';
import { oathBook } from './oath-book';
import { row as thing } from './pieces';
import type { Screen } from './shell';
import { count, GAINS, plural } from './words';

/** Milliseconds the banner has the screen to itself. */
export const TOLD_AFTER = { won: 1100, slain: 3800, lost: 2300 };

export interface Victory {
  chamber: string;
  won: Finished;
  relics: Partial<Record<RelicKind, number>>;
}

/** One that is `minor` gives up its place on a small screen. */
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

/** What is had for good: a card for each, over anything else that was found. */
const gainCards = (gains: Gain[]): HTMLElement[] =>
  gains.map((gain) => {
    const { name, does } = GAINS[gain];
    const card = thing({ icon: gain === 'phial' ? PHIAL : slotArt(false), name, lines: [does] });
    card.classList.add('gain');
    return card;
  });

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
      { class: `screen outcome victory ${slain ? 'boss' : ''} ${won.found.length + won.gains.length > 0 ? 'finds' : ''}`, style: `--after:${slain ? TOLD_AFTER.slain : TOLD_AFTER.won}ms` },
      el('div', { class: 'banner gold' }, el('h1', {}, slain ? 'Vigil Kept' : 'Chamber Stilled'), el('p', {}, chamber)),
      el(
        'section',
        { class: 'tally' },
        reclaimed > 0 && el('p', { class: 'banner pale' }, 'Motes Reclaimed'),
        ...gainCards(won.gains),
        won.found.length > 0 && foundList(won.found),
        el(
          'dl',
          {},
          row('Motes freed', count(motes - reclaimed)),
          reclaimed > 0 && row('From your remnant', count(reclaimed), 'pale'),
          !!relics.motes && row('Caches cut loose', count(relics.motes)),
          ...emptied(won, relics),
          won.phialLeft && row('The phial', 'Hanging there still'),
          !!relics.lever && row('The lever', opened ? 'Thrown' : 'Thrown already'),
          opened && row('Shortcut opened', opened.name, 'gold'),
          !!won.oath && row('Your oath', oathBook().newsWords(won.oath), won.oath.rank === null ? '' : 'gold'),
          row('Motes carried', count(won.state.character.motes), 'sum'),
        ),
        button('Go on', onward, { look: 'main', cue: 'confirm', id: 'onward' }),
      ),
    ),
  };
}

/** What it is to begin the next cycle. */
export const LIGHT_AGAIN = 'Light them again';

export interface ClosingActions {
  descend(): void;
  /** Ends the cycle. */
  turn(): void;
  stay(): void;
}

/**
 * After a boss: what became of it, how the Vigil has gone so far, and the way down, to `below` if there is anything there. The
 * area stays open. After the last boss it is the ending, and the way back to the top, with a `note` of what that will change.
 */
export function closingScreen({ area, character, tally, cycle }: GameState, below: AreaSketch | null, note: HTMLElement | null, on: ClosingActions): Screen {
  const { epitaph, descent, ending } = WORDS[area];
  const end = below ? undefined : ending;
  const onward = (label: string, note: string, go: () => void, id: string): HTMLElement =>
    el('div', { class: 'buttons' }, button([el('span', {}, label), el('small', {}, note)], go, { look: 'main', cue: 'none', id }), button('Not yet', on.stay, { cue: 'back', id: 'onward' }));
  const { title, lines } = epitaph;
  return {
    name: below ? 'descent' : 'closing',
    cloth: true,
    el: el(
      'div',
      { class: 'screen closing', style: '--after:900ms' },
      el('div', { class: 'tale' }, el('h1', {}, title), ...[...lines, ...(end?.lines ?? [below ? descent.down : descent.shut])].map((line) => el('p', {}, line))),
      el(
        'section',
        { class: 'tally' },
        el(
          'dl',
          {},
          row('Motes freed, in all', count(character.lifetimeMotes), 'gold'),
          row('Deaths', count(tally.deaths)),
          row('Turns', count(tally.turns), end && 'minor'),
          row('Level', count(character.level), end && 'minor'),
          !!end && row('Cycle', count(cycle)),
        ),
        el('p', { class: 'dim' }, end?.turn ?? descent.after),
        !!end && note,
        below
          ? onward('Descend', below.name, on.descend, 'descend')
          : end
            ? onward(LIGHT_AGAIN, `Cycle ${count(cycle + 1)} begins`, on.turn, 'turn')
            : button('Go back up', on.stay, { look: 'main', cue: 'confirm', id: 'onward' }),
      ),
    ),
  };
}

/** A record broken, said quietly. */
export const recordNote = (line: string): HTMLElement => el('p', { class: 'record' }, line);

/** `hint` is a first-time hint to put under the rest, `records` what the run came to that none had before, and `also` something more to press. */
export function deathScreen(chamber: string, { remnant, lost }: Died, hint: string | null, onward: () => void, records: string[] = [], also: HTMLElement | null = null): Screen {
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
        ...records.map(recordNote),
        hint && el('p', { class: 'lesson' }, hint),
        also,
        button('Wake', onward, { look: 'main', cue: 'none', id: 'onward' }),
      ),
    ),
  };
}
