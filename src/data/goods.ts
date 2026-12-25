// What the counted things are called, and what they are for (GDD §5.6). Their prices are in ./tuning-gear.ts.
import type { Goods } from '../world/types';

export interface GoodsWords {
  one: string;
  many: string;
  /** What it does, plainly. Read in a chamber too, over a thumb: keep it to a line or two at 14 px. */
  does: string;
  description: string;
}

export const GOODS_WORDS: Record<Goods, GoodsWords> = {
  shards: {
    one: 'Glass shard',
    many: 'Glass shards',
    does: 'A smith reinforces a sling with these.',
    description: 'What is left when a soul goes and the glass does not. It still holds an edge.',
  },
  keys: {
    one: 'Iron key',
    many: 'Iron keys',
    does: 'Opens one locked chest, and stays in the lock.',
    description: 'Every verger carried a ring of them. The rings are easier to find than the vergers.',
  },
  lees: {
    one: 'Lees',
    many: 'Lees',
    does: 'A smith works these into a sling that will take no more shards.',
    description: 'What settles at the bottom, when there is a bottom. It has forgotten its colour, and kept its weight.',
  },
  pitch: {
    one: 'Pitch flask',
    many: 'Pitch flasks',
    does: 'The next shot bursts where it lands.',
    description: 'Roof tar and lamp oil. It was for keeping water out.',
  },
  cure: {
    one: 'Cure-all',
    many: 'Cure-alls',
    does: 'Clears curse, and undoes hollowing.',
    description: 'Vinegar, rue and ash. It cures nothing else.',
  },
  wick: {
    one: 'Homeward wick',
    many: 'Homeward wicks',
    does: 'Leaves for the last Lantern, with your motes.',
    description: 'Cut from a lamp that was lit when you left. It knows the way back.',
  },
};
