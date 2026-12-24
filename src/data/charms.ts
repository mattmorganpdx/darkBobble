// Charms (GDD §5.5).
import type { CharmDef } from '../world/types';

const defs: CharmDef[] = [
  {
    id: 'mourners-hood',
    name: "Mourner's Hood",
    description: 'Heavy wool, worn low. You will bear more, and see less of it coming.',
    perks: [
      { kind: 'stat', stat: 'maxHealth', times: 1.25 },
      { kind: 'stat', stat: 'guideLength', add: -2.5 },
    ],
    price: 700,
  },
  {
    id: 'tithe-bell',
    name: 'Tithe Bell',
    description: 'Rings when a blow is turned aside. Something always pays.',
    perks: [{ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'motes', amount: 40 } }],
    price: 600,
  },
  {
    id: 'oil-soaked-rag',
    name: 'Oil-soaked Rag',
    description: 'Wrung out over an open wound after a great fall of glass. It stings, and then it does not.',
    perks: [{ kind: 'trigger', when: { on: 'drop', least: 10 }, gift: { give: 'heal', amount: 15 } }],
    price: 800,
  },
  {
    id: 'last-wick',
    name: 'Last Wick',
    description: 'Too short to light anything. It has gone on not going out for a very long time.',
    perks: [{ kind: 'lastLight' }],
    price: 1500,
  },
  {
    id: 'drowned-bead',
    name: 'Drowned Bead',
    description: 'Blue glass from the hand of someone who went under holding it. Tide remembers.',
    perks: [{ kind: 'humourPower', humour: 'tide', factor: 1.5 }],
    price: 700,
  },
  {
    id: 'beggars-cup',
    name: "Beggar's Cup",
    description: 'Held out long enough, it is never quite empty.',
    perks: [
      { kind: 'stat', stat: 'moteGain', times: 1.15 },
      { kind: 'stat', stat: 'wildChance', add: 0.03 },
    ],
    price: 900,
  },
];

export const CHARMS: Record<string, CharmDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
