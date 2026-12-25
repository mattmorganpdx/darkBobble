import { seedFrom } from '../core/rng';
import { laterChamber } from '../data/cycles';
import type { ChamberDef } from '../sim/types';
import { generateChamber } from './chamber';
import { scaleFor } from './scale';
import type { AreaDef, AreaNode, AreaSketch, ChamberNode, Edge } from './types';

/** Whether a node has a battle in it. Lanterns and the places of people do not, and can always be walked through. */
export const hasChamber = (node: AreaNode): node is ChamberNode => 'chamber' in node;

/** Also of an area that is not loaded, as far as its sketch goes. */
export function nodeOf<Node extends AreaSketch['nodes'][number]>(area: { id: string; nodes: Node[] }, id: string): Node {
  const node = area.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`No node ${id} in ${area.id}`);
  return node;
}

/** Every edge that can be walked, given the shortcuts opened so far. */
export function openEdges(area: AreaDef, shortcuts: string[]): Edge[] {
  return [...area.edges, ...area.shortcuts.filter((s) => shortcuts.includes(s.id)).flatMap((s) => s.edges)];
}

/**
 * The chamber at a node: the same one every visit within a cycle. `remnant` is the motes in a remnant lying there, and `deal`
 * asks for another clot than its own.
 */
export function chamberFor(area: AreaDef, nodeId: string, cycle: number, options: { remnant?: number; deal?: number } = {}): ChamberDef {
  const node = nodeOf(area, nodeId);
  if (!hasChamber(node)) throw new Error(`${nodeId} is a ${node.kind}, not a chamber`);
  if (cycle > 1) return laterChamber()(area, node, cycle, options);
  const id = `${area.id}/${node.id}/${cycle}`;
  const scale = scaleFor(area, cycle);
  const { chamber } = node;
  const relics = chamber.relics.map((r) => (r.value === undefined ? r : { ...r, value: Math.round(r.value * scale.motes) }));
  return { ...generateChamber(id, node.name, { ...area.style, ...chamber, relics }, seedFrom(options.deal ? `${id}/${options.deal}` : id), options.remnant), scale };
}
