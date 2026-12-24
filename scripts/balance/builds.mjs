// Builds for `pnpm balance --build`. Each is an origin with its own kit, and anything here in place of a part of it.
export const BUILDS = {
  lampwright: { origin: 'lampwright' },
  bellfounder: { origin: 'bellfounder' },
  glasscutter: { origin: 'glasscutter' },
  votary: { origin: 'votary' },
  gleaner: { origin: 'gleaner' },
  wretch: { origin: 'wretch' },
  // One thing changed at a time from the Lampwright.
  'lampwright-hammer': { origin: 'lampwright', sling: { id: 'bell-hammer', plus: 0 } },
  'lampwright-needle': { origin: 'lampwright', sling: { id: 'shroud-needle', plus: 0 } },
  'lampwright-plus-3': { origin: 'lampwright', sling: { id: 'censer-sling', plus: 3 } },
  'lampwright-charms': { origin: 'lampwright', charms: ['last-wick', 'oil-soaked-rag'] },
  'votary-unbind': { origin: 'votary', rites: ['unbind', 'stillness'], charms: ['drowned-bead'] },
};

export function characterOf(sim, { origin, sling, rites, charms }) {
  const character = sim.newCharacter(origin);
  if (sling) character.sling = sling;
  if (rites) character.equippedRites = character.rites = rites;
  if (charms) character.equippedCharms = character.charms = charms;
  return character;
}
