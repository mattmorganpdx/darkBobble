// What each turn of the Vigil changes for good (GDD §6.4), and the one new thing it brings for sale. The numbers that rise
// every cycle are in ./tuning-world. None of this is so in the Deepwell, which goes by the player's level alone. It is loaded
// with the rest of the far end (src/areas/far.ts), and is then to be found in ./cycles.ts.
import type { CycleChange, Ware } from '../world/types';

/** The first is the second cycle's. Each stays in force in every cycle after it. */
export const CHANGES: CycleChange[] = [
  { name: 'The Roof Has Settled', does: 'Every clot has sunk a row before you come to it.', rules: { sunk: 1 } },
  { name: 'They Keep Their Counsel', does: 'No Gloam shows how long it will wait, until the turn before it acts.', rules: { hushed: true } },
  { name: 'They Heard You Coming', does: 'The first thing each Gloam does comes a turn sooner.', rules: { eager: 1 } },
  { name: 'Nobody Goes Alone', does: 'There is one more of the Gloam in every ordinary chamber.', rules: { company: 1 } },
  { name: 'They Answer to Nothing', does: 'The humour a Gloam is weak to does half as much again, and not double.', rules: { weak: 1.5 } },
  { name: 'Already Burning', does: 'Bosses begin in their second phase, with a fifth of their health gone.', rules: { roused: 0.8 } },
];
/** Said once all of them are in force. */
export const ONLY_NUMBERS = 'All of it holds, and nothing new is coming. From here only the numbers climb.';

/** Beside what a merchant always has, by `<area>/<node>`. One thing more each time the Vigil turns, and it answers what the turn has changed. */
export const LATER_WARES: Record<string, Ware[]> = {
  'chapel/poor-box': ['door-wedge', 'twice-shy', 'primed-taper', 'passing-bell', 'blank-bead', 'counterweight'].map((id, i) => ({ id, item: { kind: 'charm', id }, cycle: i + 2 })),
};

/**
 * Which clot a chamber has in the cycles after the first, where the one that came first to hand was a wall or a walk: by
 * `<area>/<node>`, how many more were dealt in each cycle, from the second to the seventh, until one was fair. With the same
 * Gloam in it a chamber may be won once in ten times or nine, by nothing but how it hangs. `pnpm balance --deals` prints this.
 */
export const FAIR_DEALS: Record<string, number[]> = {
  'chapel/almonry': [1, 0, 0, 0, 0, 0],
  'chapel/bell-rope': [0, 1, 0, 0, 1, 0],
  'chapel/chandlers-door': [3, 2, 6, 3, 7, 12],
  'chapel/choir-stair': [0, 9, 0, 0, 2, 0],
  'chapel/font': [1, 0, 5, 0, 10, 0],
  'chapel/nave': [0, 1, 0, 0, 0, 1],
  'chapel/sextons-walk': [0, 1, 1, 1, 1, 2],
  'catacombs/bearers-turning': [1, 9, 0, 2, 0, 1],
  'catacombs/coffin-hoist': [0, 0, 0, 2, 3, 0],
  'catacombs/curtained-walk': [0, 4, 6, 0, 3, 0],
  'catacombs/double-niche': [17, 14, 3, 7, 16, 5],
  'catacombs/first-shelves': [0, 0, 0, 2, 22, 2],
  'catacombs/lead-aisle': [1, 2, 1, 2, 1, 0],
  'catacombs/paupers-drawer': [0, 0, 0, 0, 0, 1],
  'catacombs/provosts-shelf': [1, 0, 1, 0, 0, 0],
  'catacombs/rendering-room': [1, 0, 2, 0, 0, 1],
  'catacombs/shelved-twice': [0, 4, 0, 0, 0, 0],
  'archive/bindery': [12, 16, 2, 0, 0, 0],
  'archive/book-lift': [0, 0, 1, 1, 4, 0],
  'archive/card-index': [19, 15, 20, 19, 4, 0],
  'archive/copy-well': [0, 1, 0, 0, 4, 1],
  'archive/locked-case': [0, 0, 1, 2, 0, 0],
  'archive/map-room': [0, 1, 0, 0, 2, 0],
  'archive/quiet-room': [0, 0, 0, 2, 0, 0],
  'archive/returns': [14, 23, 4, 21, 2, 1],
  'archive/stacks': [0, 0, 0, 2, 0, 1],
  'gardens/cold-frames': [5, 24, 11, 7, 2, 7],
  'gardens/dipping-well': [9, 2, 0, 1, 0, 0],
  'gardens/glasshouse': [3, 0, 0, 0, 0, 0],
  'gardens/hatching-shed': [0, 0, 0, 0, 0, 1],
  'gardens/hedge': [3, 0, 0, 0, 0, 0],
  'gardens/hives': [0, 0, 0, 2, 3, 0],
  'gardens/long-border': [1, 1, 0, 1, 0, 0],
  'gardens/nursery': [4, 0, 4, 0, 0, 0],
  'gardens/orchard': [0, 0, 2, 0, 0, 0],
  'foundry/bellows-loft': [0, 3, 0, 0, 0, 0],
  'foundry/cast-door': [1, 1, 0, 1, 1, 5],
  'foundry/charging-floor': [4, 11, 5, 0, 2, 0],
  'foundry/clay-room': [3, 2, 5, 2, 1, 1],
  'foundry/founders-floor': [0, 1, 1, 0, 4, 0],
  'foundry/hoist': [0, 0, 0, 0, 0, 7],
  'foundry/pattern-loft': [0, 0, 1, 1, 8, 0],
  'foundry/quench': [1, 0, 1, 0, 1, 0],
  'foundry/tongue-rack': [0, 0, 0, 1, 13, 1],
  'throne/announcements': [0, 2, 1, 0, 0, 0],
  'throne/anteroom': [1, 2, 10, 3, 24, 0],
  'throne/gallery': [0, 1, 1, 1, 5, 6],
  'throne/landing': [3, 0, 6, 2, 0, 0],
  'throne/pantry': [0, 3, 0, 0, 3, 6],
  'throne/petitions': [2, 0, 1, 0, 1, 0],
  'throne/robing': [0, 0, 0, 1, 3, 0],
  'throne/seat': [0, 0, 0, 0, 3, 0],
};
