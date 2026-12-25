// Oaths (GDD §6.5): watching a chamber for what one asks, earning its ranks, and swearing to another. In the style of ./run.
import { AREAS } from '../data/areas';
import { BOSS_PARRIES, BOSS_RITES, CHANGE_SHARE, FAINT, GREAT_DROP, OATH_RANKS, OATHS } from '../data/oaths';
import type { BattleEvent, BattleState, Cell } from '../sim/types';
import { nodeOf } from './area';
import { levelCost, loadoutOf } from './character';
import { gain } from './loot';
import { deepestOf } from './records';
import { MEASURES, type Character, type Deeds, type Found, type GameState, type Measure, type OathKept, type OathNews, type OathTask, type Sworn } from './types';

export const NO_DEEDS: Deeds = { dropped: 0, mostDropped: 0, greatDrops: 0, slain: 0, felled: 0, parries: 0, rites: 0, gilt: 0, mostGilt: 0, caches: 0, phials: 0, wounds: 0 };

type Counts = OathKept['counts'];

const isSoul = ({ kind }: Cell): boolean => kind === 'orb' || kind === 'wild';
const isGilt = (cell: Cell): boolean => cell.kind === 'orb' && cell.humour === 'gilt';

/** Adds what one command came to. The app calls it with the events of every `act`. */
export function witness(state: GameState, events: BattleEvent[]): GameState {
  const deeds = { ...state.deeds };
  let dropped = 0;
  let gilt = 0;
  for (const event of events) {
    switch (event.kind) {
      case 'fall':
        dropped += event.cells.filter(({ cell }) => isSoul(cell)).length;
        gilt += event.cells.filter(({ cell }) => isGilt(cell)).length;
        break;
      case 'pop':
        if (event.humour === 'gilt') gilt += event.cells.length;
        break;
      case 'hurt':
        if (event.source === 'drop') deeds.felled++;
        break;
      case 'slain':
        deeds.slain++;
        break;
      case 'stagger':
        deeds.parries++;
        break;
      case 'rite':
        deeds.rites++;
        break;
      case 'collect':
        if (event.relic === 'motes') deeds.caches++;
        break;
      case 'heal':
        if (event.source === 'phial') deeds.phials++;
        break;
      case 'wound':
        deeds.wounds++;
        break;
    }
  }
  deeds.dropped += dropped;
  deeds.mostDropped = Math.max(deeds.mostDropped, dropped);
  if (dropped >= GREAT_DROP) deeds.greatDrops++;
  deeds.gilt += gilt;
  deeds.mostGilt = Math.max(deeds.mostGilt, gilt);
  return { ...state, deeds };
}

/** What a chamber just won is worth to an oath. `unrested` is how many have been won there since the last rest, this one among them. */
export function worthOf({ phials, wounds, parries, rites, ...rest }: Deeds, { player, enemies, misses, missLimit, loadout }: BattleState, { isBoss, unrested }: { isBoss: boolean; unrested: number }): Counts {
  const one = (is: boolean): number => (is ? 1 : 0);
  return {
    ...rest,
    parries,
    mostParries: parries,
    rites,
    mostRites: rites,
    unhurt: one(enemies.length > 0 && wounds === 0),
    dry: one(phials === 0),
    dryBosses: one(isBoss && phials === 0),
    faint: one(player.health <= player.maxHealth * FAINT),
    pressed: one(misses + loadout.sling.pressWeight >= missLimit),
    parriedBosses: one(isBoss && parries >= BOSS_PARRIES),
    riteBosses: one(isBoss && rites >= BOSS_RITES),
    mostUnrested: unrested,
  };
}

/** Adds these to the oath sworn, if there is one. Ranks are for `keepOath` to give. */
export function counted(state: GameState, worth: Counts): GameState {
  const { character } = state;
  if (character.oath === null) return state;
  const kept = character.oaths[character.oath];
  const counts = { ...kept.counts };
  for (const [measure, by] of Object.entries(worth) as Array<[Measure, number]>) {
    const before = counts[measure] ?? 0;
    const after = MEASURES[measure] === 'best' ? Math.max(before, by) : before + by;
    if (after > 0) counts[measure] = after;
  }
  return { ...state, character: { ...character, oaths: { ...character.oaths, [character.oath]: { ...kept, counts } } } };
}

