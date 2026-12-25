// What is only had at the far end of the game: from wardens a long way down the Deepwell, or once the Vigil has turned
// (./far-gear.ts). It is not loaded until somebody may meet with it (`FAR` in src/areas). Until then there are only the ids,
// which is enough to read a save.
import type { CharmDef, InfusionDef, RiteDef, SlingDef } from '../world/types';
import { CHARMS } from './charms';
import { RITES } from './rites';
import { SLINGS } from './slings';

export const FAR_IDS = {
  slings: ['sounding-line', 'windlass'],
  rites: ['long-watch', 'shoulder', 'whole-weight'],
  charms: ['heel-of-bread', 'rope-burn', 'counted-stone', 'boiled-oil', 'ballast', 'answering-lamp', 'nine-knots', 'bottom-stone', 'door-wedge', 'twice-shy', 'primed-taper', 'passing-bell', 'blank-bead', 'counterweight'],
  infusions: ['heavy', 'bitter', 'clear', 'warm', 'slow', 'bright'],
};

/** What can be worked into a sling. Empty until it is loaded. */
export const INFUSIONS: Record<string, InfusionDef> = {};

export interface FarGear {
  slings: SlingDef[];
  rites: RiteDef[];
  charms: CharmDef[];
  infusions: InfusionDef[];
}

export function enlistGear({ slings, rites, charms, infusions }: FarGear): void {
  for (const [table, defs] of [[SLINGS, slings], [RITES, rites], [CHARMS, charms], [INFUSIONS, infusions]] as const) for (const def of defs) Object.assign(table, { [def.id]: def });
}
