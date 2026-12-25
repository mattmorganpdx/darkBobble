// What is in the Deepwell that is nowhere else: its turns, what it gives up, and what it says. Its numbers are in ./tuning-deepwell.
import type { AreaLoot, Message, WellTurn } from '../world/types';

/** In no order: a well goes through all of them before one comes round again. Ids are only used to tell them apart. */
export const TURNS: WellTurn[] = [
  { id: 'short-breath', name: 'The Short Breath', does: 'The Press comes a turn sooner.', rules: { misses: -1 } },
  { id: 'blind-stretch', name: 'The Blind Stretch', does: 'The guide goes no further than your hand.', rules: { loadout: [{ stat: 'guideLength', times: 0, add: 2 }] } },
  { id: 'all-at-once', name: 'All Talking at Once', does: 'Two humours more in the glass, or as many as there are.', rules: { humours: 2 } },
  { id: 'thin-oil', name: 'Thin Oil', does: 'Phials mend half.', rules: { loadout: [{ stat: 'phialHeal', times: 0.5 }] } },
  { id: 'low-roof', name: 'The Low Roof', does: 'Every clot has already sunk two rows.', rules: { sunk: 2 } },
  { id: 'standing-fog', name: 'Standing Fog', does: 'A third of the glass is fogged.', rules: { features: [{ kind: 'fog', share: 0.33 }] } },
  { id: 'bad-water', name: 'Bad Water', does: 'A fifth of the glass is cursed.', rules: { features: [{ kind: 'curse', share: 0.2 }] } },
  { id: 'held-fast', name: 'Held Fast', does: 'A quarter of the glass is chained.', rules: { features: [{ kind: 'chains', share: 0.25 }] } },
  { id: 'rubble', name: 'Rubble', does: 'Veins of stone. The Gloam are a tenth weaker for it.', rules: { features: [{ kind: 'veins', share: 0.08 }], scale: { health: 0.9 } } },
  { id: 'company', name: 'Company', does: 'More of the Gloam on every floor, and a quarter more motes.', rules: { gloam: 1, scale: { motes: 1.25 } } },
  { id: 'heavy-hands', name: 'Heavy Hands', does: 'They strike a third harder. Half as many motes again.', rules: { scale: { harm: 1.33, motes: 1.5 } } },
  { id: 'thick-skins', name: 'Thick Skins', does: 'They bear a third more. Half as many motes again.', rules: { scale: { health: 1.33, motes: 1.5 } } },
  { id: 'dry-tinder', name: 'Dry Tinder', does: 'Ember runs all through the glass. They strike a quarter harder.', rules: { features: [{ kind: 'embers', share: 0.25 }], scale: { harm: 1.25 } } },
  { id: 'old-glass', name: 'Old Glass', does: 'One orb in eight comes up wild. The Gloam are harder to stagger.', rules: { loadout: [{ stat: 'wildChance', add: 0.125 }], scale: { guard: 1.5 } } },
];

/** Goods only. The slings, rites and charms of the areas are found there, and the well's own are left by its wardens (./tuning-spoils). */
export const WELL_LOOT: AreaLoot = {
  chest: [
    { weight: 5, item: { kind: 'shards', count: 2 } },
    { weight: 2, item: { kind: 'pitch', count: 2 } },
    { weight: 2, item: { kind: 'cure', count: 2 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  slain: [
    { weight: 84, item: null },
    { weight: 9, item: { kind: 'shards', count: 1 } },
    { weight: 4, item: { kind: 'pitch', count: 1 } },
    { weight: 2, item: { kind: 'cure', count: 1 } },
    { weight: 1, item: { kind: 'wick', count: 1 } },
  ],
  named: {
    // They are called up without end.
    spill: [{ weight: 1, item: null }],
    miller: [{ weight: 1, item: null }],
  },
};
/** From whoever keeps the last floor before a Lantern. */
export const WARDEN_LOOT: AreaLoot['slain'] = [{ weight: 1, item: { kind: 'shards', count: 1 } }];

/** Of the walls, by the area a floor draws most from. One it does not know is `other`. */
export const WALLS: Record<string, string[]> = {
  chapel: ['Pews, one under another, going down.', 'A nave stood on its end.', 'Wax has run this far, and further.'],
  catacombs: ['Shelves all the way round. Most are taken.', 'Somebody has folded a sheet over the rail.', 'The tallow is cold here, and does not drip.'],
  archive: ['Books have been used for bricks.', 'The water stands in the walls, and stays there.', 'A page goes by on its way down.'],
  gardens: ['Roots have come through, looking for the lamp.', 'Something was trained up this wall, and let go.', 'It smells of turned earth.'],
  foundry: ['The stones are warm. The rope is not.', 'Bronze has been poured between the courses.', 'Something is struck, far down. You count nine.'],
  throne: ['Somebody has papered the shaft.', 'There are hooks here, for coats.', 'The dust has been swept into the corners. It is a round room.'],
  other: ['Nobody has got as far as naming this.'],
};

/** Said on first reaching a Lantern, and on coming to one again. */
export const WELL_LANTERN = {
  kindled: ['It takes. The rope will stop here for you from now on.', 'You sit until your hands are steady.'],
  again: ['Still lit. You sit until your hands are steady.'],
  begun: ['The rope stops where you left it.'],
  wick: ['The wick burns down, and you are at the last light you passed.'],
};

/** Scratched on its walls. In the save as `deepwell/<id>`, so ids must not change. */
export const WELL_MESSAGES: Message[] = [
  { id: 'tally', text: 'I kept a tally on this wall. I have run out of wall.' },
  { id: 'fifth', text: 'Every fifth floor has a light, and somebody who minds it.' },
  { id: 'rope-is-long', text: 'The rope is longer than the well. I measured both.' },
  { id: 'same-well', text: 'Leave something here, and it is the same well next time.' },
  { id: 'climb-out', text: 'You can only go up from a light.' },
  { id: 'dropped-a-stone', text: 'Dropped a stone at the top. Passed it here.' },
  { id: 'spend-it', text: 'Spend it at the light. It is only heavy, further down.' },
  { id: 'nine-wheels', text: 'Nine wheels on the counter. Somebody thought that enough.' },
  { id: 'who-dug', text: 'Nobody dug this. I asked.' },
  { id: 'bottom', text: 'Nearly at the bottom.', lie: true },
  { id: 'last-warden', text: 'That was the last of the wardens.', lie: true },
  { id: 'rope-holds', text: 'Let go. It is not far.', lie: true },
  { id: 'gets-easier', text: 'It gets easier after this one.', lie: true },
];
