import { sketchOf } from '../data/areas';
import type { GameState } from '../world/types';
import { lanternArt } from './art';
import { art, button, el } from './dom';
import type { Screen } from './shell';
import { counter } from './words';

export interface TitleActions {
  resume(): void;
  begin(): void;
  sound(): void;
}

export function titleScreen(saved: GameState | null, on: TitleActions): Screen {
  const where = saved && sketchOf(saved.area);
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
            [el('span', {}, 'Continue'), el('small', {}, `${where!.name} · Level ${saved.character.level}${saved.cycle > 1 ? ` · Cycle ${saved.cycle}` : ''}${saved.battle ? ' · Mid-chamber' : ''}`)],
            on.resume,
            { look: 'main', cue: 'confirm', id: 'continue' },
          ),
        button('New Vigil', on.begin, { look: saved ? 'plain' : 'main', cue: saved ? 'tap' : 'confirm', id: 'new' }),
        button('Sound', on.sound, { id: 'sound' }),
      ),
    ),
  };
}
