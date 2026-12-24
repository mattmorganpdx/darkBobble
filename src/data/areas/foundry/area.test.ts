// What the Foundry asks of the sim that no other area does.
import { expect, it } from 'vitest';
import { battle } from '../../../sim/battle';
import { lowestRow, shapeCells } from '../../../sim/grid';
import { DEFAULT_LOADOUT } from '../../../sim/tuning';
import { REST_ROW, VIGIL_ROW } from '../../../sim/types';
import { chamberFor, hasChamber } from '../../../world/area';
import { FOUNDRY } from './area';
import { FOUNDRY_ENEMIES } from './enemies';

const begun = (id: string) => battle.start(chamberFor(FOUNDRY, id, 1), DEFAULT_LOADOUT, { health: 100, phials: 0, curse: 0 }, 1);

it('begins its sunk chambers that much nearer the vigil line, and clear of it', () => {
  const sunk = FOUNDRY.nodes.filter(hasChamber).filter((n) => n.chamber.sunk);
  expect(sunk.length).toBeGreaterThan(0);
  for (const { id, chamber } of sunk) {
    const state = begun(id);
    expect(state.pressed, id).toBe(chamber.sunk);
    expect(lowestRow(state.rows) - state.scroll, id).toBe(REST_ROW + chamber.sunk!);
    expect(VIGIL_ROW - (lowestRow(state.rows) - state.scroll), id).toBeGreaterThan(2);
  }
  expect(begun('founders-floor').pressed).toBe(0);
});

it('hangs the clapper last, on the middle line, under everything else of the Bell', () => {
  const cells = shapeCells({ row: 3, col: 3 }, FOUNDRY_ENEMIES.find((e) => e.id === 'bell-that-eats')!.shape);
  expect(cells).toHaveLength(19);
  expect(cells.at(-1)).toEqual({ row: 5, col: 3 });
  expect(cells.slice(0, -1).every((c) => c.row < 5)).toBe(true);
});
