// The two who can be dealt with: a merchant, for motes, and a smith, for shards. Whoever hears oaths is in ./oath.ts.
import { AREAS, WORDS } from '../data/areas';
import { MAX_PLUS } from '../data/tuning-gear';
import { nodeOf } from '../world/area';
import { loadoutOf } from '../world/character';
import { offers, reinforceCost, sellPrice } from '../world/gear';
import type { Character, GameState, Item, Keeper, OwnedSling } from '../world/types';
import { art, button, el } from './dom';
import { figureArt, itemArt } from './gear-art';
import { slingRow } from './equipment';
import { beyond, describe, effectsOf, isGoods, keyOf, nameOf, ownName, riteCost, sellable, slingName, wielding } from './gear-words';
import { changeLine, motes, plate, row, shards } from './pieces';
import type { Screen } from './shell';
import { compare, count, plural } from './words';

/** What a keeper has to say: `visits` counts this one, and `over` is whether the area's boss is dead. */
export function talkOf({ first, again, after }: Keeper, visits: number, over: boolean): string[] {
  if (visits <= 1) return first;
  const lines = over ? after : again;
  return lines[(visits - 2) % lines.length];
}

/** The one at the node stood at. */
export function keeperHere(game: GameState): { who: string; words: Keeper } | null {
  const node = nodeOf(AREAS[game.area], game.at);
  if (node.kind !== 'merchant' && node.kind !== 'smith' && node.kind !== 'oaths') return null;
  return { who: node.who, words: WORDS[game.area].keepers[node.who] };
}

/** `who` is a keeper's name or a wanderer's id. */
export const speech = (who: string, about: string, talk: string[]): HTMLElement =>
  el(
    'div',
    { class: 'speech' },
    art(figureArt(who)),
    el('div', {}, el('p', { class: 'about' }, about), el('div', { class: 'says', 'aria-live': 'polite' }, ...talk.map((line) => el('p', {}, line)))),
  );

export interface Dealing {
  /** What was last said. */
  talk: string[];
  side: 'buy' | 'sell';
  /** A ware's id, or `keyOf` a thing to sell. */
  chosen: string | null;
  /** Has just changed hands. */
  fresh: string | null;
}

export interface MerchantActions {
  turn(side: Dealing['side']): void;
  choose(id: string): void;
  buy(ware: string): void;
  sell(item: Item): void;
  leave(): void;
}

const held = ({ inventory }: Character, item: Item): string | undefined => (isGoods(item) && inventory[item.kind] > 0 ? `You have ${count(inventory[item.kind])}` : undefined);

/** What is for sale here, and the button for the one chosen. */
export function wares(game: GameState, { chosen, fresh }: Pick<Dealing, 'chosen' | 'fresh'>, on: Pick<MerchantActions, 'choose' | 'buy'>): { rows: HTMLElement[]; picked: Item; act: HTMLElement } {
  const { character } = game;
  const all = offers(game);
  const offer = all.find((o) => o.ware.id === chosen) ?? all.find((o) => o.buyable) ?? all[0];
  const rows = all.map(({ ware: { id, item }, price, left, owned }) => {
    const gone = owned || left === 0;
    const tag = owned ? undefined : left === 0 ? undefined : left !== null ? `${left} left` : held(character, item);
    const price_ = owned ? 'Owned' : left === 0 ? 'Gone' : motes(price);
    const short = beyond(character, item);
    const lines = [effectsOf(item).join(' '), item.kind === 'rite' && riteCost(item.id), short && el('span', { class: 'worse' }, short)];
    const node = row({ icon: itemArt(item), name: nameOf(item), tag, lines, side: price_ }, { id: `ware-${id}`, press: () => on.choose(id), chosen: id === offer.ware.id, fresh: id === fresh, dim: gone });
    if (!gone && price > character.motes) node.classList.add('dear');
    return node;
  });
  const { ware, price, left, owned, buyable } = offer;
  const why = owned ? 'You have it' : left === 0 ? 'None left' : buyable ? `Buy for ${count(price)}` : `${count(price - character.motes)} short`;
  const act = button(why, () => on.buy(ware.id), { look: 'main', cue: 'none', off: !buyable, id: 'confirm' });
  return { rows, picked: ware.item, act };
}

