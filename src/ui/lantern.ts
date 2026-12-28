import { AREAS } from '../data/areas';
import { nodeOf } from '../world/area';
import { canLevelUp, levelCost } from '../world/character';
import { isKindled } from '../world/progress';
import { STATS, type Character, type GameState, type Stat } from '../world/types';
import { lanternArt } from './art';
import { art, button, el } from './dom';
import type { Screen } from './shell';
import { canCross } from './travel';
import { vitals } from './vitals';
import { count, nextLevel, nextPoint, nextRiteSlot, STAT_WORDS, type Change } from './words';

export interface LanternActions {
  rest(): void;
  levelUp(): void;
  equip(): void;
  travel(): void;
  leave(): void;
}

/** A slot stands empty, and there is something to put in it. */
const hasRoom = ({ charms, equippedCharms, charmSlots }: Character): boolean => equippedCharms.length < Math.min(charmSlots, charms.length);

/** `news` is what has just happened: a waking, a rest. `kindling` plays the lighting and its banner. */
export function lanternScreen(game: GameState, news: string[], kindling: boolean, on: LanternActions): Screen {
  const node = nodeOf(AREAS[game.area], game.at);
  const lit = isKindled(game, node);
  const words = news.length > 0 ? news : [lit && hasRoom(game.character) ? 'You have room to wear one charm more.' : lit ? 'The flame leans toward you.' : 'The oil is old, but there is oil.'];
  return {
    name: 'lantern',
    cloth: true,
    el: el(
      'div',
      { class: `screen lantern ${kindling ? 'kindling' : ''}` },
      el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, node.name)), vitals(game)),
      el('div', { class: 'hang' }, art(lanternArt(lit)), kindling && el('p', { class: 'banner gold' }, 'Lantern Kindled')),
      el(
        'section',
        { class: 'card' },
        el('div', { class: 'news' }, ...words.map((line) => el('p', {}, line))),
        el(
          'div',
          { class: 'buttons' },
          button(
            [el('span', {}, lit ? 'Rest' : 'Kindle the Lantern'), el('small', {}, 'Heals you and fills your phials. The chambers here fill again.')],
            on.rest,
            { look: 'main', cue: 'none', id: 'rest' },
          ),
          el(
            'div',
            { class: 'pair' },
            button('Level up', on.levelUp, { off: !lit, id: 'levelup' }),
            button('Equipment', on.equip, { off: !lit, id: 'equipment' }),
          ),
          el(
            'div',
            { class: 'pair' },
            button('Travel', on.travel, { off: !lit || !canCross(game), id: 'travel' }),
            button('Leave', on.leave, { cue: 'back', id: 'leave' }),
          ),
        ),
      ),
    ),
  };
}

export interface LevelActions {
  choose(stat: Stat): void;
  confirm(stat: Stat): void;
  back(): void;
}

export function levelScreen({ character }: GameState, chosen: Stat, raised: Stat | null, on: LevelActions): Screen {
  const cost = levelCost(character.level);
  const short = cost - character.motes;
  const told = (changes: Change[]) => changes.flatMap(({ label, from, to }, i) => [i > 0 && el('i', {}, ' · '), `${label} ${from} → `, el('b', {}, to)]);
  const anyway = nextLevel(character);
  const rows = STATS.map((stat) => {
    const { name, does } = STAT_WORDS[stat];
    const changes = nextPoint(character, stat);
    const slotAt = stat === 'attunement' ? nextRiteSlot(character) : null;
    const effect = el(
      'small',
      {},
      ...told(changes),
      changes.length === 0 && 'Too fine a change to show',
      // Said until it is the very next point, when the change itself is shown.
      slotAt !== null && slotAt > character.stats[stat] + 1 && ` · Next rite slot at ${slotAt}`,
    );
    const row = button(
      [el('span', { class: 'name' }, name), el('span', { class: 'value' }, String(character.stats[stat])), el('em', {}, does), effect],
      () => on.choose(stat),
      { id: stat },
    );
    row.className = `stat ${stat === raised ? 'raised' : ''}`;
    row.setAttribute('aria-pressed', String(stat === chosen));
    return row;
  });
  return {
    name: 'levelup',
    cloth: true,
    el: el(
      'div',
      { class: 'screen levelup' },
      el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, 'Level up'))),
      el('div', { class: 'stats scrolls' }, anyway.length > 0 && el('p', { class: 'anyway' }, el('em', {}, 'Any level'), ' ', ...told(anyway)), ...rows),
      el(
        'section',
        { class: 'card' },
        el(
          'dl',
          { class: 'price' },
          el('div', {}, el('dt', {}, 'Level'), el('dd', {}, `${character.level} → ${character.level + 1}`)),
          el('div', { class: short > 0 ? 'short' : '' }, el('dt', {}, 'Cost'), el('dd', {}, count(cost))),
          el('div', {}, el('dt', {}, 'Carried'), el('dd', {}, count(character.motes))),
        ),
        el(
          'div',
          { class: 'buttons' },
          button(short > 0 ? `${count(short)} motes short` : `Raise ${STAT_WORDS[chosen].name}`, () => on.confirm(chosen), {
            look: 'main',
            cue: 'none',
            off: !canLevelUp(character, chosen),
            id: 'confirm',
          }),
          button('Back', on.back, { cue: 'back', id: 'back' }),
        ),
      ),
    ),
  };
}
