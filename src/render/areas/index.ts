import type { PortraitArt } from '../portrait-kit';
import { chapel } from './chapel';
import * as registry from './registry';
import type { AreaTheme } from './theme';

export type { Accents, AreaTheme, Chart } from './theme';

const THEMES: Record<string, AreaTheme> = registry;

/** The Chapel's, for one nobody has painted yet. */
export const themeOf = (id: string): AreaTheme => (Object.hasOwn(THEMES, id) ? THEMES[id] : chapel);

// From whichever area each was painted for, since one may be met in another.
const PORTRAITS = new Map(Object.values(THEMES).flatMap((theme) => Object.entries(theme.portraits)));
const FIGURES = new Map(Object.values(THEMES).flatMap((theme) => Object.entries(theme.figures ?? {})));

export const artOf = (def: string): PortraitArt | undefined => PORTRAITS.get(def);
export const figureOf = (who: string): string | undefined => FIGURES.get(who);
