// What a smith can do for a sling that will take no more shards: work lees into it, one kind at a time.
import type { AudioApi } from '../audio';
import { INFUSIONS } from '../data/far';
import { INFUSE_COST } from '../data/tuning-spoils';
import { loadoutOf } from '../world/character';
import { infuse, takesLees } from '../world/infuse';
import type { GameState, OwnedSling } from '../world/types';
import { art, button, el } from './dom';
import { itemArt } from './gear-art';
import { infusionWords, slingName, wielding } from './gear-words';
import { changeLine, plate, row } from './pieces';
import type { Screen, Shell } from './shell';
import { keeperHere, speech } from './trade';
import { compare, count, plural } from './words';

interface InfuseActions {
  choose(infusion: string): void;
  infuse(infusion: string): void;
  back(): void;
}

/** Asked for each time: it is not among the icons until this chunk has been unpacked. */
const icon = (): string => itemArt({ kind: 'lees', count: 1 });

/** `chosen` is an infusion, and `fresh` one that has just been worked in. */
function infuseScreen(game: GameState, sling: OwnedSling, who: string, talk: string[], { chosen, fresh }: { chosen: string | null; fresh: string | null }, on: InfuseActions): Screen {
  const { character } = game;
  const { lees } = character.inventory;
  const all = Object.values(INFUSIONS);
  const picked = all.find(({ id }) => id === chosen) ?? all.find(({ id }) => id !== sling.infused)!;
  const isIn = sling.infused === picked.id;
  const short = INFUSE_COST - lees;
  const changes = isIn ? [] : compare(loadoutOf(wielding(character, sling)), loadoutOf(wielding(character, { ...sling, infused: picked.id })));
  const label = isIn ? 'Worked in' : !takesLees(sling) ? 'Not yet' : short > 0 ? `${count(short)} short` : [el('span', {}, 'Work it in'), el('small', {}, `${count(INFUSE_COST)} lees`)];
  return {
    name: 'infuse',
    cloth: true,
    el: el(
      'div',
      { class: 'screen gear trade' },
      plate(slingName(sling), el('span', { class: 'purse', 'aria-label': `${count(lees)} lees` }, art(icon()), count(lees))),
      el(
        'div',
        { class: 'list scrolls' },
        speech(who, 'Has cleared the bench, and put down a dish', talk),
        ...all.map(({ id, name }) => row({ icon: icon(), name, tag: id === sling.infused ? 'In it now' : undefined, lines: [infusionWords(id)] }, { id: `lees-${id}`, press: () => on.choose(id), chosen: id === picked.id, fresh: id === fresh })),
      ),
      el(
        'section',
        { class: 'card' },
        el('p', { class: 'voice' }, picked.description),
        isIn ? null : changeLine(changes, infusionWords(picked.id)),
        !isIn && !!sling.infused && el('p', { class: 'swap' }, `In place of ${INFUSIONS[sling.infused].name.toLowerCase()}, which is lost.`),
        el('div', { class: 'pair' }, button('Back', on.back, { cue: 'back', id: 'back' }), button(label, () => on.infuse(picked.id), { look: 'main', cue: 'none', off: isIn || short > 0 || !takesLees(sling), id: 'confirm' })),
      ),
    ),
  };
}

/** Said over the dish: how much of it there is. */
const leesTalk = (lees: number): string[] => (lees >= INFUSE_COST ? ['It will take one kind. Put in another, and the first comes out for good.'] : [`It wants ${plural(INFUSE_COST, 'measure')}. The wardens have it, a long way down.`]);

export interface LeesHost {
  shell: Shell;
  audio: AudioApi;
  game(): GameState;
  commit(next: GameState): GameState;
  /** To the smith's own screen. */
  back(): void;
}

/** Shows a sling and what could be in it, and sees to it. `said` is the last thing the smith said here. */
export function workLees(host: LeesHost, id: string, { chosen = null, fresh = null, said }: { chosen?: string | null; fresh?: string | null; said?: string[] } = {}): void {
  const { shell, audio, commit, back } = host;
  const game = host.game();
  const { character } = game;
  const sling = [character.sling, ...character.slings].find((s) => s.id === id)!;
  const { who, words } = keeperHere(game)!;
  shell.put(infuseScreen(game, sling, who, said ?? leesTalk(character.inventory.lees), { chosen, fresh }, {
    choose: (infusion) => workLees(host, id, { chosen: infusion, said }),
    infuse(infusion) {
      const done = infuse(host.game(), id, infusion);
      if (!done) return;
      commit(done.state);
      audio.ui('reinforce', done.sling.plus);
      const what = `${slingName(done.sling)}.`;
      shell.say(what);
      workLees(host, id, { chosen: infusion, fresh: infusion, said: [words.served, what] });
    },
    back,
  }));
}
