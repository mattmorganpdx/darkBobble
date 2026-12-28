// A descent of the Deepwell (GDD §6.4): in at the head or at a Lantern, floor by floor, and out by climbing, by a wick or by
// dying. In the style of ./run. Where the player was in the Underkeep is not touched, and is where they come out.
import { rngOf, seedFrom } from '../core/rng';
import { WARDEN_LOOT, WELL_LOOT, WELL_MESSAGES } from '../data/deepwell';
import { STRETCH } from '../data/tuning-deepwell';
import { LONG_WAY } from '../data/tuning-spoils';
import { LIFETIME_CAP } from '../data/tuning-character';
import type { BattleState } from '../sim/types';
import { addLifetime, loadoutOf } from './character';
import { isHanging, topped } from './gains';
import { floorAt, floorChamber, floorId, shardsOn, underTurns } from './floors';
import { resolveFrom, type Source } from './loot';
import { scratched, type Mark } from './messages';
import { counted, keepOath, NO_DEEDS, worthOf } from './oaths';
import { hasLantern, isWellOpen, WELL, wellRemnant } from './place';
import { measured } from './records';
import { carriedFrom, restAt, tallied, withItems } from './run';
import { takeSpoils } from './spoils';
import type { AreaLoot, Carried, Character, Entered, Floor, FloorWon, Found, Gain, GameState, WellDeath, WellRetreat } from './types';

const rested = ({ character }: GameState): Carried => ({ health: loadoutOf(character).maxHealth, phials: character.phialsMax, curse: 0 });

/** The floors a run may begin under: the head of the well, and every Lantern down to the deepest that is lit. */
export const canBeginAt = ({ well }: GameState, floor: number): boolean => floor === 0 || (hasLantern(floor) && floor <= well.lit);

/**
 * Begins a run under this floor. It is a well nobody has seen, unless something of the player's hangs in the last one: then
 * it is that one again. They go in rested, and what they were carrying of harm is kept for when they come out.
 */
export function enterWell(state: GameState, began: number): GameState | null {
  const { well, character } = state;
  if (state.battle || well.run || !isWellOpen(state) || !canBeginAt(state, began)) return null;
  const dug = wellRemnant(state) && well.dug > 0 ? well.dug : well.dug + 1;
  return {
    ...state,
    well: { ...well, dug, run: { seed: seedFrom(`${state.seed}/${WELL}/${dug}`), level: character.level, began, cleared: began, turns: 0, outside: state.carried } },
    carried: rested(state),
  };
}

/** The floor the player is on, or is about to go down to. `null` outside the Deepwell. What it draws on must be loaded. */
export function floorOf({ well: { run } }: Pick<GameState, 'well'>): Floor | null {
  return run && floorAt(run.seed, run.cleared + 1, run.level);
}

const remnantOn = (state: GameState, floor: number): number => {
  const remnant = wellRemnant(state);
  return remnant?.floor === floor ? remnant.motes : 0;
};

/** What motes from orbs and the slain are multiplied by, for all the floors won since the run began. It ends with the run. */
export const longWay = ({ well: { run } }: Pick<GameState, 'well'>): number => 1 + (run ? Math.min(LONG_WAY.most, LONG_WAY.each * (run.cleared - run.began)) : 0);

/** As `enterChamber`, for the next floor down. */
export function enterFloor(state: GameState): Entered | null {
  const floor = floorOf(state);
  if (state.battle || !floor) return null;
  const attempts = state.attempts + 1;
  const { pitch, cure, wick } = state.character.inventory;
  const loadout = underTurns(loadoutOf(state.character), floor.turns);
  return {
    state: { ...state, attempts, deeds: NO_DEEDS },
    chamber: floorChamber(state.well.run!.seed, floor, remnantOn(state, floor.number)),
    loadout: { ...loadout, moteGain: loadout.moteGain * longWay(state) },
    carried: { ...state.carried, items: { pitch, cure, wick } },
    seed: seedFrom(`${state.seed}/${attempts}`),
  };
}

/** No purse holds more than the counter can show. */
const held = (motes: number): number => Math.min(LIFETIME_CAP, motes);

/** What a battle leaves behind however it ended: what was not used, its turns, and the motes it freed on the score. They are not in hand yet. */
function after(state: GameState, battle: BattleState, died = 0): { state: GameState; freed: number; collected: boolean } {
  const run = state.well.run!;
  const own = remnantOn(state, run.cleared + 1);
  const collected = own > 0 && !isHanging(battle, 'remnant');
  const freed = battle.player.motes - (collected ? own : 0);
  return {
    state: {
      ...state,
      character: addLifetime(withItems(state.character, battle), freed),
      carried: carriedFrom(battle),
      tally: tallied(state, battle, died),
      well: { ...state.well, run: { ...run, turns: run.turns + battle.turn } },
      battle: null,
    },
    freed,
    collected,
  };
}

