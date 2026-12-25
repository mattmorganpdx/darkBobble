// The people of the Underkeep: how often each has been called on, and how far the story of each has come. In the style of ./run.
import { AREAS, sketchOf } from '../data/areas';
import { WANDERERS } from '../data/wanderers';
import { nodeOf } from './area';
import { gain } from './loot';
import { progressIn } from './progress';
import type { Acquaintance, Found, GameState, Item, Met, WandererCondition, WandererDef, WandererStage } from './types';

const STRANGER: Acquaintance = { visits: 0, stage: 0, here: 0, given: false };
const knownAs = ({ met }: GameState, who: string): Acquaintance => (Object.hasOwn(met, who) ? met[who] : STRANGER);
const withMet = (state: GameState, who: string, now: Acquaintance): GameState => ({ ...state, met: { ...state.met, [who]: now } });

/** Calls on a keeper. `visits` counts this time. */
export function callOn(state: GameState, who: string): { state: GameState; visits: number } {
  const before = knownAs(state, who);
  const visits = before.visits + 1;
  return { state: withMet(state, who, { ...before, visits }), visits };
}

function holds(state: GameState, { given }: Acquaintance, condition: WandererCondition): boolean {
  switch (condition.kind) {
    case 'given':
      return given;
    case 'slain':
      return progressIn(state, condition.area).slain.includes(condition.boss);
    case 'kindled':
      return progressIn(state, condition.area).kindled.includes(condition.node);
    case 'level':
      return state.character.level >= condition.least;
    case 'deaths':
      return state.tally.deaths >= condition.least;
  }
}

const isThere = ({ at }: WandererStage): boolean => sketchOf(at.area)?.nodes.some((n) => n.id === at.node) ?? false;

const isBefore = ({ area, at }: GameState, stage: WandererStage | undefined): boolean => stage?.at.area === area && stage.at.node === at;

/**
 * The stage a wanderer's story is at: where they were last met, or the next one once all it waits for is so. Nobody goes on
 * while the player is standing in front of them. Stages in places that do not exist are passed over. `null` once there is
 * nowhere left for them to be, until there is.
 */
export function stageOf(state: GameState, { id, stages }: WandererDef, isWatched = isBefore(state, stages[knownAs(state, id).stage])): { index: number; stage: WandererStage } | null {
  const now = knownAs(state, id);
  const last = stages[now.stage];
  const isDone = now.here > 0 && !!last && !isWatched && (last.until ?? []).every((condition) => holds(state, now, condition));
  // Someone at the end of their story stays there.
  const from = isDone && now.stage < stages.length - 1 ? now.stage + 1 : now.stage;
  const index = stages.findIndex((stage, i) => i >= from && isThere(stage));
  return index < 0 ? null : { index, stage: stages[index] };
}

/** The wanderer at a node, or at the one stood at: `null` if it is no such place, or if they are not there now. */
export function wandererAt(state: GameState, node: string = state.at): { def: WandererDef; index: number; stage: WandererStage; isGiven: boolean } | null {
  const place = nodeOf(AREAS[state.area], node);
  const def = place.kind === 'wanderer' ? WANDERERS[place.who] : undefined;
  const now = def && stageOf(state, def);
  if (!def || !now || now.stage.at.area !== state.area || now.stage.at.node !== node) return null;
  const known = knownAs(state, def.id);
  return { def, ...now, isGiven: known.stage === now.index && known.given };
}

/** What a wanderer has left at a place they have gone on from, and `null` where they have never been. */
export function leftBehind(state: GameState, node: string): string | null {
  const place = nodeOf(AREAS[state.area], node);
  if (place.kind !== 'wanderer' || !WANDERERS[place.who]) return null;
  const now = knownAs(state, place.who);
  const index = WANDERERS[place.who].stages.findIndex(({ at }) => at.area === state.area && at.node === node);
  return now.here > 0 && index >= 0 && index <= now.stage ? WANDERERS[place.who].stages[index].gone : null;
}

/** Puts gifts in the player's hands. */
function handOver(state: GameState, gifts: Item[] = []): { state: GameState; found: Found[] } {
  let { character } = state;
  const found = gifts.map((item): Found => {
    const { character: next, instead } = gain(character, item);
    character = next;
    return { source: 'gift', item, ...(instead && { instead }) };
  });
  return { state: { ...state, character }, found };
}

/** Speaks with the wanderer stood before. What they have to give is given the first time at each stage. */
export function meet(state: GameState): Met | null {
  const there = state.battle || state.well.run ? null : wandererAt(state);
  if (!there) return null;
  const { def } = there;
  // The next part may be told in the same place, and then it begins when they are spoken to again.
  const next = stageOf(state, def, false);
  const { index, stage } = next && isBefore(state, next.stage) ? next : there;
  const before = knownAs(state, def.id);
  const isFirst = before.here === 0 || before.stage !== index;
  const here = isFirst ? 1 : before.here + 1;
  const given = !isFirst && before.given;
  const { state: richer, found } = handOver(state, isFirst ? stage.gives : []);
  const lines = isFirst || stage.again.length === 0 ? stage.first : stage.again[(here - 2) % stage.again.length];
  return { state: withMet(richer, def.id, { visits: before.visits + 1, stage: index, here, given }), isFirst, lines, found };
}

const canSpare = ({ character }: GameState, { kind, count }: Extract<Item, { count: number }>): boolean => character.inventory[kind] >= count;

/** What the wanderer here would have, if they have not had it, and whether there is enough to give. */
export function askedFor(state: GameState): (NonNullable<WandererStage['asks']> & { canGive: boolean }) | null {
  const there = wandererAt(state);
  const asks = there && !there.isGiven ? there.stage.asks : undefined;
  return asks ? { ...asks, canGive: canSpare(state, asks.item) } : null;
}

/** Gives the wanderer here what they ask for. They must have been met first. */
export function giveTo(state: GameState): Met | null {
  const there = state.battle || state.well.run ? null : wandererAt(state);
  const asks = askedFor(state);
  if (!there || !asks?.canGive) return null;
  const { def, index } = there;
  const known = knownAs(state, def.id);
  if (known.here === 0 || known.stage !== index) return null;
  const { kind, count } = asks.item;
  const { inventory } = state.character;
  const paid = { ...state, character: { ...state.character, inventory: { ...inventory, [kind]: inventory[kind] - count } } };
  const { state: next, found } = handOver(paid, asks.gives);
  return { state: withMet(next, def.id, { ...known, given: true }), isFirst: false, lines: asks.thanks, found };
}
