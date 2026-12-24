// What is said of the controls in a chamber. What rites and items do is said in the data: `riteLine` in
// src/data/rites.ts and `GOODS_WORDS` in src/data/goods.ts.
import { RITES } from '../data/rites';
import type { BattleState, EquippedRite, ItemKind } from '../sim/types';

/** The name in the data, or for a rite made by hand its id. */
export const riteName = ({ id }: Pick<EquippedRite, 'id'>): string => RITES[id]?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

/** What to tap, for the rites that are aimed. */
export const AIM_WORDS = { humour: 'Choose a humour', enemy: 'Choose one of the Gloam', blight: 'Choose a stone or a cursed orb' };

/** Why a rite cannot be used now. */
export function riteRefusal(state: BattleState, slot: number): string {
  const { cost, effect } = state.loadout.rites[slot];
  if (state.charge < cost) return `${Math.floor(state.charge)} of ${cost} charge. Free more souls.`;
  switch (effect.kind) {
    case 'load':
      return 'The sling holds one already.';
    case 'unbind':
      return 'There is nothing to free.';
    case 'still':
      return state.boons.still > 0 ? 'They are still already.' : 'There is no one to still.';
    case 'lamplight':
      return 'There is nothing left to light.';
    case 'reprieve':
      return 'The Press has not gained on you.';
    case 'bolt':
      return state.enemies.some((e) => e.health > 0) ? 'Nothing here can be struck yet.' : 'There is no one to strike.';
    case 'ward':
      return 'You are warded already.';
    case 'mend':
      return state.boons.mend > 0 ? 'You are mending already.' : 'You are whole.';
    case 'absolve':
      return 'Nothing here is stone or cursed.';
  }
}

export const ITEM_REFUSAL: Record<ItemKind, string> = {
  pitch: 'The next shot is pitched already.',
  cure: 'There is no curse on you.',
  wick: 'It will not light.',
};
