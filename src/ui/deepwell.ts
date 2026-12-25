// The Deepwell's screens: the head of the well, the card between floors, its Lanterns, and the records.
import { sketchOf } from '../data/areas';
import { WALLS } from '../data/deepwell';
import { MILESTONES, passed } from '../data/milestones';
import { WELL_NAME } from '../data/well-head';
import { ENEMIES } from '../data/enemies';
import { ORIGINS } from '../data/origins';
import { STRETCH } from '../data/tuning-deepwell';
import { LIFETIME_CAP } from '../data/tuning-character';
import { canBeginAt, floorOf, longWay } from '../world/deepwell';
import { floorName, turnsAt } from '../world/floors';
import { hasLantern, wellRemnant } from '../world/place';
import { deepestOf, inAll } from '../world/records';
import { ORIGIN_IDS, type Floor, type GameState, type Reached, type RecordKind, type Records, type WellTurn } from '../world/types';
import { flameArt, iconArt, lanternArt, MENU } from './art';
import { art, button, el } from './dom';
import { PACK } from './gear-art';
import { recordNote } from './outcome';
import { heading, plate } from './pieces';
import type { Screen } from './shell';
import { vitals } from './vitals';
import { wellArt } from './well-art';
import { count, counter, goalOf, plural } from './words';

export const floorGoal = ({ params, isBoss, warden }: Floor): string => goalOf(params.goal, isBoss ? warden : undefined);

/** Where a run began, for beside how deep it got. */
export const cameFrom = ({ began }: Reached): string => (began === 0 ? 'from the top' : `from floor ${count(began + 1)}`);

/** What to say of the records a run has just broken. Nothing much. */
export function recordLines(kinds: RecordKind[], floor: number, turns: number): string[] {
  const deeper = kinds.includes('fromTop') ? `Floor ${count(floor)}, all the way from the top. No one of yours has done it before.` : kinds.includes('deepest') ? `Floor ${count(floor)}. You had not been so deep.` : null;
  return [...(deeper ? [deeper] : []), ...(!deeper && kinds.includes('turns') ? [`${plural(turns, 'turn')} in one descent. You had not lasted so long.`] : [])];
}

const deepestIn = (records: Records): number => deepestOf(records)?.floor ?? 0;

/** What to say of the marks passed between one state and the next: only the deepest, if there are several. */
export function milestoneLines(before: Pick<GameState, 'records'>, after: Pick<GameState, 'records'>): string[] {
  const now = passed(deepestIn(after.records));
  const last = now.at(-1);
  return last && now.length > passed(deepestIn(before.records)).length ? [`${last.title}. That is you, from floor ${count(last.floor)}. There is a mark on the rim for it.`] : [];
}

/** What a long run is worth, once it is worth anything. */
function longWayLine(game: Pick<GameState, 'well'>): string | null {
  const more = Math.round(100 * (longWay(game) - 1));
  return more > 0 ? `The long way down: ${count(more)}% more motes, until you come up.` : null;
}

const underFloor = (floor: number): string => `Lantern Under Floor ${count(floor)}`;

/** Each rule in force: what it is called, and exactly what it does. */
export const turnList = (turns: WellTurn[]): HTMLElement | null => (turns.length === 0 ? null : el('ul', { class: 'turns' }, ...turns.map(({ name, does }) => el('li', {}, el('b', {}, name), ' ', does))));

export interface HeadActions {
  /** Look at beginning under another floor. */
  choose(began: number): void;
  goDown(began: number): void;
  records(): void;
  leave(): void;
}

