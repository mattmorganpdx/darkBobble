import { seedFrom } from '../core/rng';
import type { ChamberDef } from '../sim/types';
import { generateChamber } from './chamber';
import type { AreaDef, AreaNode, ChamberNode, Edge } from './types';

/** Whether a node has a battle in it. Lanterns, merchants and smiths do not, and can always be walked through. */
export const hasChamber = (node: AreaNode): node is ChamberNode => 'chamber' in node;

export function nodeOf(area: AreaDef, id: string): AreaNode {
  const node = area.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`No node ${id} in ${area.id}`);
  return node;
}

/** Every edge that can be walked, given the shortcuts opened so far. */
export function openEdges(area: AreaDef, shortcuts: string[]): Edge[] {
  return [...area.edges, ...area.shortcuts.filter((s) => shortcuts.includes(s.id)).flatMap((s) => s.edges)];
}

/** The chamber at a node: the same one every visit within a cycle. `remnant` is the motes in a remnant lying there. */
export function chamberFor(area: AreaDef, nodeId: string, cycle: number, options: { remnant?: number } = {}): ChamberDef {
  const node = nodeOf(area, nodeId);
  if (!hasChamber(node)) throw new Error(`${nodeId} is a ${node.kind}, not a chamber`);
  const id = `${area.id}/${node.id}/${cycle}`;
  return generateChamber(id, node.name, node.chamber, seedFrom(id), options.remnant);
}
