// Origins (GDD §5.2): a starting spread and a kit, and nothing after that.
import type { OriginDef, OriginId } from '../world/types';

/** Three for everyone. */
const PHIALS = 3;

export const ORIGINS: Record<OriginId, OriginDef> = {
  lampwright: {
    name: 'Lampwright',
    description: 'You kept the lamps, and one more flask of oil than the rule allowed.',
    stats: { vigor: 10, might: 10, finesse: 10, insight: 10, attunement: 10, fortune: 10 },
    phials: PHIALS + 1,
    kit: { sling: 'censer-sling' },
  },
  bellfounder: {
    name: 'Bellfounder',
    description: 'You cast the bells that were meant to wake them. Broad, deaf, and patient.',
    stats: { vigor: 13, might: 13, finesse: 8, insight: 8, attunement: 8, fortune: 10 },
    phials: PHIALS,
    kit: { sling: 'bell-hammer' },
  },
  glasscutter: {
    name: 'Glasscutter',
    description: 'You cut soulglass for windows, before anyone said what it was. You still see the line.',
    stats: { vigor: 8, might: 8, finesse: 14, insight: 15, attunement: 7, fortune: 8 },
    phials: PHIALS,
    kit: { sling: 'shroud-needle' },
  },
  votary: {
    name: 'Votary',
    description: 'You said the words every night for years. Down here, something answers.',
    stats: { vigor: 7, might: 9, finesse: 8, insight: 10, attunement: 16, fortune: 10 },
    phials: PHIALS,
    kit: { sling: 'censer-sling', rites: ['kindle'] },
  },
  gleaner: {
    name: 'Gleaner',
    description: 'You went through the pockets of the dead. They had stopped needing them.',
    stats: { vigor: 9, might: 9, finesse: 8, insight: 9, attunement: 6, fortune: 15 },
    phials: PHIALS,
    kit: { sling: 'censer-sling', charms: ['beggars-cup'] },
  },
  wretch: {
    name: 'Wretch',
    description: 'You were not chosen. The sling was lying there, and nobody else was. The hardest way down.',
    stats: { vigor: 7, might: 7, finesse: 7, insight: 7, attunement: 7, fortune: 7 },
    phials: PHIALS,
    kit: { sling: 'censer-sling' },
  },
};
