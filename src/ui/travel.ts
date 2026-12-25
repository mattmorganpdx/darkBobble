// From one lit Lantern to another: every one there is, by area, and where the remnant hangs.
import { sketchOf } from '../data/areas';
import { nodeOf } from '../world/area';
import { litLanterns } from '../world/travel';
import type { GameState } from '../world/types';
import { iconArt } from './art';
import { button, el } from './dom';
import { heading, plate, row } from './pieces';
import type { Screen } from './shell';
import { count } from './words';

export interface Destination {
  area: string;
  node: string;
}
const keyOf = ({ area, node }: Destination): string => `${area}/${node}`;

export interface TravelActions {
  choose(to: Destination): void;
  go(to: Destination): void | Promise<void>;
  back(): void;
}

/** Whether there is anywhere to go. */
export const canCross = (game: GameState): boolean => litLanterns(game).reduce((n, { lanterns }) => n + lanterns.length, 0) > 1;

export function travelScreen(game: GameState, chosen: Destination | null, on: TravelActions): Screen {
  const { remnant } = game;
  const here = keyOf({ area: game.area, node: game.at });
  const lit = litLanterns(game);
  const all = lit.flatMap(({ area, lanterns }) => lanterns.map((n): Destination => ({ area: area.id, node: n.id })));
  // The one last come from is not known, so the first in the list that is not here.
  const to = chosen ?? all.find((d) => keyOf(d) !== here)!;
  const rows = lit.flatMap(({ area, lanterns }) => [
    heading(area.name, remnant?.area === area.id ? `Your remnant: ${count(remnant.motes)}` : undefined),
    ...lanterns.map((n) => {
      const at: Destination = { area: area.id, node: n.id };
      const isHere = keyOf(at) === here;
      const node = row({ icon: iconArt('lantern').replace('class="icon"', 'class="thing lit"'), name: n.name, side: isHere && 'You are here' }, { id: `to-${n.id}`, press: () => !isHere && on.choose(at), chosen: keyOf(at) === keyOf(to), dim: isHere });
      return node;
    }),
  ]);
  return {
    name: 'travel',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear travel' },
      plate('Travel by the light'),
      el('div', { class: 'list scrolls' }, ...rows),
      el(
        'section',
        { class: 'card' },
        el('h2', {}, nodeOf(sketchOf(to.area)!, to.node).name),
        el('p', { class: 'swap' }, 'You will wake there from now on. It is not a rest.'),
        el('div', { class: 'pair' }, button('Back', on.back, { cue: 'back', id: 'back' }), button('Travel', () => void on.go(to), { look: 'main', cue: 'none', id: 'confirm' })),
      ),
    ),
  };
}