/** Looking down it: where to begin, what is down there, and how deep this origin has been. */
export function wellScreen(game: GameState, began: number, on: HeadActions): Screen {
  const { lit } = game.well;
  const { origin } = game.character;
  const best = game.records.deepest[origin];
  const lost = wellRemnant(game);
  const step = (label: string, to: number, id: string, said: string): HTMLElement => {
    const node = button(label, () => on.choose(to), { off: to === began || !canBeginAt(game, to), id });
    node.setAttribute('aria-label', said);
    return node;
  };
  return {
    name: 'well',
    cloth: true,
    el: el(
      'div',
      { class: 'screen well' },
      plate(WELL_NAME),
      el('div', { class: 'hang' }, art(wellArt(lit / STRETCH, passed(deepestIn(game.records)).length))),
      el(
        'section',
        { class: 'card' },
        el('p', { class: 'kind' }, began === 0 ? 'From the top' : `From the ${underFloor(began)}`),
        el('h2', {}, `${floorName(began + 1)} first`),
        el('p', {}, best ? `Your deepest as ${withArticle(ORIGINS[origin].name)}: floor ${count(best.floor)}, ${cameFrom(best)}.` : 'Nobody has come back to say how far it goes.'),
        lost && el('p', { class: 'pale' }, `Your remnant hangs on floor ${count(lost.floor)}: ${plural(lost.motes, 'mote')}. Until you have it, this is the same well.`),
        lit > 0 &&
          el(
            'div',
            { class: 'steps' },
            step('Top', 0, 'top', 'Begin at the top'),
            step('Up', began - STRETCH, 'up', 'Begin one Lantern higher'),
            step('Down', began + STRETCH, 'down', 'Begin one Lantern lower'),
            step('Last', lit, 'last', 'Begin at the deepest Lantern lit'),
          ),
        el(
          'div',
          { class: 'buttons' },
          button([el('span', {}, 'Go down'), el('small', {}, 'Rested. Only a Lantern will let you out again.')], () => on.goDown(began), { look: 'main', cue: 'none', id: 'go' }),
          el('div', { class: 'pair' }, button('Records', on.records, { id: 'records' }), button('Leave', on.leave, { cue: 'back', id: 'leave' })),
        ),
      ),
    ),
  };
}

const withArticle = (name: string): string => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;

/** The five floors between two Lanterns, on their rope, with where the player is. */
function rope(game: GameState, next: Floor): HTMLElement {
  const first = next.number - ((next.number - 1) % STRETCH);
  const lost = wellRemnant(game);
  const knots = Array.from({ length: STRETCH }, (_, i) => {
    const number = first + i;
    const state = number < next.number ? 'done' : number === next.number ? 'next' : 'below';
    const kind = hasLantern(number) ? 'elite' : 'chamber';
    return el(
      'li',
      { class: `knot ${state} ${kind}` },
      el('span', { class: 'number' }, count(number)),
      art(iconArt(number === next.number && next.kind === 'treasure' ? 'treasure' : kind)),
      number === next.number && art(flameArt('you')),
      lost?.floor === number && art(flameArt('remnant')),
      el('span', { class: 'at' }, state === 'done' ? 'Stilled' : hasLantern(number) ? 'Kept' : state === 'next' ? 'Here' : ''),
    );
  });
  const light = el('li', { class: `knot lantern ${first + STRETCH - 1 <= game.well.lit ? 'lit' : ''}` }, el('span', { class: 'number' }), art(iconArt('lantern')), el('span', { class: 'at' }, 'A Lantern'));
  return el('ol', { class: 'rope', 'aria-label': `Floors ${first} to ${first + STRETCH - 1}, and the Lantern under them` }, ...knots, light);
}

export interface FloorActions {
  enter(): void;
  /** Back to the Lantern stood at, or out, if the run has not begun. */
  back(): void;
  pack(): void;
  menu(): void;
}

const KIND = { chamber: 'Chamber', treasure: 'Treasure', warden: 'Warden' };

/** Between two floors: the next one, and what holds on it. */
export function floorScreen(game: GameState, on: FloorActions): Screen {
  const floor = floorOf(game)!;
  const { number, host, kind, warden, turns } = floor;
  const { cleared, began } = game.well.run!;
  const walls = WALLS[host] ?? WALLS.other;
  const lost = wellRemnant(game);
  const header = el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, floorName(number)), button(art(PACK), on.pack, { id: 'pack' }), button(art(MENU), on.menu, { id: 'menu' })), vitals(game));
  header.querySelector('[data-id=menu]')!.setAttribute('aria-label', 'Menu');
  header.querySelector('[data-id=pack]')!.setAttribute('aria-label', 'What you carry');
  const isNew = number === began + 1 || hasLantern(cleared);
  const enter = button('Enter', on.enter, { look: 'main', cue: 'none', id: 'go' });
  const canGoBack = cleared === 0 || hasLantern(cleared);
  return {
    name: 'floor',
    cloth: true,
    el: el(
      'div',
      { class: 'screen floor' },
      header,
      el('div', { class: 'hang' }, rope(game, floor)),
      el(
        'section',
        { class: 'card' },
        el('p', { class: 'kind' }, [KIND[kind], floorGoal(floor)].join(' · ')),
        el('h2', {}, warden ? `Kept by ${ENEMIES[warden].name.replace(/^The /, 'the ')}` : (sketchOf(host)?.name.replace(/^The (.*)$/, 'Under the $1') ?? floorName(number))),
        el('p', {}, walls[number % walls.length]),
        lost?.floor === number && el('p', { class: 'pale' }, `Your remnant hangs here: ${plural(lost.motes, 'mote')}.`),
        longWayLine(game) && el('p', { class: 'pale' }, longWayLine(game)),
        turns.length > 0 && el('div', { class: `turning ${isNew ? 'fresh' : ''}` }, el('p', { class: 'kind' }, isNew ? 'The well turns' : 'The turn of the well'), turnList(turns)),
        canGoBack ? el('div', { class: 'pair' }, button(cleared === 0 ? 'Climb out' : 'Back', on.back, { cue: 'back', id: 'back' }), enter) : enter,
      ),
    ),
  };
}

