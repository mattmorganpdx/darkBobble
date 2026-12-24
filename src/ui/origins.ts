// Who to be: six cards side by side, to swipe through or to pick from the row of emblems under them.
import { ORIGINS } from '../data/origins';
import { ORIGIN_IDS, STATS, type OriginId } from '../world/types';
import { PHIAL } from './art';
import { art, button, el } from './dom';
import { emblemArt, itemArt } from './gear-art';
import { effectsOf, kitOf, nameOf } from './gear-words';
import { plate } from './pieces';
import type { Screen } from './shell';
import { plural, STAT_WORDS } from './words';

export interface OriginActions {
  begin(origin: OriginId): void;
  back(): void;
}

/** What a full bar stands for. */
const BAR_MOST = 18;
/** Where every stat of the plainest origin is. */
const EVEN = 10;

export class OriginScreen implements Screen {
  readonly name = 'origins';
  readonly cloth = true;
  readonly el: HTMLElement;
  private readonly cards = ORIGIN_IDS.map((id) => this.card(id));
  private readonly deck = el('div', { class: 'deck' }, ...this.cards);
  private readonly picks: HTMLButtonElement[];
  private readonly confirm = el('div', { class: 'pair' });
  private chosen = -1;
  /** The card a tap is scrolling to. Those passed on the way are not chosen. */
  private heading: number | null = null;

  constructor(private readonly on: OriginActions) {
    this.picks = ORIGIN_IDS.map((id, i) => {
      const pick = button(art(emblemArt(id)), () => this.goTo(i), { id });
      pick.className = 'pick';
      pick.setAttribute('aria-label', ORIGINS[id].name);
      return pick;
    });
    this.cards.forEach((card, i) => card.addEventListener('click', () => i !== this.chosen && this.goTo(i)));
    this.deck.addEventListener('pointerdown', () => (this.heading = null));
    this.deck.addEventListener('scroll', () => this.scrolled(), { passive: true });
    this.el = el('div', { class: 'screen origins' }, plate('Who were you?'), this.deck, el('section', { class: 'card' }, el('div', { class: 'picks' }, ...this.picks), this.confirm));
    this.choose(0);
  }

  private card(id: OriginId): HTMLElement {
    const { name, description, stats, phials } = ORIGINS[id];
    return el(
      'article',
      { class: 'origin' },
      el('div', { class: 'medal' }, art(emblemArt(id))),
      el('h2', {}, name),
      el('p', { class: 'voice' }, description),
      el(
        'dl',
        { class: 'spread' },
        ...STATS.map((stat) => {
          const look = stats[stat] > EVEN ? 'high' : stats[stat] < EVEN ? 'low' : '';
          return el(
            'div',
            { class: look },
            el('dt', {}, STAT_WORDS[stat].name),
            el('dd', {}, el('i', { style: `width:${Math.min(100, (100 * stats[stat]) / BAR_MOST)}%` }), el('b', {}, String(stats[stat]))),
          );
        }),
      ),
      el(
        'ul',
        { class: 'kit' },
        ...kitOf(id).map((item) => el('li', {}, art(itemArt(item)), el('span', {}, el('b', {}, nameOf(item)), ` ${effectsOf(item).join(' ')}`))),
        el('li', {}, art(PHIAL), el('span', {}, el('b', {}, plural(phials, 'phial')), id === 'wretch' ? ' And nothing else.' : '')),
      ),
    );
  }

  private goTo(i: number): void {
    this.heading = i;
    const card = this.cards[i];
    this.deck.scrollTo({ left: card.offsetLeft - (this.deck.clientWidth - card.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    this.choose(i);
  }

  private scrolled(): void {
    const { deck, cards } = this;
    const middle = deck.scrollLeft + deck.clientWidth / 2;
    const off = cards.map((card) => Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle));
    const nearest = off.indexOf(Math.min(...off));
    if (this.heading === null) this.choose(nearest);
    else if (nearest === this.heading) this.heading = null;
  }

  private choose(i: number): void {
    if (i === this.chosen) return;
    this.chosen = i;
    const id = ORIGIN_IDS[i];
    this.picks.forEach((pick, k) => pick.setAttribute('aria-pressed', String(k === i)));
    this.cards.forEach((card, k) => card.classList.toggle('chosen', k === i));
    this.confirm.replaceChildren(
      button('Back', this.on.back, { cue: 'back', id: 'back' }),
      button(ORIGINS[id].name, () => this.on.begin(id), { look: 'main', cue: 'none', id: 'begin' }),
    );
    this.confirm.lastElementChild!.setAttribute('aria-label', `Begin as the ${ORIGINS[id].name}`);
  }
}
