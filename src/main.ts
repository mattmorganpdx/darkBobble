// The game's flow: which screen is up, what a press on it does to the run, and when that is saved.
import { createAudio, type Levels } from './audio';
import { AREAS } from './data/areas';
import { applyUpdate, UPDATE_READY, updateReady } from './pwa';
import { PACE } from './render/renderer';
import { battle } from './sim/battle';
import type { BattleState } from './sim/types';
import { Chamber } from './ui/chamber';
import { button, el, wait } from './ui/dom';
import { lanternScreen, levelScreen } from './ui/lantern';
import { MapScreen } from './ui/map';
import { deathScreen, TOLD_AFTER, victoryScreen } from './ui/outcome';
import { Shell, type Screen } from './ui/shell';
import { soundSliders } from './ui/sound';
import { loadOptions, openStorage, saveOptions } from './ui/storage';
import { titleScreen } from './ui/title';
import { goalOf, plural, relicsTaken } from './ui/words';
import { chamberFor, nodeOf } from './world/area';
import { die, enterChamber, finishChamber, newGame, raise, rest, retreat } from './world/run';
import { load, save } from './world/save';
import type { AreaNode, GameState, Stat, Travelled } from './world/types';
import './ui/ui.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
// Dev only: the Gloam's art on a stage of its own. It never resolves, so the game below does not start.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('demo') === 'combat') await (await import('./render/demo/combat')).run(canvas, ui);

const storage = openStorage();
const options = loadOptions(storage);
const audio = createAudio({ shotSpeed: PACE.shotSpeed });
audio.setLevels(options.levels);

const shell = new Shell(ui, applyUpdate);
let game = load(storage);

/** Every change to the run goes through here, so a closed tab loses nothing. */
function commit(next: GameState): GameState {
  game = next;
  if (!save(next, storage)) shell.say('This browser is not keeping your save.');
  return next;
}

const here = (state: GameState): AreaNode => nodeOf(AREAS[state.area], state.at);

// Title.

function toTitle(): void {
  audio.music('title');
  void shell.fadeTo(() => titleScreen(game, { resume, begin: () => void begin(), sound }));
}

async function begin(): Promise<void> {
  if (game) {
    const { level, motes } = game.character;
    const sure = await shell.ask({
      title: 'Begin again?',
      body: [`The Vigil you have, at level ${level} with ${plural(motes, 'mote')}, will be lost. There is only the one.`],
      yes: 'Begin again',
      no: 'Keep it',
    });
    if (!sure) return;
  }
  const asked = Number(new URLSearchParams(location.search).get('seed') ?? NaN);
  commit(newGame('lampwright', Number.isFinite(asked) ? Math.trunc(asked) : Math.floor(Math.random() * 2 ** 31)));
  toMap();
}

function resume(): void {
  if (!game) return;
  if (!game.battle) return toMap();
  if (isPlayable(game, game.battle)) return toChamber(game, game.battle);
  // Saved by a version whose battles this one cannot read. The chamber can be entered afresh.
  commit({ ...game, battle: null });
  toMap();
}

function isPlayable(state: GameState, saved: BattleState): boolean {
  try {
    return saved.phase === 'playing' && saved.chamber === chamberFor(AREAS[state.area], state.at, state.cycle).id && battle.trace(saved, 0).lands !== null;
  } catch {
    return false;
  }
}

// Sound, from the title, the map's menu and the pause panel.

function sliders(): HTMLElement {
  const change = (levels: Levels): void => {
    options.levels = levels;
    audio.setLevels(levels);
  };
  return soundSliders(options.levels, change, () => {
    saveOptions(options, storage);
    audio.ui('tap');
  });
}

function sound(): void {
  const close = shell.sheet('Sound', [
    el('h2', {}, 'Sound'),
    sliders(),
    el('div', { class: 'buttons' }, button('Done', () => close(), { cue: 'back', look: 'main', id: 'close' })),
  ]);
}

// Map.

let map: MapScreen | null = null;

