// What the household's own rules look like. Each gives back the seconds it takes.
import type { Point } from '../../../sim/types';
import type { AreaTheme } from '../theme';

const COLD = '#dcecff';
const FLIGHT = 0.3;

export const traits: AreaTheme['traits'] = {
  /** The blow rings off it. */
  guarded(_, { effects, unit: u, actor, then }) {
    then(0, () => {
      const { x, y } = actor();
      effects.label('Turned aside', x, y - u * 0.5, 15, COLD);
      effects.ring(x, y, u * 0.4, u * 1.3, u * 0.12, COLD, 0.35, true);
      effects.splinters(x, y, 16, u * 9, u * 0.08, ['#ffffff', COLD, '#8d99a5']);
    });
    return 0.3;
  },
  /** Smoke where the light of the sling was. */
  snuff(_, { effects, unit: u, actor, sling, then }) {
    then(0, () => effects.lash(actor(), sling, u * 0.3, '#59646f', u));
    then(0.18, () => {
      effects.ring(sling.x, sling.y, u * 1.5, u * 0.3, u * 0.14, COLD, 0.3);
      for (let i = 0; i < 9; i++) effects.puff(sling.x, sling.y - u * 0.8, u * 1.5, 'ash', 0.7, u * 1.6, 1.1);
    });
    return 0.4;
  },
  /** One note, and everybody hears it. */
  fanfare(_, { effects, unit: u, actor, jolt, then }) {
    then(0, () => {
      const { x, y } = actor();
      for (const [to, life] of [[5, 0.4], [8, 0.6], [11, 0.8]]) effects.ring(x, y, u * 0.4, u * to, u * 0.1, COLD, life);
      jolt(0.06);
    });
    return 0.35;
  },
  /** An orb leaves its hands for the clot, or the ones it has matched leave the clot for you, or it changes what is in its cup. */
  rival({ cells }, { effects, unit: u, actor, sling, ground, cell: place, change, then }) {
    const lands = cells.find(({ cell }) => cell);
    if (!lands) {
      cells.forEach(({ at }, i) =>
        then(i * 0.03, () => {
          const p = place(at);
          change(at, null);
          effects.ring(p.x, p.y, u * 0.3, u * 0.9, u * 0.12, '#f3d48a', 0.3);
          effects.splinters(p.x, p.y, 8, u * 5, u * 0.12, ['#f3d48a', '#ffffff', '#8b6a34']);
          effects.spark(p, ground, 0, 'gold', FLIGHT, u * 0.9, u);
        }),
      );
      return FLIGHT + cells.length * 0.03;
    }
    const left = cells.find(({ cell }) => !cell);
    // Into the cup: from its sleeve when it loads, from your sling when it takes your orb for its own.
    const from = (): Point => (left ? place(left.at) : actor());
    then(0, () => {
      effects.spark(from(), place(lands.at), 0, 'gold', left ? FLIGHT : 0.16, u, left ? u * 1.4 : 0);
      if (left) {
        change(left.at, null);
        effects.ring(from().x, from().y, u * 0.6, u * 0.2, u * 0.1, '#f3d48a', 0.2);
      }
    });
    then(left ? FLIGHT : 0.16, () => {
      const p = place(lands.at);
      change(lands.at, lands.cell, true);
      effects.ring(p.x, p.y, u * 0.3, u * 0.8, u * 0.1, '#f3d48a', 0.3);
      if (!left) effects.puff(sling.x, sling.y, u, 'gold', 0.3, 0, 0.3);
    });
    return (left ? FLIGHT : 0.16) + 0.08;
  },
};
