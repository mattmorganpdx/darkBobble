// Every area for the tests to go through: the registered ones, and the proving ground, which has all that they do not yet.
import { areaOf, areasInOrder, AREAS, enlist } from '../data/areas';
import { hasChamber } from '../world/area';
import type { AreaDef } from '../world/types';
import { proving } from './proving';

export const REGISTERED = areasInOrder().map(({ id }) => areaOf(id));
enlist(proving());
export const PROVING = AREAS.proving;
export const EVERY_AREA = [...REGISTERED, PROVING];

/** For tests that would be other tests with more areas in the world: leaves the Chapel, and the proving ground right under it. */
export function onlyTheChapelAndProving(): void {
  for (const { id } of REGISTERED) if (id !== 'chapel') delete AREAS[id];
}

/** `[<area id>/<node id>, area, node id]` for each chamber of these. */
export const chambersOf = (areas: AreaDef[]): Array<[name: string, area: AreaDef, node: string]> => areas.flatMap((area) => area.nodes.filter(hasChamber).map((n): [string, AreaDef, string] => [`${area.id}/${n.id}`, area, n.id]));
