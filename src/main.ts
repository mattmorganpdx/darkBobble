// The game's flow: which screen is up, what a press on it does to the run, and when that is saved.
import { areasOf, expectAreas, FAR, FIELD, isLoaded, loadAreas, OATH_BOOK, OPTIONS, theFar, theField, theOptions, theWell } from './areas';
import { createAudio } from './audio';
import { AREAS, WORDS } from './data/areas';
import { OATHS } from './data/oaths';
import { applyUpdate, UPDATE_READY, updateReady } from './pwa';
import { look } from './render/look';
import { PACE } from './render/pace';
import { battle } from './sim/battle';
import type { BattleEvent, BattleState } from './sim/types';
import { applyOptions, onMotionChange } from './ui/apply';
import type { Chamber } from './ui/chamber';
import { button, el, wait } from './ui/dom';
import { equipmentScreen, packList, pickScreen, type Slot } from './ui/equipment';
import { beyond, isGoods, nameOf, ownName, slingName } from './ui/gear-words';
import { AFRESH, hintFor, type Hint, isDue, REMNANT_HINT, seen, silenced } from './ui/hints';
import { hasKeys } from './ui/keys';
import { lanternScreen, levelScreen } from './ui/lantern';
import { MapScreen } from './ui/map';
import { OriginScreen } from './ui/origins';
import { oathBook } from './ui/oath-book';
import { closingScreen, deathScreen, foundList, TOLD_AFTER, victoryScreen } from './ui/outcome';
import { reach } from './ui/reach';
import { Shell, type Screen } from './ui/shell';
import { askToKeep, isLasting, loadOptions, openStorage, saveOptions } from './ui/storage';
import { titleScreen } from './ui/title';
import { keeperHere, merchantScreen, smithScreen, talkOf, type Dealing } from './ui/trade';
import { travelScreen, type Destination } from './ui/travel';
import { wandererScreen, type Talk } from './ui/wanderer';
import type { Fight, WellFlow } from './ui/well-flow';
import { count, gainLine, goalOf, plural, relicsTaken } from './ui/words';
import { chamberFor, hasChamber, nodeOf } from './world/area';
import { loadoutOf } from './world/character';
import { buy, offers, reinforce, sell, sellPrice, unlock } from './world/gear';
import { canTurn, turnVigil } from './world/cycle';
import { wallsOf } from './world/draws';
import { handedOn } from './world/records';
import { oathCost, swear, witness } from './world/oaths';
import { die, enterChamber, finishChamber, isAtLantern, newGame, raise, rest, retreat } from './world/run';
import { marksIn, read } from './world/messages';
import { isWellOpen, WELL } from './world/place';
import { isKindled, progressIn } from './world/progress';
import { load, save } from './world/save';
import { crossTo, descend, litLanterns, wayDown } from './world/travel';
import type { AreaNode, Arrived, Character, GameState, Item, OriginId, Stat, Travelled } from './world/types';
import { callOn, giveTo, meet, wandererAt } from './world/wanderers';
import './ui/ui.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
// Dev only: the Gloam's art on a stage of its own. It never resolves, so the game below does not start.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('demo') === 'combat') await (await import('./render/demo/combat')).run(canvas, ui);

const storage = openStorage();
const options = loadOptions(storage);
const audio = createAudio({ shotSpeed: () => PACE.shotSpeed * look.pace });
const apply = (): void => {
  applyOptions(options, audio);
  chamber?.resize();
};
const keepOptions = (): void => saveOptions(options, storage);

/** Milliseconds the title may be kept back for the walls behind it. */
const TITLE_WAITS = 400;

const shell = new Shell(ui, applyUpdate);
let game = load(storage);
/** Whether the save in storage is the game as it is. */
let isKept = game !== null && isLasting(storage);

/** Whose walls are behind the player: the area's, or in the Deepwell the area's that a floor draws most from. */
function themeAt(state: GameState): string {
  const host = wallsOf(state).find(isLoaded);
  return AREAS[host ?? state.area].theme;
}

/** Every change to the run goes through here, so a closed tab loses nothing. */
function commit(next: GameState): GameState {
  game = next;
  shell.theme = themeAt(next);
  const isSaved = save(next, storage);
  isKept = isSaved && isLasting(storage);
  if (!isSaved) shell.say('This browser is not keeping your save.');
  return next;
}

