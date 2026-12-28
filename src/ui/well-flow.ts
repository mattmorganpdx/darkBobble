// The flow of the Deepwell: from the head of it to a floor, to a Lantern, and out. `src/main.ts` has the rest of the
// game's, and lends this what it needs of it. This and all that only it uses are a chunk of their own (src/areas).
import type { AudioApi } from '../audio';
import { WELL_LANTERN } from '../data/deepwell';
import { expectAreas, FIELD } from '../areas';
import { AREAS } from '../data/areas';
import { WELL_NAME } from '../data/well-head';
import { battle } from '../sim/battle';
import type { BattleState } from '../sim/types';
import { climbOut, dieInWell, enterFloor, enterWell, finishFloor, floorOf, marksOn, retreatInWell } from '../world/deepwell';
import { areasBelow } from '../world/draws';
import { floorId, floorName } from '../world/floors';
import type { Mark } from '../world/messages';
import { atWellLantern } from '../world/place';
import type { GameState } from '../world/types';
import { floorGoal, floorScreen, milestoneLines, recordLines, recordsList, turnList, wellLanternScreen, wellScreen, type WellLanternActions } from './deepwell';
import { button, el, wait } from './dom';
import type { Hint } from './hints';
import { oathBook } from './oath-book';
import { deathScreen, TOLD_AFTER, victoryScreen } from './outcome';
import { shareSheet } from './share-card';
import type { Screen, Shell } from './shell';
import { count, gainLine, midway, plural, relicsTaken } from './words';

/** What a chamber screen is opened with, wherever the chamber is. */
export interface Fight {
  name: string;
  /** An `AreaDef.theme`. */
  theme: string;
  isBoss: boolean;
  goal: string;
  marks: Mark[];
}

export interface WellHost {
  shell: Shell;
  audio: AudioApi;
  /** The save as it stands. There is one whenever any of this is called. */
  game(): GameState;
  commit(next: GameState): GameState;
  /** To be asked before the player goes on to where these areas are needed. On no, nothing may change. */
  canReach(areas: string[]): Promise<boolean>;
  openChamber(state: GameState, fight: BattleState): void;
  /** What to do once the last turn has been played back. */
  whenOver(show: () => void): void;
  leaveField(next: () => void): void;
  /** A first-time hint about the remnant, if it is due. Asking marks it as given. */
  remnantHint(): Hint | null;
  toLantern(news: string[], kindling?: boolean): void;
  toMap(): void;
  pack(): void;
  menu(): void;
  lantern: Pick<WellLanternActions, 'rest' | 'levelUp' | 'equip'>;
}

export type WellFlow = ReturnType<typeof wellFlow>;

