// Oaths: where they are sworn, one order and what it asks, and the same to read anywhere else.
import { OATH_RANKS, OATHS } from '../data/oaths';
import { keptOf, oathCost, progressOf, tasksAhead, type Standing } from '../world/oaths';
import type { GameState, OathTask } from '../world/types';
import { button, el } from './dom';
import { itemArt, oathArt } from './gear-art';
import { effectsOf, nameOf } from './gear-words';
import { aboutOf, bonusWords, rankWords, taskWords } from './oath-words';
import { heading, motes, plate, row } from './pieces';
import type { Screen } from './shell';
import { keeperHere, speech } from './trade';
import { count, plural } from './words';


function taskRow(state: Standing, id: string, task: OathTask): HTMLElement {
  const at = progressOf(state, id, task);
  const done = at >= task.goal;
  return el(
    'div',
    { class: `task ${done ? 'done' : ''}`, style: `--at:${(100 * at) / task.goal}%` },
    el('span', {}, taskWords(task)),
    el('b', {}, done ? 'Done' : `${count(at)} of ${count(task.goal)}`),
  );
}

/** What is asked for the next rank, and how far each part of it has come. */
function asked(state: Standing, id: string): HTMLElement[] {
  const tasks = tasksAhead(state.character, id);
  if (tasks.length === 0) return [heading('Every rank is earned'), el('p', { class: 'note' }, 'Nothing more is asked of you.')];
  const done = tasks.filter((task) => progressOf(state, id, task) >= task.goal).length;
  return [heading(`For rank ${keptOf(state.character, id).rank + 1}`, `${done} of ${tasks.length} done`), ...tasks.map((task) => taskRow(state, id, task)), ...(done === tasks.length ? [el('p', { class: 'note' }, 'Win one chamber more under the oath, and the rank is yours.')] : [])];
}

/** The oath sworn, for a sheet. */
export function oathSection(state: Standing): HTMLElement[] {
  const { oath } = state.character;
  if (oath === null) return [];
  const { rank } = keptOf(state.character, oath);
  return [
    el('p', { class: 'kind' }, rankWords(rank)),
    el('h2', {}, OATHS[oath].name),
    el(
      'div',
      { class: 'pack scrolls' },
      row({ icon: oathArt(oath), name: 'Standing bonus', lines: [rank > 0 ? bonusWords(oath, rank) : `It comes with the first rank. ${bonusWords(oath, 1)}`] }),
      ...asked(state, oath),
      el('p', { class: 'note' }, 'Counted when a chamber is won.'),
    ),
  ];
}

export interface OathsActions {
  open(id: string): void;
  leave(): void;
}

/** Every order, at the place where they are sworn to. */
export function oathsScreen(game: GameState, talk: string[], on: OathsActions): Screen {
  const { character } = game;
  const { who, words } = keeperHere(game)!;
  const cost = oathCost(character);
  return {
    name: 'oaths',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear trade' },
      plate(who, motes(character.motes)),
      el(
        'div',
        { class: 'list scrolls' },
        speech(who, words.about, talk),
        ...Object.values(OATHS).map(({ id, name }) => {
          const { rank } = keptOf(character, id);
          const isSworn = character.oath === id;
          const node = row(
            { icon: oathArt(id), name, tag: isSworn ? 'Sworn' : Object.hasOwn(character.oaths, id) ? 'Set aside' : undefined, lines: [bonusWords(id, Math.max(1, rank))], side: rank > 0 ? `${rank} of ${OATH_RANKS}` : undefined },
            { id: `oath-${id}`, press: () => on.open(id) },
          );
          if (isSworn) node.classList.add('sworn');
          return node;
        }),
      ),
      el(
        'section',
        { class: 'card' },
        el('p', { class: 'swap' }, character.oath === null ? 'One at a time. The first costs nothing.' : `One at a time. To change costs ${plural(cost, 'mote')}, and what you have done is kept.`),
        button('Leave', on.leave, { cue: 'back', id: 'leave' }),
      ),
    ),
  };
}

export interface OathActions {
  swear(): void;
  back(): void;
}

/** One order: what it is, what it gives, and what it asks. */
export function oathScreen(game: GameState, id: string, on: OathActions): Screen {
  const { character } = game;
  const { name, rewards } = OATHS[id];
  const { rank } = keptOf(character, id);
  const isSworn = character.oath === id;
  const cost = oathCost(character);
  const short = cost - character.motes;
  const label = isSworn ? 'Sworn' : short > 0 ? `${count(short)} short` : cost > 0 ? [el('span', {}, 'Swear'), el('small', {}, plural(cost, 'mote'))] : 'Swear';
  return {
    name: 'oath',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear' },
      plate(name, motes(character.motes)),
      el(
        'div',
        { class: 'list scrolls' },
        el('p', { class: 'voice' }, aboutOf(id)),
        heading('Standing bonus', rankWords(rank)),
        rank > 0 && el('p', { class: 'gift' }, bonusWords(id, rank)),
        rank < OATH_RANKS && el('p', { class: 'gift next' }, el('b', {}, `At rank ${rank + 1}: `), bonusWords(id, rank + 1)),
        ...asked(game, id),
        rank < OATH_RANKS && el('p', { class: 'note' }, 'Only what you do under the oath is counted, and only in a chamber you win.'),
        heading('Given by the order'),
        ...rewards.map((reward) => {
          const node = row({ icon: itemArt(reward.item), name: nameOf(reward.item), tag: rank >= reward.rank ? 'Given' : `At rank ${reward.rank}`, lines: [effectsOf(reward.item).join(' ')] });
          if (rank < reward.rank) node.classList.add('none');
          return node;
        }),
      ),
      el('section', { class: 'card' }, el('div', { class: 'pair' }, button('Back', on.back, { cue: 'back', id: 'back' }), button(label, on.swear, { look: 'main', cue: 'none', off: isSworn || short > 0, id: 'confirm' }))),
    ),
  };
}