/** Everything found on a floor of the Deepwell that was won. A chest there is full each time it is come to. */
function takeWellLoot(state: GameState, { number, warden }: Floor, battle: BattleState): { character: Character; found: Found[]; gains: Gain[] } {
  let { character } = state;
  const found: Found[] = [];
  const loot: AreaLoot = { ...WELL_LOOT, named: { ...WELL_LOOT.named, ...(warden && { [warden]: WARDEN_LOOT }) } };
  const place: Source = { id: `${WELL}/${number}`, loot, shards: shardsOn(number, state.well.run!.level) };
  for (const roll of battle.loot) {
    const resolved = resolveFrom({ character, seed: state.seed }, place, roll);
    character = resolved.character;
    if (resolved.found) found.push(resolved.found);
  }
  const last = warden && battle.loot.find((roll) => roll.enemy === warden);
  if (!last) return { character, found, gains: [] };
  const spoils = takeSpoils({ character, seed: state.seed }, number, warden, last.roll);
  return { ...spoils, found: [...found, ...spoils.found] };
}

/** On the last floor before a Lantern, the player goes on to it and sits down, which is a rest. */
export function finishFloor(state: GameState, battle: BattleState): FloorWon | null {
  const floor = floorOf(state);
  if (battle.phase !== 'won' || !floor) return null;
  const { number } = floor;
  const { state: spent, freed } = after(state, battle);
  // Winning the floor wins back a remnant still hanging in it, as in any chamber.
  const reclaimed = remnantOn(state, number);
  const motes = freed + reclaimed;
  const { character, found, gains } = takeWellLoot(spent, floor, battle);
  const { run, lit } = spent.well;
  let next: GameState = {
    ...spent,
    character: { ...character, motes: held(character.motes + motes) },
    remnant: reclaimed > 0 ? null : state.remnant,
    carried: topped(spent.carried, gains),
    // A phial is as full on the way out as it was when it was found.
    well: { ...spent.well, run: { ...run!, cleared: number, outside: topped(run!.outside, gains) } },
  };
  let lantern: FloorWon['lantern'] = null;
  if (hasLantern(number)) {
    const { records, kinds } = measured(next, number);
    lantern = { isNew: number > lit, records: kinds };
    next = { ...next, records, carried: rested(next), well: { ...next.well, lit: Math.max(lit, number) } };
  }
  const slain = floor.isBoss ? floor.warden! : null;
  const { state: kept, news } = keepOath(state, counted(next, worthOf(next.deeds, battle, { isBoss: floor.isBoss, unrested: ((number - 1) % STRETCH) + 1 })));
  return { won: { state: kept, motes, reclaimed, opened: null, slain, found: [...found, ...(news?.found ?? [])], locked: false, oath: news, gains, phialLeft: false }, floor: number, lantern };
}

/** The run is over. Everything carried is left on the floor, and the player wakes where they last rested, outside. */
export function dieInWell(state: GameState, battle: BattleState): WellDeath | null {
  if (!state.well.run) return null;
  const floor = state.well.run.cleared + 1;
  const { state: spent, collected } = after(state, battle, 1);
  const dropped = held(state.character.motes + battle.player.motes);
  const remnant = dropped > 0 ? { area: WELL, node: String(floor), motes: dropped } : null;
  const { records, kinds } = measured(spent, floor);
  const { state: woken } = restAt({ ...spent, character: { ...spent.character, motes: 0 }, remnant, records, well: { ...spent.well, run: null } }, state.lastLantern);
  return { state: woken, remnant, lost: collected ? 0 : (state.remnant?.motes ?? 0), wokeAt: state.lastLantern, floor, records: kinds };
}

/** Out by the head of the well, as the player went in but for what they have gained. */
function out(state: GameState): GameState {
  const { health, phials, curse } = state.well.run!.outside;
  const whole = rested(state);
  return { ...state, carried: { health: Math.min(health, whole.health), phials: Math.min(phials, whole.phials), curse }, well: { ...state.well, run: null } };
}

/** Ends the run, from a Lantern or before the first floor. */
export function climbOut(state: GameState): GameState | null {
  const { run } = state.well;
  return run && !state.battle && (run.cleared === 0 || hasLantern(run.cleared)) ? out(state) : null;
}

/** By homeward wick, to the last Lantern passed, or out if there was none. It is not a rest. The floors since are to do again. */
export function retreatInWell(state: GameState, battle: BattleState): WellRetreat | null {
  if (battle.phase !== 'retreated' || !state.well.run) return null;
  const { state: spent, collected } = after(state, battle);
  const { player } = battle;
  const floor = state.well.run.cleared + 1;
  const { records, kinds } = measured(spent, floor);
  const lantern = Math.max(...Array.from({ length: floor }, (_, n) => n).filter((n) => n === 0 || hasLantern(n)));
  const next: GameState = {
    ...spent,
    character: { ...spent.character, motes: held(spent.character.motes + player.motes) },
    remnant: collected ? null : state.remnant,
    records,
    well: { ...spent.well, run: { ...spent.well.run!, cleared: lantern } },
  };
  return lantern > 0 ? { state: next, lantern, records: kinds } : { state: out(next), lantern: null, records: kinds };
}

/** The messages on a floor of a well: rarely any, or a long way down they would all have been read. */
export const marksOn = (seed: number, floor: number): Mark[] => (rngOf({ rng: seedFrom(`${seed}/${floor}/written`) }).chance(0.35) ? scratched(WELL, WELL_MESSAGES, floorId(seed, floor)) : []);
