// How long things take to be shown. On its own, because the sound is timed by it too, and is there before the renderer.
/** Playback timing. Seconds, and orb diameters per second. */
export const PACE = {
  shotSpeed: 27,
  land: 0.07,
  popStep: 0.038,
  popMost: 0.42,
  afterPop: 0.07,
  fall: 0.26,
  miss: 0.05,
  press: 0.3,
  settle: 0.14,
  settlePerRow: 0.055,
  settleMost: 0.42,
  reload: 0.14,
  reveal: 0.05,
  hurt: 0.1,
  stagger: 0.34,
  /** The clock stops for this long as an enemy staggers. */
  freeze: 0.08,
  phase: 0.95,
  slain: 0.26,
  collect: 0.12,
  wound: 0.2,
  curse: 0.16,
  heal: 0.1,
  /** From an item being used to what it does. */
  item: 0.3,
  /** A shield goes up or breaks, a blow comes to nothing, one of the Gloam changes places, goes off, or uses a trait of its own. */
  shield: 0.26,
  blocked: 0.12,
  move: 0.2,
  blast: 0.14,
  trait: 0.3,
  /** A shatter breaks its orb, and the clock stops as it does. */
  crush: 0.05,
  crushFreeze: 0.07,
  /** The line of an unbinding, and the light of a lamplight, from one end of the field to the other. */
  sweep: 0.7,
  wash: 0.6,
  beforeEnd: 0.25,
  /** From the banner appearing to a tap being taken. */
  end: 0.9,
  intro: 0.85,
  title: 2.6,
};