function mapOf(state: GameState): Screen {
  map?.dispose();
  map = new MapScreen(state, { travel: (steps) => void walk(steps), enter: (steps) => void enter(steps), sit: () => toLantern(), menu });
  return map;
}

function toMap(): void {
  audio.music('chapel');
  void shell.fadeTo(() => mapOf(game!));
}

function menu(): void {
  const close = shell.sheet('Menu', [
    el('h2', {}, 'The Vigil waits'),
    sliders(),
    el(
      'div',
      { class: 'buttons' },
      button('Leave to the title', () => (close(), toTitle()), { cue: 'back', id: 'quit' }),
      button('Go on', () => close(), { look: 'main', id: 'close' }),
    ),
  ]);
}

async function walk(steps: Travelled[]): Promise<void> {
  audio.ui('travel');
  const next = commit(steps[steps.length - 1].state);
  await map!.walk(steps);
  shell.put(mapOf(next));
}

async function enter(steps: Travelled[]): Promise<void> {
  audio.ui('travel');
  const at = steps.length > 0 ? steps[steps.length - 1].state : game!;
  const entered = enterChamber(at);
  if (!entered) return;
  const next = commit({ ...entered.state, battle: battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed) });
  await map!.walk(steps);
  toChamber(next, next.battle!);
}

// Chamber.

let chamber: Chamber | null = null;
/** Shows how the battle that has just ended turned out. Set, and the run saved, before the last turn is played back. */
let outcome: (() => void) | null = null;

function toChamber(state: GameState, fight: BattleState): void {
  const node = here(state);
  audio.music(node.kind === 'boss' ? 'chapel-boss' : 'chapel');
  outcome = null;
  void shell.fadeTo(() => {
    // Made on first use: painting its walls would hold up the title.
    chamber ??= new Chamber(canvas, ui, audio, { acted, ended: () => outcome?.(), pause });
    chamber.open(fight, node.name);
    shell.say(`${node.name}. ${goalOf(fight.goal, node.kind === 'boss' ? node.boss : undefined)}.`);
    return chamber;
  });
}

function acted(fight: BattleState): void {
  if (fight.phase === 'playing') commit({ ...game!, battle: fight });
  else if (fight.phase === 'won') win(game!, fight);
  else if (fight.phase === 'retreated') goBack(game!, fight);
  else fall(game!, fight);
}

function win(state: GameState, fight: BattleState): void {
  const won = finishChamber(state, fight);
  if (!won) return;
  const node = here(state);
  const relics = relicsTaken(chamberFor(AREAS[state.area], node.id, state.cycle), fight);
  commit(won.state);
  outcome = () => {
    audio.music('victory');
    if (won.reclaimed > 0) void wait(won.slain ? TOLD_AFTER.slain : TOLD_AFTER.won).then(() => audio.ui('reclaim'));
    shell.say(`${won.slain ? 'Vigil kept' : 'Chamber stilled'}. ${plural(won.motes, 'mote')}.`);
    shell.put(victoryScreen({ chamber: node.name, won, relics }, () => leaveField(toMap)));
  };
}

function goBack(state: GameState, fight: BattleState): void {
  const back = retreat(state, fight);
  if (!back) return;
  commit(back.state);
  outcome = () => leaveField(() => toLantern(['The wick burns down, and you are where the light was last kept.']));
}

function fall(state: GameState, fight: BattleState): void {
  const died = die(state, fight);
  if (!died) return;
  const { name } = here(state);
  commit(died.state);
  outcome = () => {
    audio.music('death');
    shell.say(`The light fails. ${died.remnant ? `${plural(died.remnant.motes, 'mote')} left in ${name}.` : ''}`);
    shell.put(deathScreen(name, died, () => leaveField(() => toLantern(['You wake where the light was last kept.', 'The chambers have filled again.']))));
  };
}

/** The field goes on being drawn under the outcome, and stops once the fade has hidden it. */
function leaveField(next: () => void): void {
  next();
  void shell.settled().then(() => shell.name !== 'chamber' && chamber?.close());
}

