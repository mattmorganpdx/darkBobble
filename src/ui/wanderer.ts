// Somebody met on the way down: what they say, what they give, what they would have of you, and what they sell.
import type { Found, GameState } from '../world/types';
import { askedFor, wandererAt } from '../world/wanderers';
import { button, el } from './dom';
import { itemArt } from './gear-art';
import { nameOf } from './gear-words';
import { foundList } from './outcome';
import { motes, plate, row } from './pieces';
import type { Screen } from './shell';
import { speech, wares, type Dealing } from './trade';
import { count } from './words';

export interface Talk extends Pick<Dealing, 'chosen' | 'fresh'> {
  lines: string[];
  /** What they have just put in your hands. */
  found: Found[];
}

export interface WandererActions {
  give(): void;
  choose(ware: string): void;
  buy(ware: string): void;
  leave(): void;
}

/** Only for where there is somebody: ask `wandererAt`. They stay for as long as the player does. */
export function wandererScreen(game: GameState, { lines, found, chosen, fresh }: Talk, on: WandererActions): Screen {
  const { def, stage } = wandererAt(game)!;
  const asks = askedFor(game);
  const shelf = stage.sells ? wares(game, { chosen, fresh }, on) : null;
  const have = asks ? game.character.inventory[asks.item.kind] : 0;
  const give = asks && button(asks.canGive ? 'Give it' : 'Not enough', on.give, { look: 'main', cue: 'none', off: !asks.canGive, id: 'give' });
  return {
    name: 'wanderer',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear trade wanderer' },
      plate(def.name, !!shelf && motes(game.character.motes)),
      el(
        'div',
        { class: 'list scrolls' },
        speech(def.id, def.about, lines),
        found.length > 0 && foundList(found),
        asks && el('p', { class: 'ask' }, asks.line),
        asks && row({ icon: itemArt(asks.item), name: nameOf(asks.item), lines: [have > 0 ? `You have ${count(have)}` : 'You have none'], side: `Asks for ${count(asks.item.count)}` }),
        // The foot of the screen is for buying, if there is anything to buy.
        !!shelf && give,
        ...(shelf?.rows ?? []),
      ),
      el(
        'section',
        { class: 'card' },
        el(
          'div',
          { class: give || shelf ? 'pair' : '' },
          button('Leave', on.leave, { cue: 'back', id: 'leave' }),
          shelf ? shelf.act : give,
        ),
      ),
    ),
  };
}
