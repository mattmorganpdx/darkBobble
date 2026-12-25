// Oaths (GDD §6.5): the orders, what each asks for and gives, and every number to do with them. What they look like and what is
// said of them is in src/ui/oath-*.ts, which is only loaded when it is wanted (src/areas/oaths.ts).
import type { OathDef } from '../world/types';

export const OATH_RANKS = 5;
/** Changing to another oath costs this share of the next level. The first is free. */
export const CHANGE_SHARE = 0.5;

/** What counts as a great drop, in orbs in one turn. */
export const GREAT_DROP = 10;
/** Share of maximum health at or under which a chamber is won faint. */
export const FAINT = 0.3;
/** Parries, or rites, in the fight that make a boss count for the tasks that ask for them. */
export const BOSS_PARRIES = 3;
export const BOSS_RITES = 3;

const defs: OathDef[] = [
  {
    id: 'rope-cutters',
    name: 'The Rope-Cutters',
    ranks: [
      { dropped: 60, mostDropped: 12, felled: 2 },
      { dropped: 300, mostDropped: 18, felled: 12 },
      { dropped: 1200, greatDrops: 35, felled: 60 },
      { dropped: 2800, mostDropped: 30, felled: 150 },
      { dropped: 5500, mostDropped: 40, cycles: 1 },
    ],
    bonus: [0.8, 1, 1.2, 1.4, 1.6].map((power, i) => [
      { kind: 'trigger', when: { on: 'drop', least: 6 }, gift: { give: 'hurt', power } },
      // Little can be dropped on a boss. This is worth something everywhere.
      { kind: 'dropMotes', factor: [1.1, 1.15, 1.2, 1.25, 1.3][i] },
    ]),
    rewards: [
      { rank: 3, item: { kind: 'charm', id: 'hook-knife' } },
      { rank: 5, item: { kind: 'charm', id: 'burnt-end' } },
    ],
  },
  {
    id: 'quiet-counters',
    name: 'The Quiet Counters',
    ranks: [
      { parries: 4, mostParries: 2, unhurt: 1 },
      { parries: 18, mostParries: 3, unhurt: 3 },
      { parries: 55, mostParries: 5, parriedBosses: 2 },
      { parries: 130, unhurt: 12, parriedBosses: 4 },
      { parries: 260, mostParries: 8, parriedBosses: 8 },
    ],
    // Not an easier parry, nor one that pushes back the Press: either is worth 15 to 35 points against a boss.
    bonus: [2, 3, 4, 5, 6].map((amount) => [{ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'heal', amount } }]),
    rewards: [
      { rank: 3, item: { kind: 'charm', id: 'ninth-bead' } },
      { rank: 5, item: { kind: 'charm', id: 'held-breath' } },
    ],
  },
  {
    id: 'wick-trimmers',
    name: 'The Wick-Trimmers',
    ranks: [
      { rites: 4, mostRites: 2, slain: 4 },
      { rites: 30, mostRites: 4, riteBosses: 1 },
      { rites: 90, mostRites: 5, riteBosses: 2 },
      { rites: 200, slain: 240, riteBosses: 4 },
      { rites: 420, mostRites: 8, riteBosses: 8 },
    ],
    bonus: [4, 6, 8, 10, 12].map((amount) => [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'charge', amount } }]),
    rewards: [
      { rank: 3, item: { kind: 'rite', id: 'compline' } },
      { rank: 5, item: { kind: 'charm', id: 'drip-pan' } },
    ],
  },
  {
    // Only its first rank can be earned without the Deepwell.
    id: 'well-sounders',
    name: 'The Well-Sounders',
    ranks: [
      { slain: 6, mostUnrested: 3, caches: 2 },
      { deepest: 5, slain: 35, mostUnrested: 4 },
      { deepest: 15, slain: 110, caches: 30 },
      { deepest: 30, slain: 250, mostUnrested: 6 },
      { deepest: 50, slain: 520, caches: 120 },
    ],
    bonus: [3, 4, 6, 8, 10].map((amount) => [{ kind: 'trigger', when: { on: 'slay' }, gift: { give: 'heal', amount } }]),
    rewards: [
      { rank: 3, item: { kind: 'charm', id: 'tallowed-lead' } },
      { rank: 5, item: { kind: 'charm', id: 'last-fathom' } },
    ],
  },
  {
    id: 'abstainers',
    name: 'The Abstainers',
    ranks: [
      { dry: 3, pressed: 1, slain: 4 },
      { dry: 12, pressed: 3, faint: 1 },
      { dry: 30, faint: 2, dryBosses: 1 },
      { dry: 65, faint: 4, dryBosses: 2 },
      { dry: 130, pressed: 25, dryBosses: 4 },
    ],
    bonus: [1.1, 1.12, 1.15, 1.17, 1.2].map((factor) => [
      { kind: 'desperate', below: 0.5, factor },
      { kind: 'stat', stat: 'phialHeal', times: 0.85 },
    ]),
    rewards: [
      { rank: 3, item: { kind: 'charm', id: 'waxed-cork' } },
      { rank: 5, item: { kind: 'charm', id: 'empty-bowl' } },
    ],
  },
  {
    id: 'gilders',
    name: 'The Gilders',
    ranks: [
      { gilt: 30, mostGilt: 6, caches: 2 },
      { gilt: 180, mostGilt: 9, caches: 10 },
      { gilt: 550, mostGilt: 13, caches: 30 },
      { gilt: 1300, mostGilt: 16, caches: 70 },
      { gilt: 2600, caches: 140, cycles: 1 },
    ],
    bonus: [1.08, 1.11, 1.14, 1.17, 1.2].map((factor) => [{ kind: 'humourPower', humour: 'gilt', factor }]),
    rewards: [
      { rank: 3, item: { kind: 'charm', id: 'gilders-tip' } },
      { rank: 5, item: { kind: 'charm', id: 'book-of-leaf' } },
    ],
  },
];

/** In the order to offer them. */
export const OATHS: Record<string, OathDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
