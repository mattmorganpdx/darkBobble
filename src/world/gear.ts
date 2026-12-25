// Gear: wearing it, mending it, trading it, and getting into locked chests (GDD §5.3 to §5.6). In the style of ./run:
// every function leaves the state it was given alone, and `null` means it is not allowed.
import { AREAS } from '../data/areas';
import { CHARMS } from '../data/charms';
import { LATER } from '../data/cycles';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { GOODS_PRICE, MAX_PLUS, SELL_SHARE } from '../data/tuning-gear';
import { nodeOf } from './area';
import { loadoutOf, riteSlots } from './character';
import { gain, ownsGear, resolve } from './loot';
import { isAtLantern } from './run';
import { priceScale } from './scale';
import { wandererAt } from './wanderers';
import type { AreaNode, Bought, Character, Equipped, Found, GameState, Item, Offer, OwnedSling, Reinforced, Sold, Unlocked, Ware } from './types';

/** The node stood at, if it is of this kind and there is no battle on. Nobody trades in the Deepwell. */
function standingAt<K extends 'merchant' | 'smith' | 'wanderer'>(state: GameState, kind: K): Extract<AreaNode, { kind: K }> | null {
  const node = nodeOf(AREAS[state.area], state.at);
  return !state.battle && !state.well.run && node.kind === kind ? (node as Extract<AreaNode, { kind: K }>) : null;
}

// At a Lantern.

/** Health above a lower maximum is lost. A higher one is not filled. */
function refitted(state: GameState, character: Character): Equipped {
  const { maxHealth } = loadoutOf(character);
  return { state: { ...state, character, carried: { ...state.carried, health: Math.min(state.carried.health, maxHealth) } } };
}

/** Puts `id` in a slot. One already in another slot changes places with what was there; past the last one it goes on the end. */
function slotted(worn: string[], id: string, slot: number, slots: number): string[] | null {
  if (!Number.isInteger(slot) || slot < 0 || slot >= slots || worn[slot] === id) return null;
  const from = worn.indexOf(id);
  if (slot >= worn.length) {
    const next = [...worn.filter((w) => w !== id), id];
    return from === worn.length - 1 && from >= 0 ? null : next;
  }
  const next = [...worn];
  if (from >= 0) next[from] = worn[slot];
  next[slot] = id;
  return next;
}

export function equipSling(state: GameState, id: string): Equipped | null {
  const { character } = state;
  const sling = character.slings.find((s) => s.id === id);
  if (!isAtLantern(state) || !sling) return null;
  return refitted(state, { ...character, sling, slings: character.slings.map((s) => (s === sling ? character.sling : s)) });
}

/** `slot` is from 0 to `riteSlots(character) - 1`. */
export function equipRite(state: GameState, id: string, slot: number): Equipped | null {
  const { character } = state;
  if (!isAtLantern(state) || !character.rites.includes(id) || character.stats.attunement < RITES[id].attunement) return null;
  const equippedRites = slotted(character.equippedRites, id, slot, riteSlots(character));
  return equippedRites && refitted(state, { ...character, equippedRites });
}

export function removeRite(state: GameState, id: string): Equipped | null {
  const { character } = state;
  if (!isAtLantern(state) || !character.equippedRites.includes(id)) return null;
  return refitted(state, { ...character, equippedRites: character.equippedRites.filter((r) => r !== id) });
}

/** `slot` is from 0 to `character.charmSlots - 1`. */
export function equipCharm(state: GameState, id: string, slot: number): Equipped | null {
  const { character } = state;
  if (!isAtLantern(state) || !character.charms.includes(id)) return null;
  const equippedCharms = slotted(character.equippedCharms, id, slot, character.charmSlots);
  return equippedCharms && refitted(state, { ...character, equippedCharms });
}

export function removeCharm(state: GameState, id: string): Equipped | null {
  const { character } = state;
  if (!isAtLantern(state) || !character.equippedCharms.includes(id)) return null;
  return refitted(state, { ...character, equippedCharms: character.equippedCharms.filter((c) => c !== id) });
}

// At a smith.

/** Shards for a sling's next reinforcement, or `null` if it can take no more. */
export const reinforceCost = ({ id, plus }: OwnedSling): number | null => (plus < MAX_PLUS ? SLINGS[id].reinforce[plus] : null);

/** Any sling owned, in hand or not. */
export function reinforce(state: GameState, id: string = state.character.sling.id): Reinforced | null {
  const { character } = state;
  const { inventory } = character;
  const old = [character.sling, ...character.slings].find((s) => s.id === id);
  const cost = old ? reinforceCost(old) : null;
  if (!standingAt(state, 'smith') || !old || cost === null || inventory.shards < cost) return null;
  const sling = { ...old, plus: old.plus + 1 };
  const mended = (s: OwnedSling): OwnedSling => (s === old ? sling : s);
  return {
    state: {
      ...state,
      character: { ...character, sling: mended(character.sling), slings: character.slings.map(mended), inventory: { ...inventory, shards: inventory.shards - cost } },
    },
    sling,
    cost,
  };
}

