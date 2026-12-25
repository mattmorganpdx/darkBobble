// Everything the Sunken Chapel says. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'door-lantern': 'Lantern at the Drowned Door',
  narthex: 'The Narthex',
  nave: 'The Listing Nave',
  almonry: "The Almoner's Cupboard",
  'last-pew': 'The Last Pew',
  'choir-stair': 'The Choir Stair',
  'choir-lantern': 'Lantern Under the Choir',
  'poor-box': 'The Poor-Box',
  'cold-forge': 'The Cold Forge',
  'unclaimed-stalls': 'The Unclaimed Stalls',
  font: 'The Font Without a Floor',
  'sextons-walk': "The Sexton's Walk",
  'bell-rope': 'The Bell-Rope Room',
  'well-head': 'The Well Under the Vestry',
  'chandlers-door': "The Chandler's Door",
};

export const CHAPEL_WORDS: AreaWords = {
  keepers: {
    'Osk the Pew-Opener': {
      short: 'Osk',
      seen: 'Somebody sits behind it, with the lid up.',
      about: 'Once showed the living to their seats. Now keeps the box, and what the drowned had on them.',
      first: ['Sit anywhere. Nobody else is coming.', 'The box is open, if you have motes. It was always for the poor, and look at us.'],
      again: [
        ['Back, then. Most only find the way down.', 'I counted the wares while you were gone. Then I counted them again.'],
        ['You have wax on your sleeve. That will be the Chandler.', 'Buy something. It makes the evening shorter.'],
        ['I kept your place. Third pew, under the water.', 'They sing better since they drowned. Slower.'],
        ['You again. The lamp before you came twice.', 'I have the oil out of it, if you want a flask.'],
      ],
      after: [
        ['It has gone quiet below. I had grown used to the dripping.', 'I should lower my prices. I will not.'],
        ['No more wax under the door. You did that.', 'I opened a pew this morning, out of habit. Somebody had been sitting there.'],
      ],
      served: 'Osk wraps it in a page of the hymnal.',
      paid: 'Osk holds it to the light, and pays.',
    },
    'Marl, Who Mends': {
      short: 'Marl',
      seen: 'Hammering, and no fire to go with it.',
      about: 'Works with the forge out. Glass, says Marl, remembers heat, and does not forgive it.',
      first: ['Put it on the anvil. No, the other way up.', 'Bring me shards and I will set them where the brass has worn thin.'],
      again: [
        ['It came back. So did you. Both in one piece, near enough.', 'Cold work holds longer. Ask anyone who burned.'],
        ['I can hear every blow in it, if I hold it close.', 'Some of them were not yours.'],
        ['Do not thank me. I mended the last one too.', 'It hung well. It was the hand that went.'],
      ],
      after: [
        ['You put the candle out. Good. It was bad light to work by.', 'There is worse below, and it is not made of wax.'],
        ['The iron rings truer since the Chandler went.', 'Or I am going deaf. Give it here.'],
      ],
      served: 'Marl turns it over once, and hands it back.',
    },
    'Averil, Who Witnesses': {
      short: 'Averil',
      seen: 'Six carved seats, and somebody dusting.',
      about: 'The trades swore their new hands in here. Averil held the book, and still does.',
      first: ['Six trades. They had a stall each, and none of them would share a cushion.', 'You may sit in one, if you will do as they did. I only write down who.'],
      again: [
        ['Still warm, that one. No. It is only where I was sitting.', 'Read what they ask before you say yes. Hardly anybody did.'],
        ['I trim the pen every morning. It is down to about an inch.', 'It will see you out. I did not mean that how it sounded.'],
        ['There was a seventh trade. They made the stalls.', 'Nobody thought to carve them one.'],
      ],
      after: [
        ['The Chandler was sworn in here. I looked. It is quite a nice hand.', 'It says nothing about candles.'],
        ['I put a line through the Chandler this morning, and then I went over it, to be sure.', 'Sit where you like. There is less of a draught.'],
      ],
      served: 'Averil writes your name down, and blows on the ink.',
    },
  },
  messages: [
    { id: 'walls-forgive', text: 'The walls forgive a poor aim.' },
    { id: 'neck-first', text: 'The neck first. Then stand back.' },
    { id: 'count-its-turns', text: 'It counts aloud. Strike on one.' },
    { id: 'tide-for-wax', text: 'Tide puts out candles.', at: ['nave', 'choir-stair', 'font', 'chandlers-door'] },
    { id: 'something-above', text: 'Something above. Worth the climb.', at: ['narthex', 'almonry', 'choir-stair', 'bell-rope'] },
    { id: 'do-not-hurry', text: 'Do not hurry. It does not.' },
    { id: 'phial-late', text: 'I drank too late.', at: ['font', 'sextons-walk', 'chandlers-door'] },
    { id: 'moss-for-spade', text: 'Moss grows over the spade.', at: ['sextons-walk'] },
    { id: 'pull-the-rope', text: 'Bring down the lever, and never walk this again.', at: ['bell-rope'] },
    { id: 'friend-above', text: 'A friend above. Be gentle.', lie: true, at: ['nave', 'choir-stair', 'font'] },
    { id: 'no-more-below', text: 'Nothing below this room. Go home.', lie: true },
    { id: 'line-is-kind', text: 'The line is only paint.', lie: true },
    { id: 'it-sleeps', text: 'It sleeps. Take your time.', lie: true, at: ['sextons-walk', 'chandlers-door'] },
  ],
  door: {
    sealed: 'Wax has run under the door.',
    open: 'It is over. The tallow has set on the stair below, and will bear you.',
    shut: 'It is over. The stair below is choked with tallow: the way down is not yet open.',
  },
  epitaph: {
    title: 'The wax cools',
    lines: ['What was the Chandler sets where it fell, and takes the marks of your boots.'],
  },
  descent: {
    down: 'It has run down the stair behind the door and hardened there, step over step. It is still warm. It will bear you.',
    shut: 'The stair below is choked with tallow. The way down is not yet open.',
    after: 'The Chapel is still yours to walk. Rest, and its chambers fill again. The Chandler will not come back.',
  },
};
