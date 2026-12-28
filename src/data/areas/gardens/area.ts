import type { AreaDef, ChamberNode, ChamberParams } from '../../../world/types';
import { GARDENS_LOOT, GARDENS_STOCK } from './gear';
import { NAMES } from './words';

type Params = Partial<ChamberParams> & Pick<ChamberParams, 'rows' | 'humours' | 'enemies'>;

/** What most of the beds have in common. */
const BED = { goal: { kind: 'slay' }, shapes: [], density: 1, clump: 3, stone: 0, missLimit: 5, relics: [] } satisfies Partial<ChamberParams>;
/** For islands. In small patches there is always one to cut loose ten by: the single orb they hang from takes two shots. */
const SMALL = { clump: 2 };
const spot = (id: keyof typeof NAMES, x: number, y: number) => ({ id, name: NAMES[id], x, y });
const bed = (id: keyof typeof NAMES, x: number, y: number, params: Params, kind: 'chamber' | 'elite' = 'chamber'): Exclude<ChamberNode, { kind: 'boss' }> => ({ ...spot(id, x, y), kind, chamber: { ...BED, ...params } });
const one = (def: string, depth: number) => ({ def, depth, place: 'centre' as const });
const two = (def: string, depth: number) => ({ def, depth, place: 'pair' as const });
const motes = (value: number, depth: number, place: 'centre' | 'pair' = 'centre') => ({ relic: 'motes' as const, value, depth, place });

/** Area 4 (GDD §6.3). Two ways round from the Border to the Sundial: by the Orchard, where the chest is, or by the Glasshouse, where the key is. */
export const GARDENS: AreaDef = {
  id: 'gardens',
  name: 'The Moth Gardens',
  depth: 4,
  theme: 'gardens',
  // Hanging beds, each by one thread, with something wrong in most of them.
  style: { outline: 'islands', features: [{ kind: 'curse', share: 0.12 }] },
  start: 'stile-lantern',
  nodes: [
    { ...spot('stile-lantern', 0.82, 0.06), kind: 'lantern' },
    bed('cold-frames', 0.48, 0.13, {
      goal: { kind: 'clear' },
      outline: 'lowCeiling',
      features: [{ kind: 'curse', share: 0.1 }],
      rows: 8,
      humours: ['ember', 'tide', 'moss'],
      missLimit: 6,
      enemies: [two('miller', 0.6)],
      relics: [motes(40, 0.4)],
    }),
    bed('long-border', 0.7, 0.25, {
      ...SMALL,
      rows: 21,
      humours: ['ember', 'moss', 'dusk', 'gilt'],
      missLimit: 4,
      enemies: [one('moth-keeper', 0.45), two('pod', 0.7), one('miller', 0.9)],
      relics: [motes(20, 0.75, 'pair')],
    }),
    bed('orchard', 0.86, 0.38, {
      goal: { kind: 'clear' },
      outline: 'pillar',
      // The chains are the nails.
      features: [{ kind: 'chains', share: 0.15 }, { kind: 'curse', share: 0.08 }],
      rows: 24,
      humours: ['ember', 'moss', 'gilt', 'bone'],
      stone: 0.04,
      enemies: [two('pod', 0.75), two('windfall', 0.45)],
      relics: [motes(10, 0.45, 'pair')],
    }),
    {
      ...spot('bulb-store', 0.9, 0.5),
      kind: 'treasure',
      locked: true,
      chamber: {
        ...BED,
        goal: { kind: 'reach', relic: 'chest' },
        outline: 'masses',
        features: [{ kind: 'curse', share: 0.2 }],
        rows: 17,
        humours: ['ember', 'moss', 'gilt', 'dusk', 'bone'],
        shapes: ['curtain', 'censer'],
        density: 0.94,
        stone: 0.05,
        missLimit: 5,
        enemies: [two('windfall', 0.6)],
        relics: [{ relic: 'chest', depth: 0.4, place: 'centre' }],
      },
    },
    bed('glasshouse', 0.36, 0.33, {
      ...SMALL,
      rows: 22,
      humours: ['ember', 'tide', 'moss', 'gilt'],
      missLimit: 4,
      enemies: [two('weeping-root', 0.45), one('pod', 0.6), two('miller', 0.85)],
      relics: [motes(45, 0.25)],
    }),
    bed('dipping-well', 0.12, 0.42, {
      goal: { kind: 'reach', relic: 'key' },
      outline: 'shaft',
      rows: 32,
      humours: ['ember', 'tide', 'gilt', 'dusk'],
      density: 0.97,
      stone: 0.03,
      enemies: [one('moth-keeper', 0.55), one('pod', 0.75), two('miller', 0.9)],
      relics: [{ relic: 'key', depth: 0.3, place: 'centre' }],
    }),
    { ...spot('sundial-lantern', 0.4, 0.54), kind: 'lantern' },
    { ...spot('potting-bench', 0.1, 0.59), kind: 'merchant', who: 'Fenner, Who Labels', stock: GARDENS_STOCK },
    bed('hatching-shed', 0.72, 0.61, {
      ...SMALL,
      rows: 23,
      humours: ['ember', 'tide', 'gilt', 'dusk'],
      missLimit: 4,
      enemies: [two('moth-keeper', 0.5), one('miller', 0.8)],
      relics: [motes(50, 0.2)],
    }),
    { ...bed('hedge', 0.42, 0.7, {
      outline: 'masses',
      features: [{ kind: 'curse', share: 0.08 }],
      rows: 15,
      missLimit: 5,
      humours: ['ember', 'moss', 'gilt', 'dusk'],
      shapes: ['curtain', 'bulb'],
      density: 0.94,
      stone: 0.04,
      enemies: [one('pleacher', 0.6)],
      relics: [motes(50, 0.2)],
    }, 'elite'), phial: 0.8 },
    bed('hives', 0.8, 0.8, {
      goal: { kind: 'reach', relic: 'lever' },
      ...SMALL,
      rows: 24,
      humours: ['ember', 'tide', 'moss', 'dusk', 'bone'],
      stone: 0.02,
      enemies: [one('moth-keeper', 0.5), one('weeping-root', 0.7), one('windfall', 0.3)],
      relics: [{ relic: 'lever', depth: 0.35, place: 'centre' }],
    }),
    {
      ...spot('nursery', 0.32, 0.91),
      kind: 'boss',
      boss: 'mother-of-moths',
      chamber: {
        ...BED,
        goal: { kind: 'boss' },
        outline: 'shaft',
        features: [{ kind: 'curse', share: 0.1 }],
        rows: 28,
        humours: ['ember', 'moss', 'dusk', 'bone'],
        missLimit: 6,
        enemies: [one('mother-of-moths', 0.03)],
      },
    },
  ],
  edges: [
    ['stile-lantern', 'cold-frames'],
    ['cold-frames', 'long-border'],
    ['long-border', 'orchard'],
    ['long-border', 'glasshouse'],
    ['orchard', 'bulb-store'],
    ['glasshouse', 'dipping-well'],
    ['orchard', 'sundial-lantern'],
    ['glasshouse', 'sundial-lantern'],
    ['sundial-lantern', 'potting-bench'],
    ['sundial-lantern', 'hatching-shed'],
    ['hatching-shed', 'hedge'],
    ['hedge', 'hives'],
    ['hives', 'nursery'],
  ],
  loot: GARDENS_LOOT,
  shortcuts: [
    {
      id: 'gardens-gate',
      name: 'The Barrow Gate',
      lever: 'hives',
      edges: [
        ['stile-lantern', 'sundial-lantern'],
        ['sundial-lantern', 'nursery'],
      ],
    },
  ],
};
