// Everything the Foundry of Bells says. The tone guide is in docs/AREAS.md.
import type { AreaWords } from '../../../world/types';

/** By node id. */
export const NAMES = {
  'tap-lantern': 'Lantern at the Tap-Hole',
  'charging-floor': 'The Charging Floor',
  'bellows-loft': 'The Loft That Breathes',
  'pattern-loft': 'The Loft of One Pattern',
  'slag-walk': 'The Slag Walk',
  'clay-room': 'The Moulding Room, Unbroken',
  'pit-lantern': 'Lantern Over the Casting Pit',
  'tuning-bench': "The Tuner's Bench",
  'scrap-scale': 'The Scrap Scale',
  quench: 'The Quenching Trough, Dry',
  'tongue-rack': 'The Rack of Tongues',
  'founders-floor': "The Founder's Floor",
  hoist: 'The Hoist With Nothing On It',
  'cast-door': 'The Door Cast Shut',
};

export const FOUNDRY_WORDS: AreaWords = {
  keepers: {
    'Corm at the Scale': {
      short: 'Corm',
      seen: 'Somebody is weighing the same piece of scrap.',
      about: 'Weighed the metal in and the bells out. The two never came to the same, and there is a column for that.',
      first: ['On the pan. Everything here is so much the pound.', 'We were short of tin for the last one. They told me to find the weight elsewhere, and I found it.'],
      again: [
        ['Mind the pan. It remembers what was on it.', 'So do I, but the pan is more exact.'],
        ['You weigh less than when you came down. They all do.', 'I do not charge for that.'],
        ['Forty bells went up the stair. I have the dockets.', 'Nobody up there ever wrote to say they were heard.'],
        ['I had a boy to hold the lamp. He leaned over to look at the pour.', 'It is a good even colour, the last one. Everybody said so.'],
      ],
      after: [
        ['I put it all through the book again, now that it has stopped.', 'It comes out right. I had hoped it would not.'],
        ['Scrap, then. That is a great deal of scrap.', 'I shall need a bigger pan.'],
      ],
      served: 'Corm puts a weight on the other side, and nods.',
      paid: 'Corm weighs it twice, and pays for once.',
    },
    'Hessa, Who Tunes': {
      short: 'Hessa',
      seen: 'Someone has an ear against a bell, and one hand up.',
      about: 'Took a little off the inside of each until it sang true. Has heard one note for years now, and cannot find where it comes from.',
      first: ['Hush. No, it was you. You ring a little flat.', 'Give it here. Bring glass, and I will bring it up to pitch.'],
      again: [
        ['You can always take more off. You cannot put it back.', 'I tell everyone that. It was told to me too late.'],
        ['There. Hear that? No. Nor could the last one.'],
        ['I never tuned the big one. They said it was not for hearing.', 'I put my ear to it all the same. I should not have.'],
      ],
      after: [
        ['It stopped. I keep putting my hand up for quiet, and there it is already.'],
        ['Listen to that. Nothing at all, and quite in tune.', 'Give me the sling. I want something to do.'],
      ],
      served: 'Hessa flicks it with a fingernail, and listens until it is done.',
    },
  },
  messages: [
    { id: 'stop-the-tongue', text: 'Its sides are deaf. Stop the tongue.', at: ['hoist', 'cast-door'] },
    { id: 'cold-then-hot', text: 'Cold cracks the plate. Heat softens the rest.', at: ['quench', 'clay-room', 'hoist'] },
    { id: 'the-one-that-carries', text: 'First the one that carries. The roof listens to it.', at: ['charging-floor', 'slag-walk', 'hoist'] },
    { id: 'red-seams', text: 'One red seam lights the next.' },
    { id: 'lifts-a-little', text: 'Bring down enough at once and the roof goes up.' },
    { id: 'when-it-pours', text: 'Open nothing on the turn it pours.', at: ['founders-floor'] },
    { id: 'key-with-patterns', text: 'The key to the clay is up with the patterns.', at: ['bellows-loft', 'slag-walk', 'clay-room'] },
    { id: 'far-enough', text: 'The roof has come as far as it will.', lie: true },
    { id: 'it-is-cracked', text: 'It is cracked. It cannot ring.', lie: true, at: ['hoist', 'cast-door'] },
    { id: 'let-it-eat', text: 'Let it eat. It is quieter full.', lie: true, at: ['cast-door'] },
  ],
  door: {
    sealed: 'It has no hinge and no handle. It was poured.',
    open: 'It is over. The door has parted along the seam of its mould, and there is a stair behind.',
    shut: 'It is over. The stair behind the door is full of cold bronze: the way down is not yet open.',
  },
  epitaph: {
    title: 'The metal rests',
    lines: ['What was the Bell lies on its side with its mouth to the wall. Your steps go on ringing in it after you have stopped.'],
  },
  descent: {
    down: 'There is a shaft under where it hung, as wide as its mouth. The steps around the side are older than the Foundry, and they are cold.',
    shut: 'The stair is full of cold bronze. The way down is not yet open.',
    after: 'The Foundry is still yours to walk. Rest, and its chambers fill again. The Bell will not be cast twice.',
  },
  arrival: ['The stair is warm underfoot, and warmer the further it goes.', 'Something below is being struck, slowly. You have been walking in time with it.'],
};
