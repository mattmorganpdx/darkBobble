import { describe, expect, it } from 'vitest';
import { CHAPEL } from '../data/areas/chapel';
import { HUMOURS, type Cell, type ChamberDef } from '../sim/types';
import { chamberFor, nodeOf, openEdges } from './area';
import { chamberProblems, generateChamber } from './chamber';
import { heldUp, mirror, neighbours, shapeCells } from './grid';
import type { ChamberParams } from './types';

const SEEDS = 500;
const chambers = CHAPEL.nodes.flatMap((n) => (n.kind === 'lantern' ? [] : [n]));

describe('grid', () => {
  it('has neighbours that agree with each other and with the distance between cells', () => {
    expect(neighbours({ row: 2, col: 3 }, 9)).toHaveLength(6);
    expect(neighbours({ row: 0, col: 0 }, 9)).toEqual([{ row: 0, col: 1 }, { row: 1, col: 0 }]);
    expect(neighbours({ row: 1, col: 6 }, 2)).toEqual([{ row: 1, col: 5 }, { row: 0, col: 6 }, { row: 0, col: 7 }]);
  });
  it('lays the six axial steps on the six neighbours, on odd and even rows', () => {
    const ring = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => ({ dq, dr }));
    const key = (c: { row: number; col: number }): string => `${c.row},${c.col}`;
    for (const at of [{ row: 3, col: 3 }, { row: 4, col: 3 }]) {
      expect(shapeCells(at, ring).slice(1).map(key).sort()).toEqual(neighbours(at, 9).map(key).sort());
    }
  });
});

describe('the Sunken Chapel', () => {
  it('has the parts the design asks for', () => {
    const count = (kind: string): number => CHAPEL.nodes.filter((n) => n.kind === kind).length;
    expect([count('lantern'), count('chamber'), count('elite'), count('treasure'), count('boss')]).toEqual([2, 5, 1, 1, 1]);
    expect(new Set(CHAPEL.nodes.map((n) => n.id)).size).toBe(CHAPEL.nodes.length);
  });
  it('joins every node to the start, and only names nodes that exist', () => {
    const edges = openEdges(CHAPEL, CHAPEL.shortcuts.map((s) => s.id));
    for (const id of edges.flat()) nodeOf(CHAPEL, id);
    const seen = new Set([CHAPEL.start]);
    for (let i = 0; i < CHAPEL.nodes.length; i++) {
      for (const [a, b] of CHAPEL.edges) if (seen.has(a) || seen.has(b)) seen.add(a).add(b);
    }
    expect(seen.size).toBe(CHAPEL.nodes.length);
  });
  it('keeps nodes a thumb apart on a 390 by 700 map', () => {
    for (const a of CHAPEL.nodes) for (const b of CHAPEL.nodes) {
      if (a !== b) expect(Math.hypot((a.x - b.x) * 390, (a.y - b.y) * 700)).toBeGreaterThan(48);
    }
  });
});

