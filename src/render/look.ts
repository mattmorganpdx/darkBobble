// What the player has chosen about how the field is shown. `src/ui/apply.ts` sets it from the options, and the renderer
// reads it. `calm` and `haptics` tell at once; the rest wants a `resize()`, for sprites are drawn and places worked out there.
export interface Look {
  /** No shake, shorter flashes, nothing that moves only for show. */
  calm: boolean;
  haptics: boolean;
  /** How many times faster than usual events are played back. */
  pace: number;
  /** Orbs in flat patterned glass with a thick rim. */
  bold: boolean;
  bigSigils: boolean;
  /** Rites to the left of the sling, and the orbs that wait to the right. */
  mirrored: boolean;
}

export const look: Look = { calm: false, haptics: true, pace: 1, bold: false, bigSigils: false, mirrored: false };
