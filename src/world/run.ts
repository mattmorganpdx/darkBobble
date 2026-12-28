// The run: moving through an area, winning, dying and resting (GDD §6). Every function leaves the state it was
// given alone and returns the next one with what changed. `null` means the move is not allowed.

import { seedFrom } from '../core/rng';
import { AREAS, FIRST_AREA } from '../data/areas';
import { ITEM_KINDS, type BattleState } from '../sim/types';
import { chamberFor, hasChamber, nodeOf, openEdges } from './area';
import { addLifetime, levelCost, levelUp, loadoutOf, newCharacter } from './character';
import { dueAt, give, isHanging, phialAt, placeId, topped } from './gains';
import { takeLoot } from './loot';
import { atWellLantern, NO_WELL } from './place';
import { counted, keepOath, NO_DEEDS, worthOf } from './oaths';
import { isCleared, progressIn, withProgress } from './progress';
import { NO_RECORDS } from './records';
import { SAVE_VERSION } from './save';
import type { Character, Died, Entered, Finished, GameState, OriginId, Raised, Rested, Retreated, Stat, Travelled } from './types';

export function newGame(origin: OriginId, seed: number): GameState {
  const character = newCharacter(origin);
  const area = AREAS[FIRST_AREA];
  return {
    version: SAVE_VERSION,
    seed,
    attempts: 0,
    character,
    cycle: 1,
    area: area.id,
    at: area.start,
    from: null,
    lastLantern: area.start,
    progress: {},
    carried: { health: loadoutOf(character).maxHealth, phials: character.phialsMax, curse: 0 },
    remnant: null,
    lockedChests: [],
    sold: {},
    met: {},
    read: [],
    tally: { deaths: 0, turns: 0 },
    deeds: NO_DEEDS,
    hints: { on: true, seen: [] },
    well: NO_WELL,
    records: NO_RECORDS,
    battle: null,
  };
}

function isPassable(state: GameState, id: string): boolean {
  return !hasChamber(nodeOf(AREAS[state.area], id)) || isCleared(state, { id });
}

/** From anywhere with no chamber to clear, anywhere joined to it. From a chamber not yet cleared, only back. */
export function canTravel(state: GameState, node: string): boolean {
  if (state.battle || state.well.run) return false;
  const joined = openEdges(AREAS[state.area], progressIn(state).shortcuts).some(
    ([a, b]) => (a === state.at && b === node) || (b === state.at && a === node),
  );
  return joined && (isPassable(state, state.at) || node === state.from);
}

export function travel(state: GameState, node: string): Travelled | null {
  if (!canTravel(state, node)) return null;
  return { state: { ...state, at: node, from: state.at }, from: state.at, to: nodeOf(AREAS[state.area], node) };
}

/** The remnant's motes, if it lies in the chamber the player is at. */
function remnantHere(state: GameState): number {
  const { remnant } = state;
  return remnant && remnant.area === state.area && remnant.node === state.at ? remnant.motes : 0;
}

/** Whether the battle's motes already include the remnant: it was here, and is no longer in the clot. */
function hasCollected(state: GameState, battle: BattleState): boolean {
  return remnantHere(state) > 0 && !isHanging(battle, 'remnant');
}

/** Pass the result to `BattleApi.start`, then put the battle in `state.battle`. */
export function enterChamber(state: GameState): Entered | null {
  if (state.battle || state.well.run || isPassable(state, state.at)) return null;
  const attempts = state.attempts + 1;
  const { pitch, cure, wick } = state.character.inventory;
  const area = AREAS[state.area];
  const node = nodeOf(area, state.at);
  return {
    state: { ...state, attempts, deeds: NO_DEEDS },
    chamber: chamberFor(area, node.id, state.cycle, { remnant: remnantHere(state), phial: phialAt(state.character, area, node.id) }),
    loadout: loadoutOf(state.character),
    carried: { ...state.carried, items: { pitch, cure, wick } },
    seed: seedFrom(`${state.seed}/${attempts}`),
  };
}

export function finishChamber(state: GameState, battle: BattleState): Finished | null {
  const area = AREAS[state.area];
  const node = nodeOf(area, state.at);
  if (battle.phase !== 'won' || isPassable(state, state.at)) return null;

  // Winning the chamber wins back a remnant still hanging in it. A slain boss's chamber never returns, so it would be lost.
  const reclaimed = remnantHere(state);
  const freed = battle.player.motes - (hasCollected(state, battle) ? reclaimed : 0);
  const motes = freed + reclaimed;
  const { cleared, shortcuts, slain: dead } = progressIn(state);
  const opened = area.shortcuts.find((s) => s.lever === node.id && !shortcuts.includes(s.id)) ?? null;
  const slain = node.kind === 'boss' ? node.boss : null;
  // What was used is gone before what was found comes in.
  const taken = takeLoot({ ...state, character: withItems(state.character, battle) }, node, battle);
  // Like the chest and the key, it is only had by winning.
  const due = dueAt(taken.character, area, node.id);
  const phialLeft = due === 'phial' && isHanging(battle, 'phial');
  const gains = due && !phialLeft ? [due] : [];
  const character = addLifetime(gains.reduce((c, gain) => give(c, gain, placeId(area.id, node.id)), taken.character), freed);
  const won: GameState = {
    ...state,
    character: { ...character, motes: character.motes + motes },
    progress: withProgress(state, {
      cleared: [...cleared, node.id],
      shortcuts: opened ? [...shortcuts, opened.id] : shortcuts,
      slain: slain ? [...dead, slain] : dead,
      opened: taken.opened,
    }),
    carried: topped(carriedFrom(battle), gains),
    remnant: reclaimed ? null : state.remnant,
    lockedChests: taken.lockedChests,
    tally: tallied(state, battle),
    battle: null,
  };
  // Bosses stay dead over a rest. The one just slain counts, and those before it do not.
  const unrested = 1 + cleared.filter((id) => nodeOf(area, id).kind !== 'boss').length;
  const { state: next, news } = keepOath(state, counted(won, worthOf(won.deeds, battle, { isBoss: slain !== null, unrested })));
  return { state: next, motes, reclaimed, opened, slain, found: [...taken.found, ...(news?.found ?? [])], locked: taken.locked, oath: news, gains, phialLeft };
}

