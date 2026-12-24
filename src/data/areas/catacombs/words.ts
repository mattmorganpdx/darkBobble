// Everything the Tallow Catacombs say. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'drip-lantern': 'Lantern Below the Drip',
  'first-shelves': 'The First Shelves',
  'shelved-twice': 'The Row Shelved Twice',
  'paupers-drawer': "The Paupers' Drawer",
  'rendering-room': 'The Rendering Room',
  ibbot: 'The One Open Place',
  'lead-aisle': 'The Lead Aisle',
  'provosts-shelf': "The Provost's Shelf",
  'larder-lantern': 'Lantern in the Cold Larder',
  'linen-hatch': 'The Linen Hatch',
  'curtained-walk': 'The Curtained Walk',
  'bearers-turning': "The Bearers' Turning",
  'coffin-hoist': 'The Coffin Hoist',
  'double-niche': 'The Double Niche',
};

export const CATACOMBS_WORDS: AreaWords = {
  keepers: {
    'Pell, Who Folds': {
      short: 'Pell',
      seen: 'A hatch, a lamp, and somebody folding.',
      about: 'Kept the winding sheets, and gave out one to each. Nobody has come for one in some time. They are all very well folded.',
      first: ['One each. No, you are standing. You will not want one yet.', 'There are other things on the shelf. People leave them. They never ask for them back.'],
      again: [
        ['I had a sheet put by in your size. I have put it back.', 'Mind the fold.'],
        ['They come up a hand short, all of them. I measured the sheets. It is not the sheets.', 'People are longer, after.'],
        ['The tallow never comes out. You can boil it. It only moves about.', 'Was there something?'],
        ['There was a bearer who came for a sheet, and went back for the other end.', 'That was the last I heard the hoist.'],
      ],
      after: [
        ['Two went by on the hoist, in the one sheet. I did not charge for the second.', 'It was a good fold.'],
        ['It is easier to hear the drip, now. I count by it.', 'You have paid. I am only talking.'],
      ],
      served: 'Pell folds it into a square, and then gives it to you.',
      paid: 'Pell finds it a place on the shelf, and pays.',
    },
  },
  messages: [
    { id: 'let-it-look', text: 'Let it look out first. Then throw.', at: ['first-shelves', 'shelved-twice', 'paupers-drawer', 'curtained-walk'] },
    { id: 'chains-twice', text: 'Twice, for the chained ones. Count.' },
    { id: 'cut-the-shelf', text: 'Do not knock. Bring down the shelf.' },
    { id: 'lead-runs', text: 'Lead runs, beside Ember.', at: ['rendering-room', 'lead-aisle', 'curtained-walk'] },
    { id: 'key-in-the-fat', text: 'The key went in the fat. I heard it go.', at: ['shelved-twice', 'lead-aisle'] },
    { id: 'the-one-with-thread', text: 'The one with the thread. That one first.', at: ['curtained-walk', 'coffin-hoist'] },
    { id: 'both-or-neither', text: 'Hurt both in one throw, or one sews up the other.', at: ['double-niche'] },
    { id: 'jars-crack', text: 'Crack the jar while they crowd round it.', at: ['rendering-room', 'coffin-hoist'] },
    { id: 'stone-wears', text: 'Leave the stone. It wears away by itself.', lie: true },
    { id: 'row-is-empty', text: 'This row is empty. I looked in every one.', lie: true, at: ['first-shelves', 'shelved-twice', 'curtained-walk'] },
    { id: 'it-puts-it-down', text: 'It tires, and puts the block down.', lie: true, at: ['bearers-turning'] },
  ],
  door: {
    sealed: 'Two names on the lintel, and one date.',
    open: 'It is over. The back of the niche has given way, on to a stair with water at the foot of it.',
    shut: 'It is over. There is water behind the niche, and no way down through it yet.',
  },
  epitaph: {
    title: 'The niche is shared',
    lines: ['They went the last yard by themselves. The tallow has closed over both, and you cannot tell now whose hand is whose.'],
  },
  descent: {
    down: 'Where the niche was there is a stair. It is dry for eleven steps. After that there is paper, floating.',
    shut: 'There is water behind the niche. The way down is not yet open.',
    after: 'The Catacombs are still yours to walk. Rest, and the shelves fill again. The Twins will not come back.',
  },
  arrival: ['The tallow ran this far, and stopped at the lowest shelf.', 'Somebody has swept.'],
};
