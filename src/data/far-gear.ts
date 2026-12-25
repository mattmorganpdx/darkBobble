// The gear of the far end (GDD §5.3 to §5.6). The first part is left by wardens of the Deepwell, by how deep they are
// (`BANDS`), and is made for a long way on few rests. The second is sold in the Chapel, one thing more each cycle, and each
// answers what that cycle has changed (./cycles.ts). Numbers were set with `pnpm balance:gear` and `pnpm balance --deepwell`.
import type { FarGear } from './far';
import { REINFORCE } from './tuning-gear';

export const FAR_GEAR: FarGear = {
  slings: [
    {
      id: 'sounding-line',
      name: 'Sounding Line',
      description: 'Lead on a cord, for finding out how deep. It goes through what cannot be seen, and says nothing of what it touched.',
      // As the Shroud-needle, for an arm and not an eye.
      shot: 'needle',
      pressWeight: 1,
      power: 0.92,
      strike: 1.35,
      scaling: { power: { might: 'C' }, strike: { might: 'E' } },
      perks: [{ kind: 'stat', stat: 'critChance', add: 0.08 }],
      reinforce: REINFORCE,
      price: 2600,
    },
    {
      id: 'windlass',
      name: 'Windlass',
      description: 'It let the buckets down two at a time, and brought one up. Nobody had the other end when it stopped.',
      shot: 'twin',
      pressWeight: 1,
      // Two orbs a turn, so each does a good deal less.
      power: 0.76,
      strike: 0.7,
      scaling: { power: { might: 'D' }, strike: { vigor: 'E' } },
      perks: [{ kind: 'pushbackAt', freed: 6 }],
      reinforce: REINFORCE,
      price: 3200,
    },
  ],
  rites: [
    {
      id: 'long-watch',
      name: 'Long Watch',
      description: 'The hours between the last office and the first. Nothing is said in them. Somebody only has to be there.',
      cost: 46,
      effect: { kind: 'mend', share: 0.3, turns: 10 },
      attunement: 12,
      price: 1800,
    },
    {
      id: 'shoulder',
      name: 'Shoulder to the Roof',
      description: 'The well-diggers had no word for it. They had a grunt, and they all gave it at once.',
      cost: 34,
      effect: { kind: 'reprieve', rows: 5 },
      attunement: 14,
      price: 2000,
    },
    {
      id: 'whole-weight',
      name: 'The Whole Weight',
      description: 'Everything above you, for as long as it takes to say so. You are only passing it on.',
      cost: 60,
      effect: { kind: 'bolt', power: 9 },
      attunement: 22,
      price: 3000,
    },
  ],
  charms: [
    // From wardens.
    {
      id: 'heel-of-bread',
      name: 'Heel of Bread',
      description: 'The end nobody wants, tied in a cloth. It has lasted this long because nobody wanted it.',
      perks: [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'mend', share: 0.06 } }],
      price: 1400,
    },
    {
      id: 'rope-burn',
      name: 'Rope Burn',
      description: 'A strip of hide for the palms, worn through at one place. Somebody let go a little at a time.',
      perks: [{ kind: 'trigger', when: { on: 'drop', least: 9 }, gift: { give: 'ward' } }],
      price: 1400,
    },
    {
      id: 'counted-stone',
      name: 'Counted Stone',
      description: 'One of a heap by the rim. They dropped one for each that was brought up, and there is still a heap.',
      perks: [{ kind: 'trigger', when: { on: 'slay' }, gift: { give: 'pushback', rows: 1 } }],
      price: 1500,
    },
    {
      id: 'boiled-oil',
      name: 'Twice-boiled Oil',
      description: 'Thick, and brown, and it takes the skin off your tongue. There is less water in it than there is in you.',
      perks: [
        { kind: 'stat', stat: 'phialHeal', times: 1.25 },
        { kind: 'stat', stat: 'maxHealth', times: 0.92 },
      ],
      price: 1500,
    },
    {
      id: 'ballast',
      name: 'Ballast',
      description: 'A bag of wet sand for the bucket, so that it goes down straight. It has never been known to come up.',
      perks: [
        { kind: 'stat', stat: 'maxHealth', times: 1.06 },
        { kind: 'curseResist', factor: 0.6 },
        { kind: 'stat', stat: 'moteGain', times: 0.95 },
      ],
      price: 1700,
    },
    {
      id: 'answering-lamp',
      name: 'Answering Lamp',
      description: 'One was lowered with every digger. When enough came away below, the one at the top would take light by itself.',
      perks: [{ kind: 'trigger', when: { on: 'drop', least: 9 }, gift: { give: 'shot', shot: 'wild' } }],
      price: 1700,
    },
    {
      id: 'nine-knots',
      name: 'Nine Knots',
      description: 'A knot for every hundred floors, on a line of nine hundred. Then the line has been let go of, and not cut.',
      perks: [{ kind: 'trigger', when: { on: 'drop', least: 12 }, gift: { give: 'hurt', power: 1.4 } }],
      price: 2000,
    },
    {
      id: 'bottom-stone',
      name: 'Bottom Stone',
      description: 'It is smooth on the upper side, as a step is. There was somewhere further to go from it.',
      perks: [
        { kind: 'stat', stat: 'strike', times: 1.05 },
        { kind: 'trigger', when: { on: 'crit' }, gift: { give: 'mend', share: 0.02 } },
      ],
      price: 2400,
    },
    // From the Chapel, one more in each cycle from the second.
    {
      id: 'door-wedge',
      name: 'Door-wedge',
      description: 'Oak, and shaped to the gap. He says that it came with the roof.',
      perks: [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'pushback', rows: 1 } }],
      price: 1300,
    },
    {
      id: 'twice-shy',
      name: 'Twice-shy',
      description: 'A bandage that was wound before there was a cut under it. There is now.',
      perks: [{ kind: 'trigger', when: { on: 'wound' }, gift: { give: 'cleanse', amount: 12 } }, { kind: 'riposte', factor: 1.2 }],
      price: 1300,
    },
    // Nothing without a rite.
    {
      id: 'primed-taper',
      name: 'Primed Taper',
      description: 'Lit once and pinched out, so that it will catch the sooner. It is still a little warm.',
      perks: [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'charge', amount: 16 } }],
      price: 1400,
    },
    {
      id: 'passing-bell',
      name: 'Passing Bell',
      description: 'Rung once for each that goes, so that the rest will know it. They have never cared to be told.',
      perks: [{ kind: 'trigger', when: { on: 'slay' }, gift: { give: 'hurt', power: 0.6 } }],
      price: 1500,
    },
    {
      id: 'blank-bead',
      name: 'Blank Bead',
      description: 'It was painted once, on both sides, by people who did not agree. Then somebody licked it clean.',
      perks: [{ kind: 'stat', stat: 'wildChance', add: 0.02 }],
      price: 1500,
    },
    {
      id: 'counterweight',
      name: 'Counterweight',
      description: 'It goes up when the other goes down. The trick is to be holding neither.',
      perks: [
        { kind: 'riposte', factor: 1.1 },
        { kind: 'stat', stat: 'maxHealth', times: 1.01 },
      ],
      price: 1700,
    },
  ],
  infusions: [
    { id: 'heavy', name: 'Heavy', description: 'What sank first.', perks: [{ kind: 'stat', stat: 'power', times: 1.06 }] },
    { id: 'bitter', name: 'Bitter', description: 'What nobody would drink.', perks: [{ kind: 'stat', stat: 'strike', times: 1.25 }] },
    { id: 'clear', name: 'Clear', description: 'What the light still goes through.', perks: [{ kind: 'stat', stat: 'guideLength', add: 2 }, { kind: 'stat', stat: 'critChance', add: 0.04 }] },
    { id: 'warm', name: 'Warm', description: 'What was near somebody.', perks: [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'mend', share: 0.03 } }] },
    { id: 'slow', name: 'Slow', description: 'What would not be poured.', perks: [{ kind: 'stat', stat: 'phialHeal', times: 1.12 }] },
    { id: 'bright', name: 'Bright', description: 'What was thrown in for luck.', perks: [{ kind: 'stat', stat: 'moteGain', times: 1.1 }] },
  ],
};
