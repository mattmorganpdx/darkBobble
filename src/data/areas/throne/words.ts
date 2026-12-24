// Everything the Lightless Throne says. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'stair-lantern': 'Lantern at the Head of the Stair',
  cloakroom: 'The Cloakroom, Still Full',
  landing: 'The Landing Where They Waited',
  gallery: 'The Gallery of Turned Portraits',
  purse: 'The Privy Purse',
  petitions: 'The Room of Unopened Petitions',
  robing: 'The Robing Room, Laid Out',
  announcements: 'The Stair of Announcements',
  pantry: 'The Serving Passage',
  anteroom: "The Chamberlain's Anteroom",
  'last-lantern': 'Lantern Outside the Last Door',
  seat: 'The Seat at the Bottom',
};

export const THRONE_WORDS: AreaWords = {
  keepers: {
    'Wend, Who Has the Coats': {
      short: 'Wend',
      seen: 'A counter, a bell, and someone who heard you before the bell.',
      about: 'Takes a coat, gives a number, keeps the coat. Nobody has come back up with a number.',
      first: ['No coat? Then you will not be staying long.', 'These were left. I sell what was in the pockets. Never the coats.'],
      again: [
        ['Number forty is a child’s. I have moved it nearer the lamp.', 'There is no reason for that.'],
        ['You smell of the stair. They all did, the first few times.', 'Go through the pockets. I have already counted.'],
        ['I was told it would be one evening.', 'They gave me a stool. That should have warned me.'],
      ],
      after: [
        ['It is over, then. Nobody has rung for a coat.', 'I will give it until the morning.'],
        ['I tried one on, after you went down. It was heavier than it looked.', 'I have hung it up again.'],
      ],
      served: 'Wend tears a ticket in half, and gives you the wrong half.',
      paid: 'Wend finds a pocket for it.',
    },
  },
  messages: [
    { id: 'hard-on-one', text: 'On one, hit it hard. Or keep your hands still.', at: ['landing', 'gallery', 'announcements', 'anteroom'] },
    { id: 'does-as-you-do', text: 'It bows, then does as you did. Cast nothing.', at: ['robing', 'pantry'] },
    { id: 'throws-straight', text: 'Dark or not, the sling points where it points.', at: ['petitions', 'pantry'] },
    { id: 'loud-one-first', text: 'The loud one first.', at: ['announcements'] },
    { id: 'empty-its-cup', text: 'It has a cup as well. Empty it.', at: ['seat'] },
    { id: 'drinks-once', text: 'It drinks once. Hit the hand.', at: ['seat'] },
    { id: 'send-the-lift', text: 'Send down the lift. My knees are gone.', at: ['pantry'] },
    { id: 'nobody-came', text: 'I said I would wait. I have.' },
    { id: 'lamps-were-lit', text: 'All of them were lit when I came down.' },
    { id: 'asleep-standing', text: 'The one at the door sleeps standing. Go past.', lie: true, at: ['landing', 'gallery', 'anteroom'] },
    { id: 'only-the-coat', text: 'They only want your coat.', lie: true },
    { id: 'lamp-at-bottom', text: 'There is a lamp lit at the bottom.', lie: true },
    { id: 'never-throws-back', text: 'It has forgotten how to throw.', lie: true, at: ['seat'] },
  ],
  door: {
    sealed: 'No light under this one. Someone is sitting very still behind it.',
    open: 'It is over. The stair goes on down after all.',
    shut: 'It is over. The seat is empty, and there is no stair below it.',
  },
  epitaph: {
    title: 'The seat is empty',
    lines: ['The First Lampwright lit all of them, once. Then it sat down to be relieved, and nobody came.'],
  },
  descent: {
    down: 'There is a stair behind the seat. It was not there while someone sat in it.',
    shut: 'There is no stair below this one.',
    after: 'You can still walk here. Nobody will ask what you came for.',
  },
  arrival: ['The flame stands straight up. There is no draught, and no water anywhere.', 'Somebody has swept this stair. Not lately, but often.'],
  ending: {
    lines: ['You light the last one. For a while you can see them all the way up. Then the first goes out, at the top, where you began.'],
    turn: 'You keep what you are and what you carry. The Lanterns go cold, and the Gloam come back stronger.',
    again: ['It is the same door, and the same water. The wick has been trimmed by somebody.', 'It takes. You will wake here if the dark has you.'],
  },
};
