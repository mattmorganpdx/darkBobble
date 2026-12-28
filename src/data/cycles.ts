// What is different in the cycles after the first. All of it is empty until the far end is loaded (`FAR` in src/areas), as it
// must be before anybody is in a second cycle: ./cycle-changes.ts has what goes in it.
import type { ChamberDef } from '../sim/types';
import type { Hung } from '../world/chamber';
import type { AreaDef, ChamberNode, CycleChange, Ware } from '../world/types';

/** What each turn of the Vigil changes for good. The first is the second cycle's. */
export const CYCLES: CycleChange[] = [];
/** Which clot a chamber has in each cycle from the second, by `<area>/<node>`. The first to hand, if it is not here. */
export const DEALS: Record<string, number[]> = {};
/** What merchants have besides, by `<area>/<node>`. */
export const LATER: Record<string, Ware[]> = {};

export interface LaterCycles {
  changes: CycleChange[];
  deals: Record<string, number[]>;
  wares: Record<string, Ware[]>;
  chamber: LaterChamber;
}
export type LaterChamber = (area: AreaDef, node: ChamberNode, cycle: number, options: Hung & { deal?: number }) => ChamberDef;

let made: LaterChamber | null = null;
/** How a chamber is made after the first cycle. */
export function laterChamber(): LaterChamber {
  if (!made) throw new Error('The later cycles are not loaded. Whoever goes there awaits loadAreas first (src/areas)');
  return made;
}

export function enlistCycles({ changes, deals, wares, chamber }: LaterCycles): void {
  made = chamber;
  CYCLES.splice(0, CYCLES.length, ...changes);
  Object.assign(DEALS, deals);
  Object.assign(LATER, wares);
}
