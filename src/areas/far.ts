// The far end of the game, as one chunk: what each cycle changes, gear that is left by wardens deep in the Deepwell or sold
// once the Vigil has turned, and the screen for working lees into a sling. src/data/far.ts has what must always be there.
import { CHANGES, FAIR_DEALS, LATER_WARES } from '../data/cycle-changes';
import { laterChamber } from '../world/later';

export { FAR_GEAR as gear } from '../data/far-gear';
export const cycles = { changes: CHANGES, deals: FAIR_DEALS, wares: LATER_WARES, chamber: laterChamber };
export { cycleNote, turnNote } from '../ui/cycle-note';
export { things } from '../ui/far-art';
export { workLees } from '../ui/infuse';
