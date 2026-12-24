import { describe, expect, it } from 'vitest';
import { floating } from '../sim/grid';
import { rowLength } from '../sim/types';
import { demoChamber } from './demo';

describe('demo chamber', () => {
  it('is mirrored, fully hung, and holds one cache of motes', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { rows } = demoChamber(seed);
      expect(rows).toHaveLength(14);
      rows.forEach((row, r) => {
        expect(row).toHaveLength(rowLength(r));
        expect([...row].reverse()).toEqual(row);
      });
      expect(floating(rows)).toEqual([]);
      expect(rows.flat().filter((c) => c?.kind === 'relic')).toHaveLength(1);
    }
  });

  it('is the same for the same seed', () => {
    expect(demoChamber(3)).toEqual(demoChamber(3));
    expect(demoChamber(3)).not.toEqual(demoChamber(4));
  });
});
