// Working lees into a sling, at a smith, once it can be reinforced no further (GDD §5.3). In the style of ./gear.
import { AREAS } from '../data/areas';
import { INFUSIONS } from '../data/far';
import { MAX_PLUS } from '../data/tuning-gear';
import { INFUSE_COST } from '../data/tuning-spoils';
import { nodeOf } from './area';
import type { GameState, Infused, OwnedSling } from './types';

/** Whether a sling can have anything worked into it. */
export const takesLees = ({ plus }: OwnedSling): boolean => plus >= MAX_PLUS;

/** Any sling owned, in hand or not. What was in it before is lost. */
export function infuse(state: GameState, id: string, infusion: string): Infused | null {
  const { character } = state;
  const { inventory } = character;
  const old = [character.sling, ...character.slings].find((s) => s.id === id);
  const isAtSmith = !state.battle && !state.well.run && nodeOf(AREAS[state.area], state.at).kind === 'smith';
  if (!isAtSmith || !old || !takesLees(old) || !Object.hasOwn(INFUSIONS, infusion) || old.infused === infusion || inventory.lees < INFUSE_COST) return null;
  const sling: OwnedSling = { ...old, infused: infusion };
  const worked = (s: OwnedSling): OwnedSling => (s === old ? sling : s);
  return {
    state: { ...state, character: { ...character, sling: worked(character.sling), slings: character.slings.map(worked), inventory: { ...inventory, lees: inventory.lees - INFUSE_COST } } },
    sling,
    cost: INFUSE_COST,
  };
}
