import { defOf } from '../enemies';
import type { Enemy } from '../types';
// Its names only: importing the traits themselves would put every area's in the main chunk.
import type * as registry from './registry';
import * as resident from './resident';
import type { Trait } from './trait';

export type TraitId = keyof typeof registry;

/** Traits that only a test knows of. */
export const TRIALS: Record<string, Trait> = {};
/** Traits that came with an area. */
const BROUGHT: Partial<Record<string, Trait>> = {};
const RESIDENT: Partial<Record<string, Trait>> = resident;

/** Adds the traits of an area's enemies. `src/areas` does it for each area but the Chapel. */
export const enlistTraits = (traits: Partial<Record<TraitId, Trait>>): void => void Object.assign(BROUGHT, traits);

/** Looked up when asked for, so that a trait may import `../combat`, which imports this. */
function traitOf(id: string): Trait {
  const trait = TRIALS[id] ?? BROUGHT[id] ?? RESIDENT[id];
  if (!trait) throw new Error(`No trait ${id}. If it is another area's, that area is not loaded`);
  return trait;
}
export const traitsOf = (enemy: Enemy): Trait[] => (defOf(enemy).traits ?? []).map(traitOf);
export const isTrait = (id: string): boolean => id in BROUGHT || id in RESIDENT;
