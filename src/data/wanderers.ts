// The people met on the way down (GDD §6.5): who they are and what they say.

export interface Wanderer {
  /** What to call them in a sentence. */
  short: string;
  /** Under the name of the place, on the map. */
  seen: string;
  about: string;
  /** What is said on the first visit. */
  first: string[];
  /** Then these, in turn. */
  again: string[][];
  /** And these in turn, once the area's boss is dead. */
  after: string[][];
  /** When something is bought or mended. */
  served: string;
  /** When something is sold. */
  paid?: string;
}

/** By `who`, as the area's nodes have it. */
export const WANDERERS: Record<string, Wanderer> = {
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
};
