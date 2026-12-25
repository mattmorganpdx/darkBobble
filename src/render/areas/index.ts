import type { PortraitArt } from '../portrait-kit';
import { chapel } from './chapel';
import type { AreaTheme } from './theme';

export type { Accents, AreaTheme, Chart } from './theme';

const THEMES: Record<string, AreaTheme> = {};
// From whichever area each was painted for, since one may be met in another.
const PORTRAITS = new Map<string, PortraitArt>();
const FIGURES = new Map<string, string>();

/** Hangs an area's looks, by theme id. `src/areas` does it for each area but the Chapel. */
export function enlistTheme(id: string, theme: AreaTheme): void {
  THEMES[id] = theme;
  for (const [def, art] of Object.entries(theme.portraits)) PORTRAITS.set(def, art);
  enlistFigures(theme.figures ?? {});
}
/** Portraits of people, by the name or id they are asked for by. */
export function enlistFigures(figures: Record<string, string>): void {
  for (const [who, figure] of Object.entries(figures)) FIGURES.set(who, figure);
}
enlistTheme('chapel', chapel);

/** The Chapel's, for one nobody has painted yet or that is not loaded. */
export const themeOf = (id: string): AreaTheme => (Object.hasOwn(THEMES, id) ? THEMES[id] : chapel);

export const artOf = (def: string): PortraitArt | undefined => PORTRAITS.get(def);
export const figureOf = (who: string): string | undefined => FIGURES.get(who);
