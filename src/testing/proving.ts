// An area that is not in `src/areas` and no player sees: one chamber for each outline of a clot, one enemy for each thing an
// enemy can do. The tests put it in the world with `enlist`, and `VITE_PROVING=1` builds a game with it under the Chapel, to
// try the way down and the travel between areas while there is only one real area.
import type { EnemyDef } from '../sim/types';
import type { AreaPack, ChamberNode, ChamberParams } from '../world/types';

const foe = (id: string, over: Partial<EnemyDef>): EnemyDef => ({ id: `proving-${id}`, name: `Proving ${id}`, health: 60, poise: 12, weakness: 'tide', rooted: false, shape: [], pattern: [{ kind: 'strike', amount: 12, windup: 3 }], motes: 30, ...over });

const enemies = (): EnemyDef[] => [
  foe('plated', { armour: 12 }),
  foe('shelled', { shield: 'moss', pattern: [{ kind: 'mend', amount: 10, windup: 2 }, { kind: 'strike', amount: 12, windup: 3 }] }),
  foe('hider', { hides: 1, pattern: [{ kind: 'shroud', amount: 2, windup: 3 }, { kind: 'strike', amount: 14, windup: 3 }] }),
  foe('creeper', { moves: 1, pattern: [{ kind: 'recolour', amount: 2, windup: 2 }, { kind: 'taint', amount: 1, windup: 2 }] }),
  foe('powder', { explodes: 30, health: 20 }),
  foe('banner', { aura: { reach: 2.5, harm: 1.5, armour: 6 }, pattern: [{ kind: 'snatch', amount: 1, windup: 4 }] }),
  foe('twin', {
    boss: true,
    rooted: true,
    health: 160,
    armour: 4,
    traits: ['shed'],
    shape: [{ dq: -1, dr: 1 }, { dq: 0, dr: 1 }],
    pattern: [{ kind: 'grow', amount: 2, windup: 2 }, { kind: 'strike', amount: 16, windup: 3 }],
    phases: [{ belowHealth: 0.5, pattern: [{ kind: 'summon', amount: 1, windup: 2, summons: 'proving-powder' }, { kind: 'strike', amount: 20, windup: 3 }] }],
  }),
];

const base: ChamberParams = { goal: { kind: 'slay' }, rows: 16, humours: ['ember', 'tide', 'moss', 'gilt'], shapes: ['bulb', 'pendant'], density: 0.95, clump: 3, stone: 0, missLimit: 6, enemies: [], relics: [{ relic: 'motes', value: 50, depth: 0.3, place: 'centre' }] };
const chamber = (id: string, x: number, y: number, over: Partial<ChamberParams>): ChamberNode => ({ id, kind: 'chamber', name: `The Proving ${id}`, x, y, chamber: { ...base, ...over } });
const at = (def: string, depth: number, place: 'centre' | 'pair' = 'pair') => ({ def: `proving-${def}`, depth, place });

/** Made when asked for, so that a build that never asks leaves it out. */
export const proving = (): AreaPack => ({
  area: {
    id: 'proving',
    name: 'The Proving Ground',
    depth: 2,
    theme: 'proving',
    style: { features: [{ kind: 'embers', share: 0.06 }] },
    start: 'proving-lantern',
    nodes: [
      { id: 'proving-lantern', kind: 'lantern', name: 'Lantern on the Proving Ground', x: 0.5, y: 0.06 },
      chamber('masses', 0.25, 0.2, { enemies: [at('banner', 0.4, 'centre'), at('plated', 0.55)] }),
      chamber('islands', 0.75, 0.3, { outline: 'islands', rows: 20, features: [{ kind: 'veins', share: 0.15 }], enemies: [at('plated', 0.5)] }),
      chamber('pillar', 0.25, 0.42, { outline: 'pillar', rows: 18, features: [{ kind: 'chains', share: 0.2 }], enemies: [at('shelled', 0.5, 'centre'), at('shelled', 0.7)] }),
      chamber('ceiling', 0.75, 0.52, { outline: 'lowCeiling', rows: 8, features: [{ kind: 'fog', share: 0.3 }], enemies: [at('hider', 0.3), at('creeper', 0.6)] }),
      chamber('shaft', 0.25, 0.64, { outline: 'shaft', rows: 40, goal: { kind: 'reach', relic: 'lever' }, features: [{ kind: 'curse', share: 0.15 }, { kind: 'veins', share: 0.05 }], enemies: [at('powder', 0.8), at('powder', 0.9, 'centre'), at('creeper', 0.6)], relics: [{ relic: 'lever', depth: 0.7, place: 'centre' }] }),
      { id: 'proving-door', kind: 'boss', name: 'The Proving Door', boss: 'proving-twin', x: 0.6, y: 0.86, chamber: { ...base, goal: { kind: 'boss' }, rows: 14, relics: [], enemies: [at('twin', 0.3, 'centre'), at('twin', 0.75, 'centre')] } },
    ],
    edges: [['proving-lantern', 'masses'], ['masses', 'islands'], ['islands', 'pillar'], ['pillar', 'ceiling'], ['ceiling', 'shaft'], ['shaft', 'proving-door']],
    shortcuts: [{ id: 'proving-lift', name: 'The Proving Lift', lever: 'shaft', edges: [['proving-lantern', 'proving-door']] }],
    loot: { chest: [{ weight: 1, item: { kind: 'shards', count: 1 } }], slain: [{ weight: 9, item: null }, { weight: 1, item: { kind: 'shards', count: 1 } }] },
  },
  enemies: enemies(),
  words: {
    keepers: {},
    messages: [
      { id: 'one', text: 'Proving, one.' },
      { id: 'two', text: 'Proving, two.', lie: true },
    ],
    door: { sealed: 'It is shut.', open: 'It is open.', shut: 'It goes nowhere.' },
    epitaph: { title: 'It is proved', lines: ['Both of them.'] },
    descent: { down: 'Down again.', shut: 'There is no further down.', after: 'It is still here.' },
    arrival: ['It holds.', 'Nobody has been here but you.'],
  },
});