function pause(): void {
  const state = game;
  const fight = state?.battle;
  if (!state || !fight || !chamber) return;
  chamber.pause(true);
  let then = (): void => chamber!.pause(false);
  const node = here(state);
  const close = shell.sheet(
    'Paused',
    [
      el('p', { class: 'kind' }, goalOf(fight.goal, node.kind === 'boss' ? node.boss : undefined)),
      el('h2', {}, node.name),
      sliders(),
      el(
        'div',
        { class: 'buttons' },
        button('Resume', () => close(), { look: 'main', id: 'resume' }),
        button('Abandon the chamber', () => {
          then = () => {};
          void abandon(state, fight);
        }, { look: 'grave', id: 'abandon' }),
      ),
    ],
    () => then(),
  );
}

async function abandon(state: GameState, fight: BattleState): Promise<void> {
  const { remnant, wokeAt, lost } = die(state, fight)!;
  const wake = `wake at the ${nodeOf(AREAS[state.area], wokeAt).name}`;
  const left = remnant ? `You leave ${plural(remnant.motes, 'mote')} here and ${wake}.` : `You ${wake}.`;
  const sure = await shell.ask({
    title: 'Let the light fail?',
    body: [`Abandoning a chamber counts as a death. ${left}`, ...(lost > 0 ? [`The ${plural(lost, 'mote')} you left before will be gone for good.`] : [])],
    yes: 'Abandon',
    no: 'Fight on',
  });
  if (!sure) return pause();
  fall(state, fight);
  chamber!.forsake();
}

// Lantern.

function toLantern(news: string[] = []): void {
  audio.music('lantern');
  void shell.fadeTo(() => lanternOf(news));
}

const lanternOf = (news: string[], kindling = false): Screen =>
  lanternScreen(game!, news, kindling, { rest: takeRest, levelUp: () => void shell.fadeTo(() => levelOf('vigor')), leave: toMap });

function takeRest(): void {
  const rested = rest(game!);
  if (!rested) return;
  commit(rested.state);
  audio.ui(rested.kindled ? 'lantern' : 'confirm');
  const filled = rested.reset.length;
  const news = [
    rested.kindled ? 'It takes. You will wake here if the dark has you.' : 'You sit until your hands are steady.',
    filled > 0 ? `${plural(filled, 'chamber')} ${filled === 1 ? 'has' : 'have'} filled again.` : 'Health restored. Phials full.',
  ];
  shell.say(`${rested.kindled ? 'Lantern kindled. ' : ''}${news.join(' ')}`);
  shell.put(lanternOf(news, rested.kindled));
}

function levelOf(chosen: Stat, raised: Stat | null = null): Screen {
  return levelScreen(game!, chosen, raised, {
    choose: (stat) => shell.put(levelOf(stat)),
    confirm(stat) {
      const bought = raise(game!, stat);
      if (!bought) return;
      commit(bought.state);
      audio.ui('level-up');
      shell.say(`Level ${bought.state.character.level}.`);
      shell.put(levelOf(stat, stat));
    },
    back: () => void shell.fadeTo(() => lanternOf([])),
  });
}

// What belongs to no one screen.

for (const gesture of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(gesture, () => audio.unlock(), { capture: true });
ui.addEventListener('click', (e) => {
  const cue = (e.target as Element).closest('button')?.dataset.cue;
  if (cue && cue !== 'none') audio.ui(cue as Parameters<typeof audio.ui>[0]);
}, { capture: true });
document.addEventListener('visibilitychange', () => (document.hidden ? audio.suspend() : audio.resume()));
addEventListener(UPDATE_READY, () => shell.offerUpdate(true));
if (updateReady()) shell.offerUpdate(true);

toTitle();

if (import.meta.env.DEV) {
  Object.assign(window, {
    __vigil: {
      get game() {
        return game;
      },
      act: (command: Parameters<Chamber['act']>[0]) => chamber?.act(command),
    },
  });
}
