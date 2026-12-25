// The chambers of the cycles after the first, with all that has been changed by then in force. Loaded with the rest of the far
// end; `chamberFor` in ./area.ts is what to ask.
import { rngOf, seedFrom } from '../core/rng';
import { CYCLES, DEALS, type LaterChamber } from '../data/cycles';
import { ENEMIES } from '../data/enemies';
import { MOST_SUNK } from '../data/tuning-world';
import type { ChamberDef, FightRules } from '../sim/types';
import { hasChamber } from './area';
import { chamberProblems, generateChamber } from './chamber';
import { scaleFor } from './scale';
import type { AreaDef, AreaNode, ChamberParams, CycleRules } from './types';

/** All that is in force in a cycle. */
export function rulesIn(cycle: number): CycleRules {
  return Object.assign({}, ...CYCLES.slice(0, Math.max(0, cycle - 1)).map(({ rules }) => rules));
}

/**
 * Somebody else from the area's ordinary chambers, one cell and alone, who could be hurt as they should be with the humours
 * there are. One that passes for a relic stays where it was put.
 */
function strayFor({ nodes }: AreaDef, { humours }: ChamberParams, seed: number): ChamberParams['enemies'] {
  const suits = (def: string): boolean => {
    const { shape, rooted, poses, weakness, shield } = ENEMIES[def];
    return shape.length === 0 && !rooted && !poses && [weakness, shield].every((h) => !h || humours.includes(h));
  };
  const all = nodes.filter(hasChamber).filter(isOrdinary).flatMap((n) => n.chamber.enemies.map((e) => e.def)).filter(suits);
  const rng = rngOf({ rng: seed ^ 0x57a1 });
  return all.length > 0 ? [{ def: rng.pick(all), depth: 0.2 + 0.5 * rng.float(), place: 'centre' }] : [];
}
const isOrdinary = ({ kind }: AreaNode): boolean => kind === 'chamber' || kind === 'treasure';

/** `deal` asks for another clot than the one the cycle has (`DEALS`). */
export const laterChamber: LaterChamber = (area, node, cycle, options) => {
  const id = `${area.id}/${node.id}/${cycle}`;
  // The last cycle to change anything is the last with clots of its own. What comes after has the same, since those have been looked at.
  const from = Math.min(cycle, CYCLES.length + 1);
  const dealt = `${area.id}/${node.id}/${from}`;
  const { deal = DEALS[`${area.id}/${node.id}`]?.[from - 2] ?? 0 } = options;
  const seed = seedFrom(deal > 0 ? `${dealt}/${deal}` : dealt);
  const scale = scaleFor(area, cycle);
  const { sunk = 0, company = 0, weak, eager, roused, hushed } = rulesIn(cycle);
  const rules: FightRules = { ...(weak && { weak }), ...(eager && { eager }), ...(roused && { roused }), ...(hushed && { hushed }) };
  const { chamber } = node;
  const relics = chamber.relics.map((r) => (r.value === undefined ? r : { ...r, value: Math.round(r.value * scale.motes) }));
  const params: ChamberParams = { ...area.style, ...chamber, relics, ...(sunk > 0 && { sunk: Math.min(MOST_SUNK, (chamber.sunk ?? 0) + sunk) }) };
  const make = (strays: ChamberParams['enemies']): ChamberDef => generateChamber(id, node.name, { ...params, enemies: [...chamber.enemies, ...strays] }, seed, options.remnant);
  let made = company > 0 && isOrdinary(node) ? make(strayFor(area, params, seed)) : null;
  // Where one more would leave something that cannot be won, there is not one more.
  if (!made || chamberProblems(made).length > 0) made = make([]);
  return { ...made, scale, ...(Object.keys(rules).length > 0 && { rules }) };
};