export function wellFlow(host: WellHost) {
  const { shell, audio, game, commit } = host;
  /** Said on the next Lantern card, once: what the run has come to. */
  let broken: string[] = [];

  /** Where the well was looked down from, to go back to. */
  let leave: () => void = host.toMap;

  const headOf = (began: number): Screen =>
    wellScreen(game(), began, {
      choose: (to) => shell.put(headOf(to)),
      goDown: (from) => void goDown(from),
      records: () => records(),
      leave: () => leave(),
    });

  async function goDown(from: number): Promise<void> {
    const next = enterWell(game(), from);
    // And the area outside, which from the title may not be there yet.
    if (!next || !(await host.canReach([next.area, FIELD, ...areasBelow(next)]))) return;
    commit(next);
    audio.ui('travel');
    if (from > 0) host.toLantern(WELL_LANTERN.begun);
    else toFloor();
  }

  function toHead(back: () => void): void {
    leave = back;
    broken = [];
    audio.music('lantern');
    void shell.fadeTo(() => headOf(game().well.lit));
  }

  /** From a Lantern: the next five floors may draw on areas that are not loaded. */
  async function goOn(): Promise<void> {
    if (await host.canReach([FIELD, ...areasBelow(game())])) toFloor();
  }

  function toFloor(): void {
    shell.theme = AREAS[floorOf(game())!.host].theme;
    audio.music(AREAS[floorOf(game())!.host].theme, 'explore');
    void shell.fadeTo(() =>
      floorScreen(game(), {
        enter,
        back: () => (atWellLantern(game()) ? host.toLantern([]) : climb()),
        pack: host.pack,
        menu: host.menu,
      }),
    );
  }

  function enter(): void {
    const entered = enterFloor(game());
    if (!entered) return;
    audio.ui('travel');
    const next = commit({ ...entered.state, battle: battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed) });
    host.openChamber(next, next.battle!);
  }

  function climb(): void {
    const out = climbOut(game());
    if (!out) return;
    commit(out);
    audio.ui('travel');
    host.toMap();
  }

  /** Between floors, or at a Lantern. */
  const resume = (): void => (game().well.run!.cleared > 0 && atWellLantern(game()) ? host.toLantern([]) : toFloor());

  function win(state: GameState, fight: BattleState): void {
    const floor = floorOf(state)!;
    // Before the state moves on: the relics are those of the floor just won.
    const { chamber } = enterFloor({ ...state, battle: null })!;
    const done = finishFloor(state, fight);
    if (!done) return;
    const { won, lantern } = done;
    commit(won.state);
    host.whenOver(() => {
      audio.music('victory');
      if (won.reclaimed > 0 || won.gains.length > 0) void wait(won.slain ? TOLD_AFTER.slain : TOLD_AFTER.won).then(() => audio.ui('reclaim'));
      shell.say(`${won.slain ? 'Vigil kept' : 'Chamber stilled'}. ${plural(won.motes, 'mote')}.${gainLine(won.gains)}${won.oath ? ` ${oathBook().newsLine(won.oath)}` : ''}`);
      const onward = (): void => {
        if (!lantern) return toFloor();
        broken = [...recordLines(lantern.records, floor.number, won.state.well.run!.turns), ...milestoneLines(state, won.state)];
        host.toLantern(lantern.isNew ? WELL_LANTERN.kindled : WELL_LANTERN.again, lantern.isNew);
        if (lantern.isNew) void shell.settled().then(() => audio.ui('lantern'));
      };
      shell.put(victoryScreen({ chamber: floorName(floor.number), won, relics: relicsTaken(chamber, fight) }, () => host.leaveField(onward)));
    });
  }

  function fall(state: GameState, fight: BattleState): void {
    const died = dieInWell(state, fight);
    if (!died) return;
    commit(died.state);
    const hint = died.remnant ? host.remnantHint() : null;
    const place = `${midway(WELL_NAME)}, on floor ${count(died.floor)}`;
    const lines = [...recordLines(died.records, died.floor, state.well.run!.turns + fight.turn), ...milestoneLines(state, died.state)];
    host.whenOver(() => {
      audio.music('death');
      shell.say(`The light fails. ${died.remnant ? `${plural(died.remnant.motes, 'mote')} left in ${place}.` : ''} ${lines.join(' ')}`);
      const woken = ['You wake where the light was last kept.', 'The well is as deep as it was.'];
      shell.put(deathScreen(place, died, hint?.text ?? null, () => host.leaveField(() => host.toLantern(woken)), lines, button('Your card', () => void shareSheet(shell, died.state), { id: 'card' })));
    });
  }

  function goBack(state: GameState, fight: BattleState): void {
    const back = retreatInWell(state, fight);
    if (!back) return;
    commit(back.state);
    broken = [...recordLines(back.records, state.well.run!.cleared + 1, state.well.run!.turns + fight.turn), ...milestoneLines(state, back.state)];
    host.whenOver(() => host.leaveField(() => (back.lantern === null ? host.toMap() : host.toLantern(WELL_LANTERN.wick))));
  }

  const lanternOf = (news: string[], kindling: boolean): Screen => {
    const lines = broken;
    broken = [];
    // Soon wanted.
    expectAreas(areasBelow(game()));
    return wellLanternScreen(game(), news, kindling, lines, { goOn: () => void goOn(), climbOut: climb, ...host.lantern });
  };

  /** Over whatever screen is up. `then` is what closing it does. */
  function records(then?: () => void): void {
    let after = then;
    const card = (): void => {
      after = undefined;
      void shareSheet(shell, game(), () => records(then));
    };
    const close = shell.sheet('Records', [el('h2', {}, 'Records'), recordsList(game()), el('div', { class: 'buttons pair' }, button('Your card', card, { id: 'card' }), button('Close', () => close(), { cue: 'back', look: 'main', id: 'close' }))], () => after?.());
  }

  /** The words a death would be paid for with, before it is asked for. */
  function priceOfDeath(state: GameState, fight: BattleState): string[] {
    const { remnant, lost } = dieInWell(state, fight)!;
    const left = remnant ? `You leave ${plural(remnant.motes, 'mote')} here, and come out of the well.` : 'You come out of the well.';
    return [`Abandoning a floor counts as a death, and ends the descent. ${left}`, ...(lost > 0 ? [`The ${plural(lost, 'mote')} you left before will be gone for good.`] : [])];
  }

  /** The floor the player is on, as a chamber. */
  function fightAt(state: GameState): Fight {
    const floor = floorOf(state)!;
    return { name: floorName(floor.number), theme: AREAS[floor.host].theme, isBoss: floor.isBoss, goal: floorGoal(floor), marks: marksOn(state.well.run!.seed, floor.number) };
  }

  /** Whether a saved battle is that of the floor the player is on. */
  const isHere = ({ well: { run } }: GameState, { chamber }: BattleState): boolean => !!run && chamber === floorId(run.seed, run.cleared + 1);

  /** The rules in force on it, for the pause panel. */
  const turnsOf = (state: GameState): HTMLElement | null => turnList(floorOf(state)!.turns);

  return { fightAt, isHere, turnsOf, toHead, resume, win, fall, goBack, lanternOf, records, priceOfDeath };
}