/** As much of a save as an oath looks at. */
export type Standing = Pick<GameState, 'character' | 'records'>;
const UNSWORN: OathKept = { rank: 0, counts: {} };

/** How far an oath has been kept, sworn now or not. */
export const keptOf = ({ oaths }: Pick<Character, 'oaths'>, id: string): OathKept => (Object.hasOwn(oaths, id) ? oaths[id] : UNSWORN);

/** How far a task has come, and no further than its goal. */
export function progressOf({ character, records }: Standing, id: string, { measure, goal }: OathTask): number {
  return Math.min(goal, measure === 'deepest' ? (deepestOf(records)?.floor ?? 0) : (keptOf(character, id).counts[measure] ?? 0));
}

const isDone = (state: Standing, id: string, task: OathTask): boolean => progressOf(state, id, task) >= task.goal;

/** The tasks for a rank, from 1. None beyond the last. */
export const tasksFor = (id: string, rank: number): OathTask[] => (Object.entries(OATHS[id].ranks[rank - 1] ?? {}) as Array<[Measure, number]>).map(([measure, goal]) => ({ measure, goal }));

/** The tasks for the next rank. None after the last. */
export const tasksAhead = (character: Pick<Character, 'oaths'>, id: string): OathTask[] => tasksFor(id, keptOf(character, id).rank + 1);

/**
 * Gives the ranks that have been earned, with what comes with them, and says what is new since `before`. Call it after
 * whatever changes the counts and has somebody to tell: a chamber or a floor won, the Vigil turned.
 */
export function keepOath(before: GameState, state: GameState): { state: GameState; news: OathNews | null } {
  const { oath } = state.character;
  if (oath === null) return { state, news: null };
  const { rewards } = OATHS[oath];
  const tasks = tasksAhead(state.character, oath).filter((task) => isDone(state, oath, task) && !isDone(before, oath, task));
  const from = keptOf(state.character, oath);
  let { rank } = from;
  let { character } = state;
  const found: Found[] = [];
  while (rank < OATH_RANKS && tasksFor(oath, rank + 1).every((task) => isDone(state, oath, task))) {
    rank++;
    for (const { item } of rewards.filter((r) => r.rank === rank)) {
      const { character: richer, instead } = gain(character, item);
      character = richer;
      found.push({ source: 'oath', item, ...(instead && { instead }) });
    }
  }
  if (rank === from.rank) return { state, news: tasks.length > 0 ? { oath, tasks, rank: null, found } : null };
  return { state: { ...state, character: { ...character, oaths: { ...character.oaths, [oath]: { ...from, rank } } } }, news: { oath, tasks, rank, found } };
}

/** In motes, to change to another oath. The first is free. */
export const oathCost = ({ oath, level }: Character): number => (oath === null ? 0 : Math.round(levelCost(level) * CHANGE_SHARE));

/** Swears to an oath where they are sworn. The one before it is set aside, with all that was done for it. */
export function swear(state: GameState, id: string): Sworn | null {
  const { character } = state;
  const cost = oathCost(character);
  if (state.battle || state.well.run || nodeOf(AREAS[state.area], state.at).kind !== 'oaths' || !Object.hasOwn(OATHS, id) || character.oath === id || character.motes < cost) return null;
  const sworn: GameState = { ...state, character: { ...character, motes: character.motes - cost, oath: id, oaths: { ...character.oaths, [id]: keptOf(character, id) } } };
  const { state: next, news } = keepOath(sworn, sworn);
  const { maxHealth } = loadoutOf(next.character);
  return { state: { ...next, carried: { ...next.carried, health: Math.min(next.carried.health, maxHealth) } }, cost, news };
}