describe('the chamber generator', () => {
  it.each(chambers.map((n) => [n.id, n] as const))(`makes a sound chamber at %s for ${SEEDS} seeds`, (id, node) => {
    for (let cycle = 1; cycle <= SEEDS; cycle++) {
      const plain = chamberFor(CHAPEL, id, cycle);
      expect(chamberProblems(plain), plain.id).toEqual([]);
      expect(plain.rows).toHaveLength(node.chamber.rows);
      expect(plain.humours).toEqual(node.chamber.humours);

      const enemies = node.chamber.enemies.flatMap((e) => (e.place === 'pair' ? [e.def, e.def] : [e.def]));
      expect(plain.enemies.map((e) => e.def)).toEqual(enemies);

      const marked = chamberFor(CHAPEL, id, cycle, { remnant: 777 });
      expect(chamberProblems(marked), `${plain.id} with a remnant`).toEqual([]);
      const changed = marked.rows.flatMap((row, r) => row.flatMap((cell, c) => (same(cell, plain.rows[r][c]) ? [] : [{ r, cell }])));
      expect(changed).toEqual([{ r: expect.any(Number), cell: { kind: 'relic', relic: 'remnant', value: 777 } }]);
      expect(changed[0].r / (plain.rows.length - 1)).toBeGreaterThan(0.15);
      expect(changed[0].r / (plain.rows.length - 1)).toBeLessThan(0.85);
    }
  });

  it('gives the same chamber every visit and a different one each cycle', () => {
    for (const { id } of chambers) {
      expect(chamberFor(CHAPEL, id, 1)).toEqual(chamberFor(CHAPEL, id, 1));
      expect(chamberFor(CHAPEL, id, 2).rows).not.toEqual(chamberFor(CHAPEL, id, 1).rows);
    }
  });

  it('is sound at both ends of every parameter', () => {
    const shapes: ChamberParams['shapes'] = ['bulb', 'pendant', 'censer', 'twins', 'curtain'];
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const rows of [10, 11, 17, 30]) {
        const params: ChamberParams = {
          goal: { kind: 'clear' },
          rows,
          humours: HUMOURS.slice(0, 3 + (seed % 3)),
          shapes,
          density: seed % 2 ? 0.7 : 1,
          clump: 1 + (seed % 5),
          stone: seed % 3 ? 0.2 : 0,
          missLimit: 5,
          enemies: [],
          relics: [],
        };
        const def = generateChamber('test', 'Test', params, seed);
        expect(chamberProblems(def), `seed ${seed}, ${rows} rows`).toEqual([]);
        expect(def.rows).toHaveLength(rows);
      }
    }
  });

  it('is mirrored left to right', () => {
    const def = generateChamber('test', 'Test', { ...paramsOf('nave'), enemies: [], stone: 0.1 }, 5);
    def.rows.forEach((row, r) => row.forEach((cell, col) => expect(cell).toEqual(def.rows[r][mirror({ row: r, col }).col])));
  });

  it('offers a big drop: somewhere, freeing a few touching orbs of one humour cuts loose ten or more', () => {
    for (const { id } of chambers) {
      for (let cycle = 1; cycle <= 50; cycle++) expect(bestDrop(chamberFor(CHAPEL, id, cycle)), `${id} ${cycle}`).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('chamberProblems', () => {
  const sound = (): ChamberDef => structuredClone(chamberFor(CHAPEL, 'nave', 1));
  const orb: Cell = { kind: 'orb', humour: 'tide' };
  it('sees each kind of damage', () => {
    const floating = sound();
    floating.rows.push([null, null, null, null, null, null, null, null], [orb, null, null, null, null, null, null]);
    expect(chamberProblems(floating)).toContain('15,0 floats');

    const short = sound();
    short.rows[3].pop();
    expect(chamberProblems(short)).toContain('row 3 has 6 cells');

    const pinned = sound();
    pinned.rows[0][0] = { kind: 'stone' };
    expect(chamberProblems(pinned)).toContain('stone at 0,0 can never fall');

    const lost = sound();
    const { row, col } = lost.enemies[0].at;
    lost.rows[row][col] = orb;
    expect(chamberProblems(lost)).toContain(`enemy 0 (guttering) is missing from ${row},${col}`);

    const rare = sound();
    rare.humours.push('dusk');
    expect(chamberProblems(rare)).toContain('only 0 dusk');
  });
});

function same(a: Cell | null, b: Cell | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function paramsOf(id: string): ChamberParams {
  const node = nodeOf(CHAPEL, id);
  if (node.kind === 'lantern') throw new Error(id);
  return node.chamber;
}

/** The most cells that fall from freeing any one group of two to six touching orbs. */
function bestDrop(def: ChamberDef): number {
  const { rows } = def;
  let best = 0;
  rows.forEach((row, r) => row.forEach((cell, col) => {
    if (cell?.kind !== 'orb') return;
    const group = [{ row: r, col }];
    for (const at of group) {
      for (const n of neighbours(at, rows.length)) {
        const other = rows[n.row][n.col];
        if (other?.kind === 'orb' && other.humour === cell.humour && !group.some((g) => g.row === n.row && g.col === n.col)) group.push(n);
      }
    }
    if (group.length < 2 || group.length > 6) return;
    const cut = rows.map((cells) => [...cells]);
    for (const g of group) cut[g.row][g.col] = null;
    const held = heldUp(cut);
    best = Math.max(best, cut.flat().filter(Boolean).length - held.flat().filter(Boolean).length);
  }));
  return best;
}
