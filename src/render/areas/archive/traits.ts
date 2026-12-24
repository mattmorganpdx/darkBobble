// What the Archive's own rules look like at work.
import type { BattleEvent, Cell } from '../../../sim/types';
import type { ActStage } from '../../acts';

type Worked = Extract<BattleEvent, { kind: 'trait' }>;

const isFog = (cell: Cell | null): boolean => cell?.kind === 'orb' && cell.mod === 'fog';

/** An arm goes to the orb that waits, and cards come off it. */
export function refile(_: Worked, { effects, unit: u, next, actor, then }: ActStage): number {
  then(0, () => {
    const from = actor();
    effects.lash(from, next, u * 0.3, '#b9ad87', (from.x < next.x ? 1 : -1) * u * 1.6);
  });
  then(0.18, () => {
    effects.splinters(next.x, next.y, 14, u * 5, u * 0.16, ['#efe6c8', '#b9ad87', '#d8ab58']);
    effects.ring(next.x, next.y, u * 0.3, u * 0.9, u * 0.1, '#ffd27a', 0.35);
  });
  return 0.4;
}

/** A light goes along the line as it is read, and what it passes is something else. When it is fog, that comes down like a lid. */
export function rewrite({ cells }: Worked, { effects, unit: u, cell, change, then }: ActStage): number {
  const fogs = cells.some((c) => isFog(c.cell));
  let last = 0;
  for (const { at, cell: becomes } of cells) {
    const wait = fogs ? cell(at).y / (u * 40) : at.col * 0.05;
    last = Math.max(last, wait);
    then(wait, () => {
      const p = cell(at);
      change(at, becomes, !fogs);
      if (fogs) return effects.puff(p.x, p.y, u * 1.5, 'ash', 0.6, u * 0.4, 0.6);
      effects.puff(p.x, p.y, u * 1.8, 'gold', 0.9, 0, 0.4);
      effects.ring(p.x, p.y, u * 0.6, u * 0.3, u * 0.08, '#ffe6a8', 0.3);
    });
  }
  return last + 0.15;
}
