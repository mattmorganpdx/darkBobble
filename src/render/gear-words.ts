// What a rite or an item is called and does, short enough for one line over a thumb.
import { RITES } from '../data/rites';
import type { BattleState, EquippedRite, ItemKind, RiteEffect } from '../sim/types';

/** The name in the data, or for a rite made by hand its id. */
export const riteName = ({ id }: Pick<EquippedRite, 'id'>): string => RITES[id]?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

export function riteLine(effect: RiteEffect): string {
  switch (effect.kind) {
    case 'load':
      return effect.shot === 'ember' ? 'Loads an ember shot. Matched with Ember, it bursts.' : 'Loads a wild shot. It matches any humour.';
    case 'unbind':
      return 'Frees every orb of the humour you choose.';
    case 'still':
      return effect.phases === 1 ? 'The Gloam lose their next turn.' : `The Gloam lose their next ${effect.phases} turns.`;
    case 'lamplight':
      return 'Lifts all fog, and shows more of what comes next.';
    case 'reprieve':
      return effect.rows === 1 ? 'Takes back a row of the Press.' : `Takes back up to ${effect.rows} rows of the Press.`;
    case 'bolt':
      return 'Strikes the one you choose. It can stagger.';
    case 'ward':
      return 'Halves the next strike.';
    case 'mend':
      return `Heals ${Math.round(effect.share * 100)}% of your health over ${effect.turns} turns.`;
    case 'absolve':
      return 'Makes stone and cursed orbs ordinary again.';
  }
}

/** What to tap, for the rites that are aimed. */
export const AIM_WORDS = { humour: 'Choose a humour', enemy: 'Choose one of the Gloam', blight: 'Choose a stone or a cursed orb' };

export const ITEM_WORDS: Record<ItemKind, { name: string; line: string }> = {
  pitch: { name: 'Pitch flask', line: 'The next shot bursts where it lands.' },
  cure: { name: 'Cure-all', line: 'Clears curse, and undoes hollowing.' },
  wick: { name: 'Homeward wick', line: 'Leave for the last Lantern with your motes.' },
};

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
      return 'There is no one to strike.';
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