export interface WellLanternActions {
  goOn(): void;
  climbOut(): void;
  rest(): void;
  levelUp(): void;
  equip(): void;
}

/** As the Lanterns of the areas, but there is only on, or out. `records` are lines about what the run has come to. */
export function wellLanternScreen(game: GameState, news: string[], kindling: boolean, records: string[], on: WellLanternActions): Screen {
  const { cleared, seed } = game.well.run!;
  const turns = turnsAt(seed, cleared + 1);
  return {
    name: 'lantern',
    cloth: true,
    el: el(
      'div',
      { class: `screen lantern ${kindling ? 'kindling' : ''}` },
      el('header', { class: 'plate' }, el('div', { class: 'bar' }, el('h1', {}, underFloor(cleared))), vitals(game)),
      el('div', { class: 'hang' }, art(lanternArt(true)), kindling && el('p', { class: 'banner gold' }, 'Lantern Kindled')),
      el(
        'section',
        { class: 'card' },
        el('div', { class: 'news' }, ...(news.length > 0 ? news : ['The flame leans down the shaft.']).map((line) => el('p', {}, line)), ...records.map(recordNote)),
        el(
          'div',
          { class: 'buttons' },
          button([el('span', {}, 'Go on down'), el('small', {}, [`Floors ${count(cleared + 1)} to ${count(cleared + STRETCH)}`, ...turns.map((t) => t.name)].join(' · '))], on.goOn, { look: 'main', cue: 'confirm', id: 'onward' }),
          el('div', { class: 'pair' }, button('Level up', on.levelUp, { id: 'levelup' }), button('Equipment', on.equip, { id: 'equipment' })),
          el('div', { class: 'pair' }, button('Rest', on.rest, { cue: 'none', id: 'rest' }), button('Climb out', on.climbOut, { cue: 'back', id: 'climb' })),
        ),
      ),
    ),
  };
}

const line = (name: string, value: string, beside = ''): HTMLElement => el('div', {}, el('dt', {}, name), el('dd', {}, value, !!beside && el('small', {}, beside)));

/** Everything that is kept count of, for a sheet over any screen. */
export function recordsList(game: GameState): HTMLElement {
  const { records, character } = game;
  const deepest = deepestOf(records);
  const all = inAll(game);
  const { lifetimeMotes } = character;
  const titles = passed(deepestIn(records));
  const next = MILESTONES[titles.length];
  return el(
    'div',
    { class: 'records scrolls' },
    el(
      'div',
      { class: 'score' },
      el('small', {}, 'Motes freed'),
      el('b', { 'aria-label': count(lifetimeMotes) }, counter(lifetimeMotes)),
      lifetimeMotes >= LIFETIME_CAP && el('small', { class: 'full' }, 'Nine wheels, and every one at nine. It does not go further. You did.'),
      all.vigils > 1 && el('small', {}, `${counter(all.motes)} over ${count(all.vigils)} Vigils`),
      titles.length > 0 && el('p', { class: 'renown' }, titles.at(-1)!.title),
    ),
    el(
      'dl',
      {},
      line('Deepest floor', deepest ? count(deepest.floor) : 'None', deepest ? `${ORIGINS[deepest.origin].name}, ${cameFrom(deepest)}` : ''),
      line('Deepest from the top', records.fromTop > 0 ? count(records.fromTop) : 'None'),
      line('Most turns in one descent', count(records.turns)),
      line('Deaths', count(all.deaths)),
      line('Cycles turned', count(all.cycles)),
    ),
    heading('Cut in the rim', titles.length > 0 ? `${titles.length} of ${MILESTONES.length}` : undefined),
    el('ul', { class: 'marks' }, ...titles.map(({ floor, title, mark }) => el('li', {}, el('b', {}, title), el('small', {}, `Floor ${count(floor)}. ${mark}`))), !!next && el('li', { class: 'none' }, el('small', {}, `Nothing yet, for floor ${count(next.floor)}.`))),
    heading('Deepest, by origin'),
    el('dl', {}, ...ORIGIN_IDS.map((id) => line(ORIGINS[id].name, records.deepest[id] ? count(records.deepest[id].floor) : '–', records.deepest[id] ? cameFrom(records.deepest[id]) : ''))),
  );
}
