import { sketchOf } from '../data/areas';
import { WELL_NAME } from '../data/well-head';
import { isWellOpen } from '../world/place';
import type { GameState } from '../world/types';
import { lanternArt } from './art';
import { art, button, el } from './dom';
import type { Screen } from './shell';
import { count, counter } from './words';

export interface TitleActions {
  resume(): void;
  begin(): void;
  sound(): void;
  /** To the head of the Deepwell. */
  well(): void;
  records(): void;
}

export function titleScreen(saved: GameState | null, on: TitleActions): Screen {
  const where = saved && (saved.well.run ? `${WELL_NAME}, floor ${count(saved.well.run.cleared + 1)}` : sketchOf(saved.area)!.name);
  return {
    name: 'title',
    cloth: true,
    el: el(
      'div',
      { class: 'screen title' },
      art(lanternArt(true)),
      el('h1', {}, 'Ashen', el('br'), 'Vigil'),
      el('p', { class: 'motto' }, 'The lanterns have gone out. Go down.'),
      saved &&
        el(
          'p',
          { class: 'score' },
          el('small', {}, 'Motes freed'),
          el('b', {}, counter(saved.character.lifetimeMotes)),
        ),
      el(
        'div',
        { class: 'buttons' },
        saved &&
          button(
            [el('span', {}, 'Continue'), el('small', {}, `${where} · Level ${saved.character.level}${saved.cycle > 1 ? ` · Cycle ${saved.cycle}` : ''}${saved.battle ? ' · Mid-chamber' : ''}`)],
            on.resume,
            { look: 'main', cue: 'confirm', id: 'continue' },
          ),
        saved &&
          isWellOpen(saved) &&
          !saved.well.run &&
          button([el('span', {}, WELL_NAME), el('small', {}, saved.battle ? 'Not with a chamber half done' : 'Down, for as long as you can')], on.well, { off: !!saved.battle, id: 'well' }),
        button('New Vigil', on.begin, { look: saved ? 'plain' : 'main', cue: saved ? 'tap' : 'confirm', id: 'new' }),
        saved ? el('div', { class: 'pair' }, button('Records', on.records, { id: 'records' }), button('Sound', on.sound, { id: 'sound' })) : button('Sound', on.sound, { id: 'sound' }),
      ),
    ),
  };
}
