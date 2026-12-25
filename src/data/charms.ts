// Charms (GDD §5.5).
import type { CharmDef } from '../world/types';

const defs: CharmDef[] = [
  {
    id: 'mourners-hood',
    name: "Mourner's Hood",
    description: 'Heavy wool, worn low. You will bear more, and see less of it coming.',
    perks: [
      { kind: 'stat', stat: 'maxHealth', times: 1.2 },
      { kind: 'stat', stat: 'guideLength', add: -2.5 },
    ],
    price: 700,
  },
  {
    id: 'oil-soaked-rag',
    name: 'Oil-soaked Rag',
    description: 'Wrung out over an open wound after a great fall of glass. It stings, and then it does not.',
    perks: [{ kind: 'trigger', when: { on: 'drop', least: 10 }, gift: { give: 'heal', amount: 15 } }],
    price: 800,
  },
  {
    id: 'tithe-bell',
    name: 'Tithe Bell',
    description: 'Rings when a blow is turned aside. Something always pays.',
    perks: [{ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'motes', amount: 40 } }],
    price: 600,
  },
  {
    id: 'drowned-bead',
    name: 'Drowned Bead',
    description: 'Blue glass from the hand of someone who went under holding it. Tide remembers.',
    perks: [{ kind: 'humourPower', humour: 'tide', factor: 1.3 }],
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
  {
    id: 'cinder-locket',
    name: 'Cinder Locket',
    description: 'There was a portrait in it. Each time you drink, it catches again.',
    perks: [
      { kind: 'trigger', when: { on: 'phial' }, gift: { give: 'shot', shot: 'ember' } },
      { kind: 'stat', stat: 'phialHeal', times: 0.9 },
    ],
    price: 800,
  },
  {
    id: 'sextons-prop',
    name: "Sexton's Prop",
    description: 'The bar he set under the lid while he worked. He was always careful about lids.',
    perks: [{ kind: 'pushbackAt', freed: 5 }],
    price: 1000,
  },
  {
    id: 'last-wick',
    name: 'Last Wick',
    description: 'Too short to light anything. It has gone on not going out for a very long time.',
    perks: [{ kind: 'lastLight' }],
    price: 1500,
  },
  {
    id: 'knotted-cord',
    name: 'Knotted Cord',
    description: 'One knot for each of the ones who went in before you. The first blow always finds a knot.',
    perks: [{ kind: 'trigger', when: { on: 'start' }, gift: { give: 'ward' } }],
    price: 900,
  },
  {
    id: 'nailed-belt',
    name: 'Nailed Belt',
    description: 'The nails point inward. It leaves no patience for a second try.',
    perks: [
      { kind: 'stat', stat: 'power', times: 1.2 },
      { kind: 'missLimit', by: -1 },
    ],
    price: 1100,
  },
  {
    id: 'ossuary-tooth',
    name: 'Ossuary Tooth',
    description: 'It is not yours. It bites whatever bites you.',
    perks: [{ kind: 'trigger', when: { on: 'wound' }, gift: { give: 'hurt', power: 0.8 } }],
    price: 1000,
  },
  {
    id: 'gleaners-apron',
    name: "Gleaner's Apron",
    description: 'Held out under the falling glass. The pockets were sewn shut by someone who knew better.',
    perks: [{ kind: 'dropMotes', factor: 1.5 }],
    price: 900,
  },
  {
    id: 'readers-lens',
    name: "Reader's Lens",
    description: 'Ground so fine that you see the next page through this one. The hand holding it is seldom steady.',
    perks: [
      { kind: 'stat', stat: 'queueDepth', add: 1 },
      { kind: 'stat', stat: 'strike', times: 0.9 },
    ],
    price: 1000,
  },
  // For a sling that lives by its strikes.
  {
    id: 'glaziers-rule',
    name: "Glazier's Rule",
    description: 'Brass, and true to a hair. The wall is only another line to him who carries it.',
    perks: [
      { kind: 'bankStrike', factor: 1.5 },
      { kind: 'stat', stat: 'power', times: 0.9 },
      { kind: 'stat', stat: 'guideBounces', add: 1 },
    ],
    price: 1000,
  },
  {
    id: 'plumb-weight',
    name: 'Plumb Weight',
    description: 'It hangs straight, whatever the room is doing. Carry it, and you will not be hurried. Nor will you hurry.',
    perks: [
      { kind: 'missLimit', by: 2 },
      { kind: 'stat', stat: 'strike', times: 0.8 },
    ],
    price: 1100,
  },
  // Nothing without a rite to spend it on.
  {
    id: 'choir-pin',
    name: 'Choir Pin',
    description: 'Worn by those who sang the names of the newly dead. It still takes the note from each one.',
    perks: [{ kind: 'trigger', when: { on: 'slay' }, gift: { give: 'charge', amount: 10 } }],
    price: 900,
  },
  // The same.
  {
    id: 'hollow-candle',
    name: 'Hollow Candle',
    description: 'It burns from the inside. So will you, and very brightly.',
    perks: [
      { kind: 'stat', stat: 'chargeRate', times: 1.4 },
      { kind: 'stat', stat: 'maxHealth', times: 0.8 },
    ],
    price: 1200,
  },
  // Only for those who mean to be hollowed.
  {
    id: 'moth-eaten-veil',
    name: 'Moth-eaten Veil',
    description: 'They ate the face out of it first. What looks through it now is less afraid.',
    perks: [{ kind: 'hollowPower', factor: 1.6 }],
    price: 1000,
  },
  {
    id: 'rue-sprig',
    name: 'Rue Sprig',
    description: 'Dried, and pinned to the breast of anyone who had to touch them. It works better than it should.',
    perks: [
      { kind: 'curseResist', factor: 0.5 },
      { kind: 'trigger', when: { on: 'pop', least: 5 }, gift: { give: 'cleanse', amount: 8 } },
    ],
    price: 1000,
  },
  // Made for the Shroud-needle.
  {
    id: 'seamstress-thimble',
    name: "Seamstress's Thimble",
    description: 'She pricked herself once for every shroud, so as not to be the only one unhurt.',
    perks: [{ kind: 'trigger', when: { on: 'crit' }, gift: { give: 'heal', amount: 4 } }],
    price: 1000,
  },
  {
    id: 'listening-horn',
    name: 'Listening Horn',
    description: 'The bellfounders were all deaf by thirty. With this they could still hear a blow being thought of.',
    perks: [{ kind: 'easyParry', factor: 0.7 }],
    price: 1200,
  },
  {
    id: 'barbed-clapper',
    name: 'Barbed Clapper',
    description: 'It was cast to be rung once. Turn a blow with it and the blow does not leave.',
    perks: [
      { kind: 'riposte', factor: 1.8 },
      { kind: 'easyParry', factor: 1.2 },
    ],
    price: 1300,
  },
  {
    id: 'cracked-mask',
    name: 'Cracked Mask',
    description: 'The gilt has gone from the half that smiled. It fits better the worse things are.',
    perks: [{ kind: 'desperate', below: 0.35, factor: 1.5 }],
    price: 1300,
  },
  {
    id: 'unbroken-seal',
    name: 'Unbroken Seal',
    description: 'Wax, whole, with no letter under it. It is worth a great deal to someone that you keep it so.',
    perks: [{ kind: 'wholeMotes', factor: 1.5 }],
    price: 1400,
  },  // Given by the orders, at the third rank and the last (src/data/oaths.ts). They are found nowhere else.
  {
    id: 'hook-knife',
    name: 'Hook Knife',
    description: 'Sharp on the inside of the curve only. You do not push it. You lean back.',
    perks: [{ kind: 'trigger', when: { on: 'drop', least: 8 }, gift: { give: 'pushback', rows: 1 } }],
    price: 1200,
  },
  {
    id: 'burnt-end',
    name: 'Burnt End',
    description: 'The end of the last rope they cut, singed so that it would not fray. It has not finished smouldering.',
    perks: [{ kind: 'trigger', when: { on: 'drop', least: 14 }, gift: { give: 'shot', shot: 'ember' } }],
    price: 1600,
  },
  {
    id: 'ninth-bead',
    name: 'Ninth Bead',
    description: 'From a string of eight. You are supposed to breathe when you get to it.',
    perks: [{ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'heal', amount: 10 } }],
    price: 1200,
  },
  {
    id: 'held-breath',
    name: 'Held Breath',
    description: 'A stoppered bottle with nothing in it. Whoever filled it was listening very hard at the time.',
    perks: [{ kind: 'trigger', when: { on: 'parry' }, gift: { give: 'ward' } }],
    price: 1600,
  },
  // Nothing without a rite.
  {
    id: 'drip-pan',
    name: 'Drip Pan',
    description: 'What the candle loses, this keeps. It is heavier each time you are hurt, and you have stopped wondering.',
    perks: [{ kind: 'trigger', when: { on: 'wound' }, gift: { give: 'charge', amount: 10 } }],
    price: 1600,
  },
  {
    id: 'tallowed-lead',
    name: 'Tallowed Lead',
    description: 'There is a hollow in the foot of it, packed with fat, to bring up a little of whatever it touches.',
    perks: [
      { kind: 'luck', times: 1.25 },
      { kind: 'stat', stat: 'moteGain', times: 1.1 },
    ],
    price: 1200,
  },
  {
    id: 'last-fathom',
    name: 'Last Fathom',
    description: 'Six feet of line, cut from the dry end. They always kept back enough to climb.',
    perks: [{ kind: 'missLimit', by: 1 }],
    price: 1600,
  },
  {
    id: 'waxed-cork',
    name: 'Waxed Cork',
    description: 'It has been in so long that it is part of the flask. You are the better for not trying it.',
    perks: [
      { kind: 'stat', stat: 'maxHealth', times: 1.25 },
      { kind: 'stat', stat: 'phialHeal', times: 0.6 },
    ],
    price: 1200,
  },
  {
    id: 'empty-bowl',
    name: 'Empty Bowl',
    description: 'Scraped clean, and then scraped. Whatever strikes you finds that there is no more to be had.',
    perks: [{ kind: 'trigger', when: { on: 'wound' }, gift: { give: 'pushback', rows: 1 } }],
    price: 1600,
  },
  {
    id: 'gilders-tip',
    name: "Gilder's Tip",
    description: 'A flat brush of squirrel hair, passed once over the cheek to make it cling. It will lay gold on anything.',
    perks: [{ kind: 'trigger', when: { on: 'pop', least: 6 }, gift: { give: 'shot', shot: 'wild' } }],
    price: 1200,
  },
  {
    id: 'book-of-leaf',
    name: 'Book of Leaf',
    description: 'Twenty-five leaves, and tissue between. Turn a page too quickly and it is only a book of tissue.',
    perks: [
      { kind: 'stat', stat: 'moteGain', times: 1.2 },
      { kind: 'humourPower', humour: 'gilt', factor: 1.2 },
    ],
    price: 1600,
  },
];

export const CHARMS: Record<string, CharmDef> = Object.fromEntries(defs.map((def) => [def.id, def]));
