// Reading the perks that only change a number. The ones that go off are in ./perks.
import type { BattleState, Humour, Perk } from './types';

type OfKind<K extends Perk['kind']> = Extract<Perk, { kind: K }>;
/** Kinds that are a factor and nothing else. */
type Plain = 'bankStrike' | 'dropMotes' | 'curseResist' | 'easyParry' | 'riposte';

export const perksOf = <K extends Perk['kind']>({ loadout }: BattleState, kind: K): Array<OfKind<K>> =>
  loadout.perks.filter((p): p is typeof p & OfKind<K> => p.kind === kind);

const product = (perks: Array<{ factor: number }>): number => perks.reduce((all, { factor }) => all * factor, 1);

export const modified = (state: BattleState, kind: Plain): number => product(perksOf(state, kind));

/** On freeing harm from an orb of this humour. */
export const humourFactor = (state: BattleState, humour: Humour | null): number => product(perksOf(state, 'humourPower').filter((p) => p.humour === humour));

/** On all harm the player does. */
export function harmFactor(state: BattleState): number {
  const { health, maxHealth, hollowed } = state.player;
  return product([...perksOf(state, 'desperate').filter((p) => health <= p.below * maxHealth), ...(hollowed ? perksOf(state, 'hollowPower') : [])]);
}

/** On motes from orbs and the slain. Motes that were lying in the clot are what they are. */
export function moteFactor(state: BattleState): number {
  const { health, maxHealth } = state.player;
  return state.loadout.moteGain * (health >= maxHealth ? product(perksOf(state, 'wholeMotes')) : 1);
}