// At a merchant.

/** In motes, in the first area's numbers, from a merchant who has not said otherwise. */
export function priceOf(item: Item): number {
  switch (item.kind) {
    case 'sling':
      return SLINGS[item.id].price;
    case 'rite':
      return RITES[item.id].price;
    case 'charm':
      return CHARMS[item.id].price;
    default:
      return GOODS_PRICE[item.kind] * item.count;
  }
}

/** What a merchant pays. Shards in a sling count, at what they would cost. It does not go up on the way down as prices do. */
export function sellPrice(item: Item): number {
  const shards = item.kind === 'sling' ? SLINGS[item.id].reinforce.slice(0, item.plus ?? 0).reduce((sum, cost) => sum + cost, 0) : 0;
  return Math.floor((priceOf(item) + shards * GOODS_PRICE.shards) * SELL_SHARE);
}

/** A price as it is asked: to the nearest ten once it has grown. */
const asked = (price: number, scale: number): number => (scale === 1 ? price : Math.round((price * scale) / 10) * 10);

const soldKey = (state: GameState, ware: Ware): string => `${state.area}/${state.at}/${ware.id}`;

function merchantStock(state: GameState): Ware[] | undefined {
  const later = LATER[`${state.area}/${state.at}`] ?? [];
  const stock = standingAt(state, 'merchant')?.stock;
  return stock && [...stock, ...later.filter(({ cycle = 1 }) => state.cycle >= cycle)];
}

/** What is for sale here, by a merchant or by a wanderer. */
const stockHere = (state: GameState): Ware[] => merchantStock(state) ?? (standingAt(state, 'wanderer') && wandererAt(state)?.stage.sells) ?? [];

/** What there is to buy here, as it stands. Empty when there is nothing. */
export function offers(state: GameState): Offer[] {
  const { character, sold } = state;
  const scale = priceScale(state);
  return stockHere(state).map((ware) => {
    const price = asked(ware.price ?? priceOf(ware.item), scale);
    const left = ware.limit === undefined ? null : Math.max(0, ware.limit - (sold[soldKey(state, ware)] ?? 0));
    const owned = ownsGear(character, ware.item);
    return { ware, price, left, owned, buyable: !owned && left !== 0 && character.motes >= price };
  });
}

/** One of a ware, by its id. */
export function buy(state: GameState, ware: string): Bought | null {
  const offer = offers(state).find((o) => o.ware.id === ware);
  if (!offer?.buyable) return null;
  const { item } = offer.ware;
  const { character } = gain(state.character, item);
  const key = soldKey(state, offer.ware);
  return {
    state: { ...state, character: { ...character, motes: character.motes - offer.price }, sold: { ...state.sold, [key]: (state.sold[key] ?? 0) + 1 } },
    item,
    cost: offer.price,
  };
}

/** Whether a merchant would take it: not a rite, nor anything in hand or worn, nor more than there are. */
export function canSell({ slings, charms, equippedCharms, inventory }: Character, item: Item): boolean {
  switch (item.kind) {
    case 'sling':
      return slings.some((s) => s.id === item.id);
    case 'rite':
      return false;
    case 'charm':
      return charms.includes(item.id) && !equippedCharms.includes(item.id);
    default:
      return Number.isInteger(item.count) && item.count > 0 && inventory[item.kind] >= item.count;
  }
}

function without(character: Character, item: Item): Character {
  switch (item.kind) {
    case 'sling':
      return { ...character, slings: character.slings.filter((s) => s.id !== item.id) };
    case 'rite':
      return character;
    case 'charm':
      return { ...character, charms: character.charms.filter((c) => c !== item.id) };
    default:
      return { ...character, inventory: { ...character.inventory, [item.kind]: character.inventory[item.kind] - item.count } };
  }
}

export function sell(state: GameState, item: Item): Sold | null {
  const { character } = state;
  if (!standingAt(state, 'merchant') || !canSell(character, item)) return null;
  const plus = character.slings.find((s) => item.kind === 'sling' && s.id === item.id)?.plus;
  const gained = sellPrice(item.kind === 'sling' ? { ...item, plus } : item);
  return { state: { ...state, character: { ...without(character, item), motes: character.motes + gained } }, item, gained };
}

// At a locked chest.

/** Spends a key on every chest that lies where the player stands. */
export function unlock(state: GameState): Unlocked | null {
  const isHere = ({ area, node }: { area: string; node: string }): boolean => area === state.area && node === state.at;
  const here = state.lockedChests.filter(isHere);
  const { inventory } = state.character;
  if (state.battle || state.well.run || here.length === 0 || inventory.keys < 1) return null;
  let character: Character = { ...state.character, inventory: { ...inventory, keys: inventory.keys - 1 } };
  const found: Found[] = [];
  for (const { roll } of here) {
    const resolved = resolve({ character, seed: state.seed }, state.area, { source: 'chest', roll });
    character = resolved.character;
    if (resolved.found) found.push(resolved.found);
  }
  return { state: { ...state, character, lockedChests: state.lockedChests.filter((chest) => !isHere(chest)) }, found };
}