/** To be asked, and answered with yes, before anything is done that needs an area other than the one the player is in. */
const canReach = (areas: string[]): Promise<boolean> => reach(shell, areas, () => (isKept ? applyUpdate : null));

const here = (state: GameState): AreaNode => nodeOf(AREAS[state.area], state.at);

// Title.

function toTitle(): void {
  audio.music('title');
  void shell.fadeTo(() => titleScreen(game, game && game.cycle > 1 && isLoaded(FAR) ? theFar().cycleNote(game.cycle) : null, { resume: () => void resume(), begin: () => void begin(), options: () => void openOptions(), well: () => void toWell(toTitle), records: () => void records() }));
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
  void shell.fadeTo(() => new OriginScreen({ begin: beginAs, back: toTitle }));
}

function beginAs(origin: OriginId): void {
  audio.ui('origin');
  const asked = Number(new URLSearchParams(location.search).get('seed') ?? NaN);
  const fresh = newGame(origin, Number.isFinite(asked) ? Math.trunc(asked) : Math.floor(Math.random() * 2 ** 31));
  // Whoever has been taught once need not be again.
  commit(game ? { ...fresh, hints: game.hints, records: handedOn(game) } : fresh);
  toMap();
}

async function resume(): Promise<void> {
  if (!game || !(await canReach(areasOf(game)))) return;
  shell.theme = themeAt(game);
  if (game.battle && isPlayable(game, game.battle)) return toChamber(game, game.battle);
  // Saved by a version whose battles this one cannot read. The chamber can be entered afresh.
  if (game.battle) commit({ ...game, battle: null });
  if (game.well.run) well().resume();
  else toMap();
}

function isPlayable(state: GameState, saved: BattleState): boolean {
  try {
    const isHere = state.well.run ? well().isHere(state, saved) : saved.chamber === chamberFor(AREAS[state.area], state.at, state.cycle).id;
    return saved.phase === 'playing' && isHere && battle.trace(saved, 0).lands !== null;
  } catch {
    return false;
  }
}

// Options, from the title, the map's menu and the pause panel. `then` is what closing them does.

async function openOptions(then?: () => void): Promise<void> {
  if (!(await canReach([OPTIONS]))) return then?.();
  theOptions().optionsSheet({
    shell,
    audio,
    storage,
    options,
    apply,
    keep: keepOptions,
    game: () => game,
    hints: (how) => void commit({ ...game!, hints: how === 'off' ? silenced(game!.hints) : AFRESH }),
    adopt,
  }, then);
}

/** Goes on with a save that has been put in storage, as if the page had just been opened. */
function adopt(state: GameState): void {
  game = state;
  isKept = isLasting(storage);
  outcome = null;
  chamber?.close();
  void start();
}

// Map.

let map: MapScreen | null = null;

function mapOf(state: GameState): Screen {
  map?.dispose();
  map = new MapScreen(state, { travel: (steps) => void walk(steps), enter: (steps) => void enter(steps), sit: () => toLantern(), speak: (steps) => void speak(steps), descend: (steps) => void goDown(steps), turn: (steps) => void toEnding(steps), unlock: (steps) => void openChest(steps), pack: () => pack(), well: (steps) => void lookDown(steps), menu });
  return map;
}

function toMap(): void {
  audio.music(AREAS[game!.area].theme, 'explore');
  const boss = AREAS[game!.area].nodes.find((n) => n.kind === 'boss');
  const below = boss && wayDown(game!, boss);
  if (below) expectAreas([below.id]);
  if (AREAS[game!.area].last) expectAreas([FAR]);
  if (isWellOpen(game!)) expectAreas([WELL, FAR]);
  if (AREAS[game!.area].nodes.some((n) => n.kind === 'oaths')) expectAreas([OATH_BOOK]);
  void shell.fadeTo(() => mapOf(game!));
}

