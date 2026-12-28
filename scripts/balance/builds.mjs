// Builds for `pnpm balance --build`. Each is an origin with its own kit, and anything here in place of a part of it.
// `levels` is what it buys at a Lantern, in turn: Vigor and Might if left out.
export const BUILDS = {
  lampwright: { origin: 'lampwright' },
  bellfounder: { origin: 'bellfounder' },
  glasscutter: { origin: 'glasscutter', levels: ['vigor', 'finesse'] },
  votary: { origin: 'votary', levels: ['vigor', 'attunement'] },
  gleaner: { origin: 'gleaner', levels: ['vigor', 'fortune'] },
  wretch: { origin: 'wretch' },
  // One thing changed at a time from the Lampwright.
  'lampwright-hammer': { origin: 'lampwright', sling: { id: 'bell-hammer', plus: 0 } },
  'lampwright-needle': { origin: 'lampwright', sling: { id: 'shroud-needle', plus: 0 }, levels: ['vigor', 'finesse'] },
  'lampwright-twin': { origin: 'lampwright', sling: { id: 'twin-thurible', plus: 0 }, levels: ['vigor', 'might', 'vigor', 'finesse'] },
  'lampwright-ladle': { origin: 'lampwright', sling: { id: 'long-ladle', plus: 0 }, levels: ['vigor', 'insight'] },
  'lampwright-strap': { origin: 'lampwright', sling: { id: 'penitents-strap', plus: 0 }, levels: ['vigor'] },
  'lampwright-plus-3': { origin: 'lampwright', sling: { id: 'censer-sling', plus: 3 } },
  'lampwright-charms': { origin: 'lampwright', charms: ['last-wick', 'oil-soaked-rag'] },
  // With what the Sexton and the Chandler always leave, as anyone has who can go down the Deepwell.
  'past-the-chandler': { origin: 'lampwright', charms: ['last-wick', 'sextons-prop'] },
  // What a Lampwright has by the end of the first cycle that is of use in the Deepwell, and in as many slots as they have by then.
  'cycle-1-gear': { origin: 'lampwright', charms: ['last-wick', 'plumb-weight'], more: ['cracked-mask', 'ossuary-tooth'], rites: ['kindle'] },
  'votary-unbind': { origin: 'votary', rites: ['unbind', 'stillness'], charms: ['drowned-bead'] },
};

/** What someone who means to use a sling buys: Vigor, and what the sling grows with. */
const SLING_LEVELS = {
  'shroud-needle': ['vigor', 'finesse'],
  'votive-staff': ['vigor', 'attunement'],
  'paupers-cradle': ['vigor', 'fortune'],
  'penitents-strap': ['vigor'],
  'long-ladle': ['vigor', 'insight'],
  'twin-thurible': ['vigor', 'might', 'vigor', 'finesse'],
  'nobodys-sling': ['vigor', 'might'],
};

/** A preset by name, or `sling:ID`, `charm:ID` or `rite:ID` for a Lampwright with that one thing. */
export function buildNamed(name) {
  if (Object.hasOwn(BUILDS, name)) return BUILDS[name];
  const [kind, id] = name.split(':');
  switch (kind) {
    case 'sling':
      return { origin: 'lampwright', sling: { id, plus: 0 }, levels: SLING_LEVELS[id] };
    case 'charm':
      return { origin: 'lampwright', charms: [id] };
    case 'rite':
      return { origin: 'lampwright', rites: [id] };
    default:
      throw new Error(`No build called ${name}. There are: ${Object.keys(BUILDS).join(', ')}, and sling:ID, charm:ID and rite:ID`);
  }
}

/** The stat a build buys `n`th, from 0. Given the character, one that can go no higher is passed over for whatever is lowest. */
export function levelOf({ levels = ['vigor', 'might'] }, n, character) {
  const stat = levels[n % levels.length];
  if (!character || character.stats[stat] < STAT_CAP) return stat;
  return levels.find((s) => character.stats[s] < STAT_CAP) ?? Object.entries(character.stats).sort((a, b) => a[1] - b[1])[0][0];
}
/** As in src/data/tuning-character.ts. */
const STAT_CAP = 99;

/**
 * The character with what is given once in the first `areas` areas, the phial that hangs before the boss of the last of them
 * included and what the boss leaves not, unless `slain`; or with all of it, past the first cycle. What a build has `more` of goes in
 * the slots.
 */
export function comeBy(sim, character, build, { areas = 0, slain = true, cycle = 1 }) {
  const none = { kindled: [], cleared: [], shortcuts: [], slain: [], opened: [] };
  const progress = Object.fromEntries(sim.areasInOrder().slice(0, areas).map(({ id }, i) => [id, i < areas - 1 || slain ? { ...none, slain: ['its boss'] } : { ...none, shortcuts: ['its own'] }]));
  const next = sim.earned(cycle, progress).reduce((c, { gain, from }) => sim.give(c, gain, from), character);
  const charms = [...next.charms, ...(build.more ?? [])];
  return { ...next, charms, equippedCharms: [...next.equippedCharms, ...(build.more ?? [])].slice(0, next.charmSlots) };
}

/** `oath` is `ID:RANK`, or nothing. */
export function characterOf(sim, { origin, sling, rites, charms }, oath) {
  const character = sim.newCharacter(origin);
  if (sling) character.sling = sling;
  if (rites) character.equippedRites = character.rites = rites;
  if (charms) character.equippedCharms = character.charms = charms;
  if (oath) {
    const [id, rank] = oath.split(':');
    if (!Object.hasOwn(sim.OATHS, id) || !sim.OATHS[id].bonus[rank - 1]) throw new Error(`No oath ${oath}. It is ID:RANK, with rank 1 to 5. There are: ${Object.keys(sim.OATHS).join(', ')}`);
    Object.assign(character, { oath: id, oaths: { [id]: { rank: Number(rank), counts: {} } } });
  }
  return character;
}
