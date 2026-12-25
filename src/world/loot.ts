// What was found: the sim's rolls, turned into things by an area's loot tables.
import { rngOf, seedFrom } from '../core/rng';
import { AREAS } from '../data/areas';
import { DUPLICATE_SHARDS } from '../data/tuning-gear';
import type { BattleState, LootRoll } from '../sim/types';
import { luckOf } from './character';
import { progressIn } from './progress';
import { shardsAt } from './scale';
import type { AreaLoot, AreaNode, Character, Found, GameState, Item, LootEntry } from './types';

export const ownsGear = (character: Character, item: Item): boolean => {
  switch (item.kind) {
    case 'sling':
      return [character.sling, ...character.slings].some((s) => s.id === item.id);
    case 'rite':
      return character.rites.includes(item.id);
    case 'charm':
      return character.charms.includes(item.id);
    default:
      return false;
  }
};

/** Puts something in the character's hands. Gear owned already is given as shards, which `instead` then says. */
export function gain(character: Character, item: Item): { character: Character; instead?: Item } {
  if (ownsGear(character, item)) {
    const instead: Item = { kind: 'shards', count: DUPLICATE_SHARDS };
    return { character: gain(character, instead).character, instead };
  }
  switch (item.kind) {
    case 'sling':
      return { character: { ...character, slings: [...character.slings, { id: item.id, plus: 0 }] } };
    case 'rite':
      return { character: { ...character, rites: [...character.rites, item.id] } };
    case 'charm':
      return { character: { ...character, charms: [...character.charms, item.id] } };
    default:
      return { character: { ...character, inventory: { ...character.inventory, [item.kind]: character.inventory[item.kind] + item.count } } };
  }
}

function draw(table: LootEntry[], luck: number, seed: string): Item | null {
  const weights = table.map(({ item, weight }) => (item ? weight : weight / luck));
  let left = rngOf({ rng: seedFrom(seed) }).float() * weights.reduce((sum, w) => sum + w, 0);
  for (const [i, weight] of weights.entries()) {
    left -= weight;
    if (left < 0) return table[i].item;
  }
  return null;
}

function tableFor(loot: AreaLoot, { source, enemy }: LootRoll): LootEntry[] {
  if (source === 'key') return [{ weight: 1, item: { kind: 'keys', count: 1 } }];
  if (source === 'chest') return loot.chest;
  return (enemy && loot.named?.[enemy]) || loot.slain;
}

/** Where a roll is looked up, and what a lot of shards is multiplied by there. */
export interface Source {
  /** In the seed of every draw. */
  id: string;
  loot: AreaLoot;
  shards: number;
}

/** One roll, as a place's tables have it. The same roll in the same save always comes to the same thing. */
export function resolveFrom({ character, seed }: Pick<GameState, 'character' | 'seed'>, { id, loot: tables, shards }: Source, loot: LootRoll): { character: Character; found: Found | null } {
  const { source, enemy, roll } = loot;
  const drawn = draw(tableFor(tables, loot), luckOf(character), `${seed}/${id}/${enemy ?? source}/${roll}`);
  if (!drawn) return { character, found: null };
  const item: Item = drawn.kind === 'shards' ? { ...drawn, count: drawn.count * shards } : drawn;
  const { character: next, instead } = gain(character, item);
  return { character: next, found: { source, ...(enemy && { enemy }), item, ...(instead && { instead }) } };
}

export const resolve = (state: Pick<GameState, 'character' | 'seed'>, area: string, loot: LootRoll): { character: Character; found: Found | null } =>
  resolveFrom(state, { id: area, loot: AREAS[area].loot, shards: shardsAt(AREAS[area]) }, loot);

/** Everything found in a chamber that was won. A chest and a key relic hang again after a rest, but only ever hold something once a cycle. */
export function takeLoot(state: GameState, node: AreaNode, battle: BattleState): Pick<GameState, 'character' | 'lockedChests'> & { opened: string[]; found: Found[]; locked: boolean } {
  let { character, lockedChests } = state;
  const before = progressIn(state).opened;
  const opened = new Set(before);
  const found: Found[] = [];
  let locked = false;
  for (const loot of battle.loot) {
    if (loot.source !== 'slain') {
      const once = `${node.id}:${loot.source}`;
      if (before.includes(once)) continue;
      opened.add(once);
    }
    if (loot.source === 'chest' && 'locked' in node && node.locked) {
      lockedChests = [...lockedChests, { area: state.area, node: node.id, roll: loot.roll }];
      locked = true;
      continue;
    }
    const resolved = resolve({ character, seed: state.seed }, state.area, loot);
    character = resolved.character;
    if (resolved.found) found.push(resolved.found);
  }
  return { character, opened: [...opened], lockedChests, found, locked };
}
