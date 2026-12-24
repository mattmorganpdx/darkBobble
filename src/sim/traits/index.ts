import { defOf } from '../enemies';
import type { Enemy } from '../types';
import * as registry from './registry';
import type { Trait } from './trait';

export type TraitId = keyof typeof registry;

/** Traits that only a test knows of. */
export const TRIALS: Record<string, Trait> = {};

/** Looked up when asked for, so that a trait may import `../combat`, which imports this. */
export const traitsOf = (enemy: Enemy): Trait[] => (defOf(enemy).traits ?? []).map((id) => TRIALS[id] ?? registry[id]);
export const isTrait = (id: string): boolean => id in registry;
