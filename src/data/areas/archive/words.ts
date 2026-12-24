// Everything the Drowned Archive says. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'stair-lantern': 'Lantern on the Last Dry Stair',
  returns: 'The Returns Slot',
  stacks: 'The Wading Stacks',
  bindery: 'The Bindery, Unstitched',
  'map-room': 'The Map Room, Since Moved',
  'locked-case': 'The Restricted Case',
  ibbot: 'The Open Register',
  'reading-lantern': 'Lantern in the Reading Room',
  loans: 'The Loans Desk',
  'copy-well': "The Copyists' Well",
  'card-index': 'The Card Index',
  'quiet-room': 'The Quiet Room, Talking',
  'book-lift': 'The Book-Lift Shaft',
  'readers-door': 'The Floor That Looks Up',
};

export const ARCHIVE_WORDS: AreaWords = {
  keepers: {
    'Wenna, Under-Librarian': {
      short: 'Wenna',
      seen: 'A lamp under a green shade, and somebody stamping dates.',
      about: 'Kept the desk when there were borrowers. Still will not say that anything is sold.',
      first: ['Everything here is on loan. You leave motes against it, and nobody ever comes back for the motes.', 'Mind the ledger. It is the only dry thing I have.'],
      again: [
        ['You are dripping. Everyone does. I only mention it.', 'The date on that one is a Tuesday. I have run out of the others.'],
        ['They still read, you know. You can hear it if you hold your breath.', 'I never got past the first volume myself.'],
        ['There was a fine for talking. I kept it in a jar.', 'Then it was very quiet, and I spent the jar.'],
        ['The clerks will not know you unless you have it in writing.', 'Do not take it to heart. They no longer know me.'],
      ],
      after: [
        ['It has stopped turning pages down there. I lost my place too.', 'I have marked it for you as returned.'],
        ['The water is only water today.', 'I put a book out to dry. I do not know why I did that.'],
      ],
      served: 'Wenna stamps the date on it, and then on the desk.',
      paid: 'Wenna writes it down as found, and pays.',
    },
  },
  messages: [
    { id: 'cut-the-waist', text: 'Cut it at the waist. The rest is only weight.', at: ['returns', 'stacks', 'copy-well', 'book-lift'] },
    { id: 'break-beside-fog', text: 'Break one beside it, and the page clears.' },
    { id: 'leech-spoils', text: 'Do not save a good line near a leech.', at: ['stacks', 'copy-well', 'quiet-room'] },
    { id: 'bone-for-clerks', text: 'The clerks answer to Bone, and to nothing else.', at: ['map-room', 'quiet-room', 'book-lift'] },
    { id: 'shut-feels-nothing', text: 'Shut, it feels nothing. Wait for it.', at: ['bindery', 'locked-case', 'book-lift', 'readers-door'] },
    { id: 'filed-by-humour', text: 'It files by humour. Bone goes last, and is kept.', at: ['card-index'] },
    { id: 'lowest-line', text: 'It reads the lowest line. Do not leave your best there.', at: ['readers-door'] },
    { id: 'water-going-down', text: 'The water is going down. Another day will do it.', lie: true },
    { id: 'will-not-look-up', text: 'It is near the end of the book. It will not look up.', lie: true, at: ['card-index', 'book-lift', 'readers-door'] },
  ],
  door: {
    sealed: 'Under the boards, a page is turned.',
    open: 'It is over. The boards have sunk, and there is a stair beneath them with roots in it.',
    shut: 'It is over. The stair beneath the boards is full of silt: the way down is not yet open.',
  },
  epitaph: {
    title: 'The place is lost',
    lines: ['The lid has come down on the last line. The page is still wet, and nobody will say how it ended.'],
  },
  descent: {
    down: 'Where it lay there is a stair, and the water goes down it ahead of you without a sound. There are roots between the steps.',
    shut: 'Where it lay there is a stair, and it is full of silt. The way down is not yet open.',
    after: 'The Archive is still yours to walk. Rest, and its chambers fill again. The Reader will not come back.',
  },
  arrival: ['The stair goes on under the water. After a while, so do you.', 'It is not cold. Somewhere below, a page is turned.'],
};
