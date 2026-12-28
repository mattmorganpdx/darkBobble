import { describe, expect, it } from 'vitest';
import { CHAPEL } from '../data/areas/chapel';
import { ENEMIES } from '../data/enemies';
import { HUMOURS, type Cell, type ChamberDef, type OrbMod } from '../sim/types';
import { chamberFor, hasChamber, nodeOf } from './area';
import { chamberProblems, generateChamber } from './chamber';
import { mirror, neighbours, shapeCells } from './grid';
import { FEATURES, OUTLINES, type ChamberParams, type Feature } from './types';

const SEEDS = 500;
const chambers = CHAPEL.nodes.filter(hasChamber);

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
    expect(['lantern', 'chamber', 'elite', 'treasure', 'boss', 'merchant', 'smith', 'wanderer'].map(count)).toEqual([2, 5, 1, 1, 1, 1, 1, 1]);
  });
});

describe('the chamber generator', { timeout: 120_000 }, () => {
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

  it.each(OUTLINES)('stands two of many cells against either wall of a %s, facing each other', (outline) => {
    for (let seed = 0; seed < 100; seed++) {
      const enemies = (['left', 'right'] as const).map((place) => ({ def: 'sexton', depth: 0.5, place }));
      const def = generateChamber('test', 'Test', { goal: { kind: 'slay' }, outline, rows: 12, humours: ['ember', 'tide', 'moss'], shapes: ['bulb', 'curtain'], density: 1, clump: 3, stone: 0, missLimit: 5, enemies, relics: [] }, seed);
      expect(chamberProblems(def), `seed ${seed}`).toEqual([]);
      const [left, right] = def.enemies.map(({ at }) => shapeCells(at, ENEMIES.sexton.shape));
      expect(left.map(mirror)).toEqual(expect.arrayContaining(right));
      expect(Math.min(...left.map((c) => c.col))).toBe(0);
    }
  });

  describe('in other styles', () => {
    const paramsFor = (over: Partial<ChamberParams>): ChamberParams => ({ ...paramsOf('nave'), goal: { kind: 'clear' }, enemies: [], relics: [], density: 1, ...over });
    const withMod = (def: ChamberDef, mod: OrbMod): number => def.rows.flat().filter((c) => c?.kind === 'orb' && c.mod === mod).length;
    const orbsIn = (def: ChamberDef): number => def.rows.flat().filter((c) => c?.kind === 'orb').length;

    it.each(OUTLINES)('%s is sound from its least rows to 40, with everything running through it', (outline) => {
      for (let seed = 0; seed < SEEDS; seed++) {
        for (const rows of outline === 'lowCeiling' ? [6, 9, 12, 40] : [10, 11, 17, 30, 40]) {
          const features = FEATURES.filter((_, i) => (seed >> i) & 1).map((kind): Feature => ({ kind, share: 0.05 + 0.1 * (seed % 5) }));
          const small = rows < 10;
          const params = paramsFor({ outline, rows, features, humours: HUMOURS.slice(0, 3 + (seed % (small ? 2 : 3))), density: seed % 2 ? 0.75 : 1, stone: seed % 3 ? 0.15 : 0, clump: 1 + (seed % 5) });
          for (const remnant of [0, 50]) expect(chamberProblems(generateChamber('test', 'Test', params, seed, { remnant, ...(remnant > 0 && { phial: (seed % 10) / 10 }) })), `seed ${seed}, ${rows} rows, remnant ${remnant}`).toEqual([]);
        }
      }
    });

    it('is mirrored, whatever hangs there', () => {
      for (const outline of OUTLINES) {
        const def = generateChamber('test', 'Test', paramsFor({ outline, rows: 20, features: FEATURES.map((kind) => ({ kind, share: 0.1 })) }), 9);
        def.rows.forEach((row, r) => row.forEach((cell, col) => expect(cell?.kind).toBe(def.rows[r][mirror({ row: r, col }).col]?.kind)));
      }
    });

    it('hangs islands by single orbs, a pillar down the middle, and a shaft no wider than it must be', () => {
      const cellsOf = (outline: ChamberParams['outline'], rows: number, seed: number) => generateChamber('test', 'Test', paramsFor({ outline, rows }), seed).rows.map((row) => row.filter(Boolean).length);
      for (let seed = 0; seed < 50; seed++) {
        expect(cellsOf('islands', 24, seed).slice(1).filter((n) => n <= 2).length).toBeGreaterThanOrEqual(3);
        expect(generateChamber('test', 'Test', paramsFor({ outline: 'pillar', rows: 20 }), seed).rows.every((row, r) => row[3] && (r % 2 === 1 || row[4]))).toBe(true);
        expect(Math.max(...cellsOf('shaft', 40, seed).slice(1))).toBeLessThanOrEqual(5);
        const low = cellsOf('lowCeiling', 8, seed);
        expect(low.slice(0, 4)).toEqual([8, 7, 8, 7]);
        expect(low.at(-1)).toBeLessThanOrEqual(6);
      }
    });

    it('takes about the share of the clot it is told to, and leaves the ceiling and the rest of it alone', () => {
      const plain = (seed: number): ChamberDef => generateChamber('test', 'Test', paramsFor({ rows: 24 }), seed);
      const marks: Array<[Feature['kind'], OrbMod]> = [['chains', 'chained'], ['fog', 'fog'], ['curse', 'cursed'], ['embers', 'ember']];
      for (const [kind, mod] of marks) {
        for (let seed = 0; seed < 40; seed++) {
          const def = generateChamber('test', 'Test', paramsFor({ rows: 24, features: [{ kind, share: 0.25 }] }), seed);
          const share = withMod(def, mod) / orbsIn(def);
          expect(share, `${kind} ${seed}`).toBeGreaterThan(0.12);
          expect(share, `${kind} ${seed}`).toBeLessThan(0.45);
          expect(def.rows[0].some((c) => c?.kind === 'orb' && c.mod)).toBe(false);
          const bare = def.rows.map((row) => row.map((c) => (c?.kind === 'orb' ? { kind: c.kind, humour: c.humour } : c)));
          expect(bare).toEqual(plain(seed).rows);
        }
      }
      const stones = Array.from({ length: 40 }, (_, seed) => generateChamber('test', 'Test', paramsFor({ rows: 24, features: [{ kind: 'veins', share: 0.2 }] }), seed).rows.flat().filter((c) => c?.kind === 'stone').length);
      for (const n of stones) expect(n > 4 && n < 30, String(n)).toBe(true);
    });
  });

  it('is mirrored left to right', () => {
    const def = generateChamber('test', 'Test', { ...paramsOf('nave'), enemies: [], stone: 0.1 }, 5);
    def.rows.forEach((row, r) => row.forEach((cell, col) => expect(cell).toEqual(def.rows[r][mirror({ row: r, col }).col])));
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

    const shut = sound();
    ENEMIES.guttering.shield = 'dusk';
    expect(chamberProblems(shut)).toContain('only dusk breaks the shield of guttering, and it is not here');
    delete ENEMIES.guttering.shield;
  });
});

function paramsOf(id: string): ChamberParams {
  const node = nodeOf(CHAPEL, id);
  if (!hasChamber(node)) throw new Error(id);
  return node.chamber;
}