export function carriedFrom({ player }: BattleState): GameState['carried'] {
  return { health: player.health, phials: player.phials, curse: player.hollowed ? 100 : player.curse };
}

export const tallied = ({ tally }: GameState, { turn }: BattleState, died = 0): GameState['tally'] => ({ deaths: tally.deaths + died, turns: tally.turns + turn });

/** What was not used of what was brought in. */
export function withItems(character: Character, { items }: BattleState): Character {
  const inventory = { ...character.inventory };
  for (const item of ITEM_KINDS) inventory[item] = items[item];
  return { ...character, inventory };
}

/** After a homeward wick. It is not a rest: health, phials and curse stay as they are, and nothing fills again. */
export function retreat(state: GameState, battle: BattleState): Retreated | null {
  if (battle.phase !== 'retreated' || isPassable(state, state.at)) return null;
  const collected = hasCollected(state, battle);
  const reclaimed = collected ? remnantHere(state) : 0;
  const { motes } = battle.player;
  const character = addLifetime(withItems(state.character, battle), motes - reclaimed);
  return {
    state: {
      ...state,
      at: state.lastLantern,
      from: null,
      character: { ...character, motes: character.motes + motes },
      carried: carriedFrom(battle),
      remnant: collected ? null : state.remnant,
      tally: tallied(state, battle),
      battle: null,
    },
    motes,
    reclaimed,
    wokeAt: state.lastLantern,
  };
}

export function die(state: GameState, battle: BattleState): Died | null {
  if (isPassable(state, state.at)) return null;
  const collected = hasCollected(state, battle);
  const freed = battle.player.motes - (collected ? remnantHere(state) : 0);
  const dropped = state.character.motes + battle.player.motes;
  const remnant = dropped > 0 ? { area: state.area, node: state.at, motes: dropped } : null;
  const woken = restAt(
    {
      ...state,
      // Motes freed count toward the score even if they are then dropped.
      character: { ...addLifetime(withItems(state.character, battle), freed), motes: 0 },
      remnant,
      tally: tallied(state, battle, 1),
      battle: null,
    },
    state.lastLantern,
  );
  return { state: woken.state, remnant, lost: collected ? 0 : (state.remnant?.motes ?? 0), wokeAt: state.lastLantern };
}

/** Whether the player is stood at a Lantern with no battle on, in an area or in the Deepwell. */
export const isAtLantern = (state: GameState): boolean => !state.battle && (state.well.run ? atWellLantern(state) : nodeOf(AREAS[state.area], state.at).kind === 'lantern');

/** In the Deepwell there is nothing to fill again: no floor is walked twice. */
export function rest(state: GameState): Rested | null {
  if (!isAtLantern(state)) return null;
  return state.well.run ? { ...sat(state), lantern: String(state.well.run.cleared), kindled: false, reset: [] } : restAt(state, state.at);
}

/** Health and phials filled, and curse lifted. */
function sat(state: GameState): Pick<Rested, 'state' | 'healed' | 'phials' | 'curseLifted'> {
  const { maxHealth } = loadoutOf(state.character);
  const { phialsMax } = state.character;
  const { health, phials, curse } = state.carried;
  return { state: { ...state, carried: { health: maxHealth, phials: phialsMax, curse: 0 } }, healed: maxHealth - health, phials: phialsMax - phials, curseLifted: curse };
}

/** Only this area's chambers fill again. */
export function restAt(state: GameState, lantern: string): Rested {
  const area = AREAS[state.area];
  const isBoss = (id: string): boolean => nodeOf(area, id).kind === 'boss';
  const { kindled: lit, cleared } = progressIn(state);
  const kindled = !lit.includes(lantern);
  const { state: whole, ...told } = sat(state);
  return {
    ...told,
    state: {
      ...whole,
      at: lantern,
      from: null,
      lastLantern: lantern,
      progress: withProgress(state, { kindled: kindled ? [...lit, lantern] : lit, cleared: cleared.filter(isBoss) }),
    },
    lantern,
    kindled,
    reset: cleared.filter((id) => !isBoss(id)),
  };
}

/** Buys a level at a Lantern. New health arrives full. */
export function raise(state: GameState, stat: Stat): Raised | null {
  if (!isAtLantern(state)) return null;
  const character = levelUp(state.character, stat);
  if (!character) return null;
  const gained = loadoutOf(character).maxHealth - loadoutOf(state.character).maxHealth;
  return {
    state: { ...state, character, carried: { ...state.carried, health: state.carried.health + gained } },
    stat,
    cost: levelCost(state.character.level),
  };
}
