// Everything the Moth Gardens say. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'stile-lantern': 'Lantern at the Stile',
  'cold-frames': 'The Cold Frames',
  'long-border': 'The Border Nobody Weeds',
  orchard: 'The Nailed Orchard',
  'bulb-store': 'The Bulb Store',
  glasshouse: 'The Glasshouse, No Sun',
  'dipping-well': 'The Dipping Well',
  'sundial-lantern': 'Lantern on the Sundial',
  'potting-bench': 'The Potting Bench',
  'hatching-shed': 'The Hatching Shed',
  hedge: 'The Hedge, Half Cut',
  hives: 'The Hives, Let to Moths',
  nursery: 'The Nursery',
};

export const GARDENS_WORDS: AreaWords = {
  keepers: {
    'Fenner, Who Labels': {
      short: 'Fenner',
      seen: 'Somebody is writing very small, on a stick.',
      about: 'Writes the names of what was planted, and sets them where it was. Sells what was in the pockets of the last few gardeners.',
      first: ['Mind the row. There is nothing in it, but it is labelled.', 'You may have anything on the bench. The pencil is mine.'],
      again: [
        ['I had a sweet pea here. I have the stick for it still.', 'It says sweet pea.'],
        ['They eat wool first, and then the hymn books. Then they look at you.', 'I wear canvas.'],
        ['You came in with a light. They will have told each other.', 'Buy a cure. You will want it by the well.'],
        ['The hedge was straight on one side when I came. It has stayed straight on one side.'],
      ],
      after: [
        ['It is quiet over the wall. I had thought that was the wind.', 'I have written her a stick. I do not know what to put.'],
        ['Something came up in the third row. I have not looked it up yet.', 'I am enjoying not knowing.'],
      ],
      served: 'Fenner ties a label to it, out of habit.',
      paid: 'Fenner writes down what it was, and pays.',
    },
  },
  messages: [
    { id: 'three-and-she', text: 'Three of hers, and nothing touches her.', at: ['nursery'] },
    { id: 'moths-and-flame', text: 'Moths and Ember. You know how that goes.' },
    { id: 'do-not-pick', text: 'Do not pick the violet ones. Shake the branch.' },
    { id: 'who-is-calling', text: 'Never mind the moths. Who is calling them?', at: ['long-border', 'dipping-well', 'hatching-shed', 'hives'] },
    { id: 'root-first', text: 'The root first, or you will do it all twice.', at: ['glasshouse', 'hives'] },
    { id: 'one-thread', text: 'Every bed hangs by one thread. Find it.', at: ['long-border', 'glasshouse', 'hatching-shed'] },
    { id: 'shoot-by-eye', text: 'It cuts the line you aim by. Aim anyway.', at: ['hedge'] },
    { id: 'spare-windfalls', text: 'Motes do not turn the glass around them.', at: ['orchard', 'bulb-store', 'hives'] },
    { id: 'only-moths', text: 'They are only moths.', lie: true },
    { id: 'help-yourself', text: 'Ripe. Help yourself. One good knock.', lie: true, at: ['orchard', 'bulb-store', 'hives'] },
    { id: 'she-stays-up', text: 'She never comes down.', lie: true, at: ['nursery'] },
  ],
  door: {
    sealed: 'Something has spun the door shut. It gives a little, and goes back.',
    open: 'It is over. The spinning hangs down the stair below, and will take your weight.',
    shut: 'It is over. The stair below is spun shut, wall to wall: the way down is not yet open.',
  },
  epitaph: {
    title: 'The wings settle',
    lines: ['What was the Mother of Moths lies open on the floor, all its colours up. By morning it is dust, and brown.'],
  },
  descent: {
    down: 'She had spun the stair shut from below. It has come away in one long rope, and somebody has already tied it off.',
    shut: 'The stair below is spun shut, wall to wall. The way down is not yet open.',
    after: 'The Gardens are still yours to walk. Rest, and the beds fill again. She will not come back.',
  },
  arrival: ['It is warmer. Something is growing, a long way from any sun.', 'It all leans one way, toward where the lanterns were.'],
};