export function merchantScreen(game: GameState, { talk, side, chosen, fresh }: Dealing, on: MerchantActions): Screen {
  const { character } = game;
  const { who, words } = keeperHere(game)!;
  const goods = sellable(character);
  const tab = (to: Dealing['side'], label: string): HTMLElement => {
    const node = button(label, () => on.turn(to), { id: `tab-${to}` });
    node.className = 'tab';
    node.setAttribute('aria-pressed', String(side === to));
    return node;
  };

  let rows: HTMLElement[];
  let picked: Item | undefined;
  let act: HTMLElement | null = null;
  if (side === 'buy') {
    ({ rows, picked, act } = wares(game, { chosen, fresh }, on));
  } else {
    picked = goods.find((item) => keyOf(item) === chosen) ?? goods[0];
    rows = goods.map((item) =>
      row(
        { icon: itemArt(item), name: ownName(character, item), tag: held(character, item), lines: [effectsOf(item).join(' ')], side: motes(sellPrice(item)) },
        { id: `mine-${keyOf(item)}`, press: () => on.choose(keyOf(item)), chosen: item === picked },
      ),
    );
    if (picked) {
      const item = picked;
      act = button(`Sell for ${count(sellPrice(item))}`, () => on.sell(item), { look: 'main', cue: 'none', id: 'confirm' });
    } else rows = [el('p', { class: 'nothing' }, `You have nothing ${words.short} would take. What is in hand or worn stays with you.`)];
  }
  return {
    name: 'merchant',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear trade' },
      plate(who, motes(character.motes)),
      el('div', { class: 'list scrolls' }, speech(who, words.about, talk), el('div', { class: 'tabs' }, tab('buy', 'Buy'), tab('sell', 'Sell')), ...rows),
      el(
        'section',
        { class: 'card' },
        !!picked && el('p', { class: 'voice' }, describe(picked)),
        el('div', { class: act ? 'pair' : '' }, button('Leave', on.leave, { cue: 'back', id: 'leave' }), act),
      ),
    ),
  };
}

export interface SmithActions {
  choose(id: string): void;
  reinforce(id: string): void;
  /** To work lees into a sling that will take no more shards. */
  infuse(id: string): void;
  leave(): void;
}

export function smithScreen(game: GameState, { talk, chosen, fresh }: Pick<Dealing, 'talk' | 'chosen' | 'fresh'>, on: SmithActions): Screen {
  const { character } = game;
  const { who, words } = keeperHere(game)!;
  const { shards: have } = character.inventory;
  const owned = [character.sling, ...character.slings];
  const sling = owned.find((s) => s.id === chosen) ?? character.sling;
  const cost = reinforceCost(sling);
  const next: OwnedSling = { ...sling, plus: sling.plus + 1 };
  const then = reinforceCost(next);
  const short = (cost ?? 0) - have;
  const changes = cost === null ? [] : compare(loadoutOf(wielding(character, sling)), loadoutOf(wielding(character, next)));
  return {
    name: 'smith',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear trade' },
      plate(who, shards(have)),
      el(
        'div',
        { class: 'list scrolls' },
        speech(who, words.about, talk),
        ...owned.map((s) => slingRow(character, s, { id: s.id, press: () => on.choose(s.id), chosen: s === sling, fresh: s.id === fresh }, s === character.sling ? 'In hand' : undefined)),
      ),
      el(
        'section',
        { class: 'card' },
        el('h2', {}, cost === null ? slingName(sling) : `${slingName(sling)} → +${next.plus}`),
        cost === null
          ? el('p', { class: 'changes' }, el('span', {}, `Reinforced ${MAX_PLUS} times. It will take no more.`))
          : changeLine(changes, 'Too fine a change to show'),
        cost !== null && el('p', { class: 'swap' }, then === null ? 'It will take no more after this.' : `After this, +${next.plus + 1} costs ${plural(then, 'shard')}.`),
        el(
          'div',
          { class: 'pair' },
          button('Leave', on.leave, { cue: 'back', id: 'leave' }),
          cost === null && character.inventory.lees + (sling.infused ? 1 : 0) > 0 ? button('Work in lees', () => on.infuse(sling.id), { look: 'main', id: 'infuse' }) : button(cost === null ? 'Finished' : short > 0 ? `${plural(short, 'shard')} short` : [el('span', {}, 'Reinforce'), el('small', {}, plural(cost, 'shard'))], () => on.reinforce(sling.id), {
            look: 'main',
            cue: 'none',
            off: cost === null || short > 0,
            id: 'confirm',
          }),
        ),
      ),
    ),
  };
}