function menu(): void {
  const close = shell.sheet('Menu', [
    el('h2', {}, 'The Vigil waits'),
    el(
      'div',
      { class: 'buttons' },
      game!.character.oath !== null && button('Your oath', () => (close(), oathSheet()), { id: 'oath' }),
      button('Records', () => (close(), void records()), { id: 'records' }),
      button('Options', () => (close(), void openOptions()), { id: 'options' }),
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
  if (!(await canReach([FIELD]))) return;
  audio.ui('travel');
  const at = steps.length > 0 ? steps[steps.length - 1].state : game!;
  const entered = enterChamber(at);
  if (!entered) return;
  const next = commit({ ...entered.state, battle: battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed) });
  await map!.walk(steps);
  toChamber(next, next.battle!);
}

async function speak(steps: Travelled[]): Promise<void> {
  const { kind } = here(steps.length > 0 ? steps[steps.length - 1].state : game!);
  if (kind === 'oaths' && !(await canReach([OATH_BOOK]))) return;
  if (steps.length > 0) {
    audio.ui('travel');
    commit(steps[steps.length - 1].state);
    await map!.walk(steps);
  }
  if (kind === 'wanderer') toWanderer();
  else if (kind === 'oaths') toOaths();
  else toKeeper();
}

async function lookDown(steps: Travelled[]): Promise<void> {
  if (steps.length > 0) {
    audio.ui('travel');
    commit(steps[steps.length - 1].state);
    await map!.walk(steps);
  }
  void toWell(toMap);
}

/** Down the stair behind a dead boss's door, to a Lantern that takes light as the player comes to it. */
async function goDown(steps: Travelled[]): Promise<void> {
  const from = steps.length > 0 ? steps[steps.length - 1].state : game!;
  const below = wayDown(from, here(from));
  if (!below || !(await canReach([below.id]))) return;
  const down = descend(from);
  if (!down) return;
  audio.ui('travel');
  await map?.walk(steps);
  arrive(down);
}

/** To the card that ends the cycle, from the map: it says what turning the Vigil will do. */
async function toEnding(steps: Travelled[]): Promise<void> {
  if (steps.length > 0) {
    audio.ui('travel');
    commit(steps[steps.length - 1].state);
    await map!.walk(steps);
  }
  await toClosing();
}

/** The next cycle, from the first Lantern. */
async function goUp(): Promise<void> {
  const { ending } = WORDS[game!.area];
  const turned = turnVigil(game!);
  if (!turned || !(await canReach(areasOf(turned.state)))) return;
  audio.ui('travel');
  arrive(turned, ending?.again);
}

function arrive({ state, area, isNew, oath }: Arrived, said = WORDS[area.id].arrival): void {
  commit(state);
  shell.say(`${area.name}. ${nodeOf(area, state.at).name}.`);
  const news = isNew ? (said ?? ['It takes. You will wake here if the dark has you.']) : ['The flame leans, and you are where it leans to.'];
  toLantern(oath ? [...news, oathBook().newsLine(oath)] : news, isNew);
  if (isNew) void shell.settled().then(() => audio.ui('lantern'));
}

async function openChest(steps: Travelled[]): Promise<void> {
  const opened = unlock(steps.length > 0 ? steps[steps.length - 1].state : game!);
  if (!opened) return;
  if (steps.length > 0) audio.ui('travel');
  commit(opened.state);
  await map!.walk(steps);
  shell.put(mapOf(opened.state));
  audio.ui('unlock');
  const close = shell.sheet('The chest', [
    el('p', { class: 'kind' }, 'The key turns, and stays'),
    el('h2', {}, 'The chest is open'),
    foundList(opened.found),
    el('div', { class: 'buttons' }, button('Take it', () => close(), { look: 'main', cue: 'confirm', id: 'close' })),
  ]);
}

/** What is carried, to read. It can only be changed at a lit Lantern, and says so elsewhere. */
function pack(): void {
  const state = game!;
  const node = here(state);
  const atLight = isAtLantern(state) && (!!state.well.run || isKindled(state, node));
  const why = atLight ? 'There is light enough here to change it.' : isAtLantern(state) ? 'Kindle the Lantern to change any of it.' : 'To change any of it, sit at a Lantern.';
  const close = shell.sheet('What you carry', [
    ...packed(state.character, why),
    el(
      'div',
      { class: atLight ? 'buttons pair' : 'buttons' },
      button('Close', () => close(), { cue: 'back', look: atLight ? 'plain' : 'main', id: 'close' }),
      atLight && button('Change', () => (close(), toEquipment()), { look: 'main', id: 'change' }),
    ),
  ]);
}

const packed = (character: Character, why: string): Node[] => [el('h2', {}, 'What you carry'), el('p', { class: 'why' }, why), packList(character)];

// Chamber.

let chamber: Chamber | null = null;
/** Shows how the battle that has just ended turned out. Set, and the run saved, before the last turn is played back. */
let outcome: (() => void) | null = null;

/** The chamber the player is in, wherever that is. */
function fightAt(state: GameState): Fight {
  if (state.well.run) return well().fightAt(state);
  const node = here(state);
  const { id, theme } = AREAS[state.area];
  const goal = hasChamber(node) ? goalOf(node.chamber.goal, node.kind === 'boss' ? node.boss : undefined) : '';
  return { name: node.name, theme, isBoss: node.kind === 'boss', goal, marks: marksIn(id, node.id, state.cycle) };
}

function toChamber(state: GameState, fight: BattleState): void {
  const { name, theme, isBoss, goal, marks } = fightAt(state);
  audio.music(theme, isBoss ? 'boss' : 'explore');
  outcome = null;
  void shell.fadeTo(() => {
    // Made on first use: painting its walls would hold up the title.
    chamber ??= new (theField().Chamber)(canvas, ui, audio, { acted, ended: () => outcome?.(), pause, hint: nextHint, read: (mark) => void commit(read(game!, mark)), showsKeys }, options);
    chamber.open(fight, name, { theme, marks, read: state.read });
    shell.say(`${name}. ${goal}.`);
    return chamber;
  });
}

/** Once, to whoever is likely to have any. The options have them after that. */
function showsKeys(): boolean {
  if (options.keysShown || !hasKeys()) return false;
  options.keysShown = true;
  keepOptions();
  return true;
}

/** Handed out once, so it is marked as seen when asked for. */
function nextHint(fight: BattleState): Hint | null {
  const hint = hintFor(game!.hints, fight);
  if (hint) commit({ ...game!, hints: seen(game!.hints, hint) });
  return hint?.id === 'aim' && options.confirmFire ? { ...hint, text: 'Drag to aim. Let go, then tap, and the glass flies.' } : hint;
}

function acted(fight: BattleState, events: BattleEvent[]): void {
  const state = witness(game!, events);
  const ends = state.well.run ? well() : { win, goBack, fall };
  if (fight.phase === 'playing') commit({ ...state, battle: fight });
  else if (fight.phase === 'won') ends.win(state, fight);
  else if (fight.phase === 'retreated') ends.goBack(state, fight);
  else ends.fall(state, fight);
}

function win(state: GameState, fight: BattleState): void {
  const won = finishChamber(state, fight);
  if (!won) return;
  const node = here(state);
  const relics = relicsTaken(chamberFor(AREAS[state.area], node.id, state.cycle), fight);
  commit(won.state);
  outcome = () => {
    audio.music('victory');
    if (won.reclaimed > 0 || won.gains.length > 0) void wait(won.slain ? TOLD_AFTER.slain : TOLD_AFTER.won).then(() => audio.ui('reclaim'));
    shell.say(`${won.slain ? 'Vigil kept' : 'Chamber stilled'}. ${plural(won.motes, 'mote')}.${gainLine(won.gains)}${won.oath ? ` ${oathBook().newsLine(won.oath)}` : ''}`);
    shell.put(victoryScreen({ chamber: node.name, won, relics }, () => {
      // There is something to lose now.
      void askToKeep();
      leaveField(won.slain ? () => void toClosing() : toMap);
    }));
  };
}

async function toClosing(): Promise<void> {
  audio.music(canTurn(game!, here(game!)) ? 'title' : 'lantern');
  const below = wayDown(game!, here(game!));
  if (below) expectAreas([below.id]);
  // What the next cycle changes is told here, if it can be had soon enough. To go there it must be.
  else await Promise.race([loadAreas([FAR]).catch(() => {}), wait(TITLE_WAITS)]);
  void shell.fadeTo(() => closingScreen(game!, below, isLoaded(FAR) ? theFar().turnNote(game!.cycle + 1) : null, { descend: () => void goDown([]), turn: () => void goUp(), stay: toMap }));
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
  const hint = died.remnant && isDue(state.hints, REMNANT_HINT) ? REMNANT_HINT : null;
  commit(hint ? { ...died.state, hints: seen(state.hints, hint) } : died.state);
  outcome = () => {
    audio.music('death');
    shell.say(`The light fails. ${died.remnant ? `${plural(died.remnant.motes, 'mote')} left in ${name}.` : ''}`);
    shell.put(deathScreen(name, died, hint?.text ?? null, () => leaveField(() => toLantern(['You wake where the light was last kept.', 'The chambers have filled again.']))));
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
  const { name, goal } = fightAt(state);
  const close = shell.sheet(
    'Paused',
    [
      el('p', { class: 'kind' }, goal),
      el('h2', {}, name),
      // Three turns of the well and the smallest phone leave no room for all of it.
      ...(state.well.run ? [el('div', { class: 'yields' }, well().turnsOf(state))] : []),
      el(
        'div',
        { class: 'buttons' },
        button('Resume', () => close(), { look: 'main', id: 'resume' }),
        el(
          'div',
          { class: state.character.oath === null ? 'pair' : 'pair three' },
          button('Carried', () => {
            then = () => {};
            packInChamber(state, fight);
          }, { id: 'pack' }),
          state.character.oath !== null && button('Oath', () => {
            then = () => {};
            oathSheet(pause);
          }, { id: 'oath' }),
          button('Records', () => {
            then = () => {};
            void records(pause);
          }, { id: 'records' }),
        ),
        button('Options', () => {
          then = () => {};
          void openOptions(pause);
        }, { id: 'options' }),
        button('Abandon the chamber', () => {
          then = () => {};
          void abandon(game!, fight);
        }, { look: 'grave', id: 'abandon' }),
      ),
    ],
    () => then(),
  );
}

/** As `pack`, with what is left of what was brought in. Closing it goes back to the pause panel. */
function packInChamber({ character }: GameState, fight: BattleState): void {
  const left = { ...character, inventory: { ...character.inventory, ...fight.items } };
  const close = shell.sheet(
    'What you carry',
    [...packed(left, 'Nothing can be changed in a chamber.'), el('div', { class: 'buttons' }, button('Back', () => close(), { cue: 'back', look: 'main', id: 'close' }))],
    pause,
  );
}

function priceOfDeath(state: GameState, fight: BattleState): string[] {
  const { remnant, wokeAt, lost } = die(state, fight)!;
  const wake = `wake at the ${nodeOf(AREAS[state.area], wokeAt).name}`;
  const left = remnant ? `You leave ${plural(remnant.motes, 'mote')} here and ${wake}.` : `You ${wake}.`;
  return [`Abandoning a chamber counts as a death. ${left}`, ...(lost > 0 ? [`The ${plural(lost, 'mote')} you left before will be gone for good.`] : [])];
}

async function abandon(state: GameState, fight: BattleState): Promise<void> {
  const sure = await shell.ask({
    title: 'Let the light fail?',
    body: state.well.run ? well().priceOfDeath(state, fight) : priceOfDeath(state, fight),
    yes: 'Abandon',
    no: 'Fight on',
  });
  if (!sure) return pause();
  (state.well.run ? well() : { fall }).fall(state, fight);
  chamber!.forsake();
}

// Lantern.

function toLantern(news: string[] = [], kindling = false): void {
  audio.music('lantern');
  void shell.fadeTo(() => lanternOf(news, kindling));
}

const lanternActions = { rest: () => takeRest(), levelUp: () => void shell.fadeTo(() => levelOf('vigor')), equip: () => toEquipment() };
const lanternOf = (news: string[], kindling = false): Screen =>
  game!.well.run ? well().lanternOf(news, kindling) : lanternScreen(game!, news, kindling, { ...lanternActions, travel: toTravel, leave: toMap });

function toTravel(): void {
  expectAreas(litLanterns(game!).map(({ area }) => area.id));
  void shell.fadeTo(() => travelOf(null));
}

const travelOf = (chosen: Destination | null): Screen =>
  travelScreen(game!, chosen, {
    choose: (to) => shell.put(travelOf(to)),
    async go({ area, node }) {
      if (!(await canReach([area]))) return;
      const crossed = crossTo(game!, area, node);
      if (!crossed) return;
      audio.ui('travel');
      arrive(crossed);
    },
    back: () => void shell.fadeTo(() => lanternOf([])),
  });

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

// The Deepwell. What there is of it is loaded when it is wanted, and is there whenever a run is.

let flow: WellFlow | null = null;
const well = (): WellFlow => (flow ??= theWell().wellFlow({
  shell,
  audio,
  game: () => game!,
  commit,
  openChamber: toChamber,
  whenOver: (show) => void (outcome = show),
  leaveField,
  remnantHint() {
    if (!isDue(game!.hints, REMNANT_HINT)) return null;
    commit({ ...game!, hints: seen(game!.hints, REMNANT_HINT) });
    return REMNANT_HINT;
  },
  toLantern,
  toMap,
  canReach,
  pack,
  menu,
  lantern: lanternActions,
}));

async function toWell(back: () => void): Promise<void> {
  // What is worn may be from the far end, and going in works out what it does.
  if (await canReach([WELL, FAR])) well().toHead(back);
}

/** Over whatever screen is up. `then` is what closing them does. */
async function records(then?: () => void): Promise<void> {
  if (await canReach([WELL])) well().records(then);
  else then?.();
}

// Equipment, at a Lantern.

const toEquipment = (): void => void shell.fadeTo(() => equipmentOf());

const equipmentOf = (fresh: Slot | null = null): Screen =>
  equipmentScreen(game!, fresh, { open: (slot) => shell.put(pickOf(slot, null)), back: () => void shell.fadeTo(() => lanternOf([])) });

const pickOf = (slot: Slot, chosen: string | null): Screen =>
  pickScreen(game!, slot, chosen, {
    choose: (id) => shell.put(pickOf(slot, id)),
    confirm(next, off) {
      const { maxHealth } = loadoutOf(commit(next.state).character);
      audio.ui(off ? 'unequip' : 'equip');
      shell.say(`Done. ${maxHealth} health.`);
      shell.put(equipmentOf(slot));
    },
    back: () => shell.put(equipmentOf()),
  });

// The merchant and the smith.

let dealing: Dealing = { talk: [], side: 'buy', chosen: null, fresh: null };

function toKeeper(): void {
  const { words, who } = keeperHere(game!)!;
  const called = callOn(game!, who);
  const talk = talkOf(words, called.visits, progressIn(commit(called.state)).slain.length > 0);
  dealing = { talk, side: 'buy', chosen: null, fresh: null };
  audio.music(here(game!).kind === 'smith' ? 'smith' : 'merchant');
  void shell.fadeTo(keeperOf);
}

const keeperOf = (): Screen =>
  here(game!).kind === 'smith'
    ? smithScreen(game!, dealing, { choose: (chosen) => deal({ chosen }), reinforce: mend, infuse: (id) => void toInfuse(id), leave: toMap })
    : merchantScreen(game!, dealing, { turn: (side) => deal({ side, chosen: null }), choose: (chosen) => deal({ chosen }), buy: (ware) => void buyWare(ware), sell: (item) => void sellItem(item), leave: toMap });

function deal(change: Partial<Dealing>): void {
  dealing = { ...dealing, fresh: null, ...change };
  shell.put(keeperOf());
}

/** Asks first if it is dear. What was bought, and what to say of it. */
async function buyHere(id: string): Promise<string | null> {
  const offer = offers(game!).find((o) => o.ware.id === id);
  if (!offer?.buyable) return null;
  const { price, ware } = offer;
  const { motes } = game!.character;
  const name = nameOf(ware.item);
  if (price * 2 > motes) {
    const sure = await shell.ask({ title: `Buy the ${name}?`, body: [`It costs ${count(price)} of your ${plural(motes, 'mote')}. That leaves ${count(motes - price)}.`], yes: 'Buy it', no: 'Keep them', mild: true });
    if (!sure) return null;
  }
  const bought = buy(game!, id);
  if (!bought) return null;
  const { character } = commit(bought.state);
  audio.ui('buy');
  const { item } = bought;
  const next = isGoods(item) ? `You have ${count(character.inventory[item.kind])} now.` : (beyond(character, item) ?? 'At a Lantern, you can make it ready.');
  return `${name}. ${next}`;
}

async function buyWare(id: string): Promise<void> {
  const what = await buyHere(id);
  if (what) tell(keeperHere(game!)!.words.served, what, { chosen: id, fresh: id });
}

async function sellItem(item: Item): Promise<void> {
  const name = ownName(game!.character, item);
  if (!isGoods(item)) {
    const sure = await shell.ask({ title: `Sell the ${name}?`, body: [`${count(sellPrice(item))} motes, and it is gone. It may not be for sale again.`], yes: 'Sell it', no: 'Keep it', mild: true });
    if (!sure) return;
  }
  const sold = sell(game!, item);
  if (!sold) return;
  commit(sold.state);
  audio.ui('sell');
  const { words } = keeperHere(game!)!;
  tell(words.paid ?? words.served, `${name}, for ${plural(sold.gained, 'mote')}.`, {});
}

function mend(id: string): void {
  const done = reinforce(game!, id);
  if (!done) return;
  commit(done.state);
  audio.ui('reinforce', done.sling.plus);
  tell(keeperHere(game!)!.words.served, `${slingName(done.sling)}.`, { chosen: id, fresh: id });
}

/** The smith's other work, for a sling that will take no more shards. */
async function toInfuse(id: string): Promise<void> {
  if (await canReach([FAR])) theFar().workLees({ shell, audio, game: () => game!, commit, back: () => deal({ chosen: id }) }, id);
}

/** Redraws after a deal is done, with what was said and what changed hands. */
function tell(said: string, what: string, change: Partial<Dealing>): void {
  shell.say(what);
  deal({ ...change, talk: [said, what] });
}

// Oaths.

function toOaths(): void {
  const { words, who } = keeperHere(game!)!;
  const called = callOn(game!, who);
  const said = talkOf(words, called.visits, progressIn(commit(called.state)).slain.length > 0);
  audio.music('merchant');
  void shell.fadeTo(() => oathsOf(said));
}

const oathsOf = (said: string[]): Screen => oathBook().oathsScreen(game!, said, { open: (id) => shell.put(oathOf(id, said)), leave: toMap });

const oathOf = (id: string, said: string[]): Screen => oathBook().oathScreen(game!, id, { swear: () => void swearTo(id), back: () => shell.put(oathsOf(said)) });

/** The oath sworn, to read, over whatever screen is up. `then` is what closing it does. */
function oathSheet(then?: () => void): void {
  const close = shell.sheet('Your oath', [...oathBook().oathSection(game!), el('div', { class: 'buttons' }, button('Close', () => close(), { cue: 'back', look: 'main', id: 'close' }))], then);
}

/** The first is free. Another is asked about first. */
async function swearTo(id: string): Promise<void> {
  const { oath } = game!.character;
  if (oath !== null) {
    const cost = plural(oathCost(game!.character), 'mote');
    const sure = await shell.ask({ title: `Swear to ${inSentence(id)}?`, body: [`It costs ${cost}. ${OATHS[oath].name} do nothing more for you until you swear to them again, but what you have done is kept.`], yes: 'Swear', no: 'Stay as you are', mild: true });
    if (!sure) return;
  }
  const sworn = swear(game!, id);
  if (!sworn) return;
  commit(sworn.state);
  audio.ui('origin');
  const what = `You are sworn to ${inSentence(id)}.${sworn.news ? ` ${oathBook().newsLine(sworn.news)}` : ''}`;
  shell.say(what);
  shell.put(oathsOf([keeperHere(game!)!.words.served, what]));
}

const inSentence = (id: string): string => OATHS[id].name.replace(/^The /, 'the ');

// Wanderers.

let talk: Talk = { lines: [], found: [], chosen: null, fresh: null };

function toWanderer(): void {
  const met = meet(game!);
  if (!met) return toMap();
  commit(met.state);
  talk = { lines: met.lines, found: met.found, chosen: null, fresh: null };
  audio.music('merchant');
  void shell.fadeTo(() => {
    if (met.found.length > 0) audio.ui('unlock');
    return wandererOf();
  });
}

const wandererOf = (): Screen =>
  wandererScreen(game!, talk, {
    give() {
      const given = giveTo(game!);
      if (!given) return;
      commit(given.state);
      audio.ui('confirm');
      speakOn({ lines: given.lines, found: given.found });
    },
    choose: (chosen) => speakOn({ chosen }),
    async buy(id) {
      const what = await buyHere(id);
      const served = wandererAt(game!)?.def.served;
      if (what) speakOn({ lines: served ? [served, what] : [what], chosen: id, fresh: id });
    },
    leave: toMap,
  });

function speakOn(change: Partial<Talk>): void {
  talk = { ...talk, fresh: null, ...change };
  shell.say(talk.lines.join(' '));
  shell.put(wandererOf());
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
onMotionChange(apply);
apply();

void start();

/** The walls behind the title are those of the area the save is in, if they are there soon enough. */
async function start(): Promise<void> {
  if (game) {
    const { area } = game;
    // Not awaited at the top of the module: the chunk imports this one, and would wait for it to be done.
    // The field is the one thing the title has no use for.
    await Promise.race([loadAreas(areasOf(game).filter((id) => id !== FIELD)).catch(() => {}), wait(TITLE_WAITS)]);
    if (isLoaded(area)) shell.theme = themeAt(game);
  }
  toTitle();
  // Fetched while the title is looked at, and not before it can be tapped.
  await shell.settled();
  expectAreas([FIELD, ...(game ? areasOf(game) : [])]);
}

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
