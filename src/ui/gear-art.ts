// Icons for gear, goods and origins and the people met on the way, as SVG markup in the manner of ./art.ts.
import { figureOf } from '../render/areas';
import type { Item, OriginId } from '../world/types';

/**
 * Drawn in a box from -24 to 24, in the current colour. `f` is filled dark, `s` solid. Accents have their own colour.
 * Rites and what is used in battle keep the shape they have on their buttons there (src/render/gear-icons.ts).
 */
const THINGS: Record<string, string> = {
  // Slings.
  'censer-sling': `<path d="M-12 1 L0 -20 L12 1 M0 -20 V-8"/><circle cx="0" cy="-20.500" r="2"/><path class="f" d="M-10 1 C-9 -5 -5 -8 0 -8 C5 -8 9 -5 10 1 Z"/><path class="f" d="M-13 1 H13 C13 11 7 16 0 16 C-7 16 -13 11 -13 1 Z M-5 16 L-7 20 H7 L5 16"/><path stroke="#ff9a3c" d="M-6 6 V10 M0 7 V12 M6 6 V10"/>`,
  'bell-hammer': `<g transform="rotate(-24)"><path class="f" d="M-2 -5 H2 L2.500 21 H-2.500 Z"/><path class="f" d="M-18 -20 C-14 -16 -8 -17 1 -18 C11 -19 14 -14 14 -10 C14 -6 11 -1 1 -2 C-8 -3 -14 -4 -18 0 C-20 -6 -20 -14 -18 -20 Z"/><path d="M-14 -17.500 C-15.500 -12 -15.500 -8 -14 -2.500 M2 -18 V-2 M-2.300 6 H2.300 M-2.300 11 H2.300"/><circle class="s" cx="-20.500" cy="-10" r="2.300"/></g>`,
  'shroud-needle': `<path stroke="#a99fc0" stroke-width="1.300" d="M13 -15 C24 -22 22 -3 11 -3 C-2 -3 -2 10 8 9 C15 8 13 19 4 18"/><path class="f" d="M-19 20 L10 -15 C12 -19 17 -20 17 -17 C18 -14 16 -11 13 -10 Z"/><path d="M12 -13.500 L14.500 -16"/>`,
  // Rites: a seal, and what it says.
  kindle: `<circle class="f" r="20.500"/><circle r="17" stroke-dasharray="1 4.340"/><path stroke="#ffab6b" fill="#7a2a0c" d="M0 -13.500 C1.500 -8.500 7 -5.500 6 0 C5.300 3.600 3 5 0 5 C-3 5 -5.300 3.600 -6 0 C-7 -4 -2 -7 0 -13.500 Z"/><path stroke="none" fill="#ffd995" d="M0 -4 C.8 -2 3 -1 2.600 1 C2.200 3 1.500 3.500 0 3.500 C-1.500 3.500 -2.200 3 -2.600 1 C-3 -1 -.8 -2 0 -4 Z"/><path stroke="#ffab6b" stroke-width="2.200" d="M10 3.500 A10.300 10.300 0 0 1 -10 3.500"/>`,
  stillness: `<circle class="f" r="20.500"/><circle r="17" stroke-dasharray="1 4.340"/><path stroke="#b9dcf5" d="M-7.500 -10 H7.500 M-7.500 10 H7.500 M-5.700 -9.500 C-5.700 -2.200 -1.100 -2.200 -1.100 0 C-1.100 2.200 -5.700 2.200 -5.700 9.500 M5.700 -9.500 C5.700 -2.200 1.100 -2.200 1.100 0 C1.100 2.200 5.700 2.200 5.700 9.500"/><path stroke="none" fill="#b9dcf5" d="M-4 -5 H4 L0 -.6 Z M-4.400 8.600 L0 5 L4.400 8.600 Z"/>`,
  unbind: `<circle class="f" r="20.500"/><circle r="17" stroke-dasharray="1 4.340"/><path stroke="#ffe08a" stroke-width="2.200" d="M4.800 -.7 A6.600 6.600 0 1 1 -4.800 -.7 M-7 .5 L-9.500 -2.400 M7 .5 L9.500 -2.400"/><path stroke="none" fill="#ffe08a" d="M0 1 a2.400 2.400 0 1 0 .01 0 Z M0 -6.500 a2 2 0 1 0 .01 0 Z M0 -12.500 a1.500 1.500 0 1 0 .01 0 Z"/>`,
  // Charms.
  'mourners-hood': `<path class="f" d="M0 -20 C13 -18 16 -4 19 17 C13 14 9 19 0 19 C-9 19 -13 14 -19 17 C-16 -4 -13 -18 0 -20 Z"/><path fill="#050407" d="M0 -11 C8 -10 9 1 7 9 C4 13 -4 13 -7 9 C-9 1 -8 -10 0 -11 Z"/><path d="M12 -4 C13 4 14 8 14 12 M-12 -4 C-13 4 -14 8 -14 12"/>`,
  'tithe-bell': `<path d="M0 -10 V-14"/><circle cx="0" cy="-17.500" r="3.500"/><path class="f" d="M-5 -10 H5 C11 -7 9 5 15 12 H-15 C-9 5 -11 -7 -5 -10 Z"/><path d="M-12 7.500 H12"/><circle class="s" cx="0" cy="16" r="3"/>`,
  'oil-soaked-rag': `<path class="f" d="M-17 -15 C-9 -19 9 -11 17 -15 C14 -6 18 1 13 9 C9 4 6 12 2 7 C-2 13 -8 3 -13 10 C-17 1 -13 -6 -17 -15 Z"/><path d="M-8 -11 C-10 -4 -7 0 -8 4 M2 -10 C0 -4 3 0 2 3 M10 -9 C9 -4 11 -1 10 3"/><path stroke="none" fill="#ef9a36" d="M2 11 C4 15 6 16 6 18.500 A4 4 0 0 1 -2 18.500 C-2 16 0 15 2 11 Z"/>`,
  'last-wick': `<path class="f" d="M-9 5 C-6 3 6 3 9 5 V15 H-9 Z"/><path d="M-9 8 C-7 13 -5 9 -3 8 M-17 15 H17 L13 20 H-13 Z M0 4 V-1"/><path stroke="#ff9a3c" fill="#7a2f0c" d="M0 -14 C1.500 -9 5 -7 4.500 -3 C4 0 2 1 0 1 C-2 1 -4 0 -4.500 -3 C-5 -7 -1.500 -9 0 -14 Z"/>`,
  'drowned-bead': `<path d="M-17 -19 C-14 -8 -9 -8 -5 -7 M17 -19 C14 -8 9 -8 5 -7"/><circle stroke="#7fb8e8" fill="#12315c" cx="0" cy="5" r="13.500"/><path stroke="#bfe2f5" d="M-8 3 q4 -4 8 0 t8 0 M-8 9 q4 -4 8 0 t8 0"/><path stroke="#fff" stroke-opacity=".7" d="M-7 -3 A10 10 0 0 1 -2 -6"/>`,
  'beggars-cup': `<path class="f" d="M-15 -3 H15 C14 9 8 15 0 15 C-8 15 -14 9 -15 -3 Z M-7 15 H7 L9 20 H-9 Z"/><path d="M-13 3 C-6 5 6 5 13 3"/><path fill="#ffe9b0" stroke="none" d="M0 -20 L5 -14 L0 -8 L-5 -14 Z M-10 -12 L-7.500 -9 L-10 -6 L-12.500 -9 Z M10 -13 L12.500 -10 L10 -7 L7.500 -10 Z"/>`,
  // Goods.
  shards: `<path stroke="#a9d3e6" fill="#1b3442" d="M-4 -20 L5 -9 L2 14 L-8 9 Z"/><path stroke="#a9d3e6" d="M-4 -20 L-2 4 L2 14 M-2 4 L-8 9 M-2 4 L5 -9"/><path stroke="#d9c3f0" fill="#33214a" d="M9 -7 L16 5 L8 17 L5 8 Z M9 -7 L10 6 L8 17"/><path stroke="#f0d08a" fill="#43320f" d="M-14 0 L-9 13 L-14 19 L-19 11 Z"/>`,
  keys: `<circle class="f" cx="-9" cy="-10" r="8"/><circle cx="-9" cy="-10" r="3.500"/><path d="M-3.500 -4.500 L16 15 M11 10 L6.500 14.500 M15 14 L10.500 18.500"/>`,
  pitch: `<path stroke="none" fill="#ff9a5a" d="M1 -24 C2 -20 5.500 -19 5 -15.500 C4.500 -13 -3 -13 -3.500 -15.500 C-4 -18.500 0 -19.500 1 -24 Z"/><path class="f" d="M-4 -12 H4 V-6 C13 -3 16 3 16 8 C16 15 10 20 0 20 C-10 20 -16 15 -16 8 C-16 3 -13 -3 -4 -6 Z"/><path stroke="none" fill="#0a0809" d="M-13 6 H13 C14 13 9 17 0 17 C-9 17 -14 13 -13 6 Z"/><path stroke="#ff8f3c" d="M-13 6 H13"/>`,
  cure: `<path class="f" d="M-5 -19 H5 V-15 H4 V-8 C8 -6 9 -3 9 1 V16 C9 19 7 20 5 20 H-5 C-7 20 -9 19 -9 16 V1 C-9 -3 -8 -6 -4 -8 V-15 H-5 Z"/><path stroke="none" fill="#3c6b34" d="M-7 3 H7 V16 C7 17.500 6 18 5 18 H-5 C-6 18 -7 17.500 -7 16 Z"/><path stroke="none" fill="#cfeab8" d="M4 6 C5.500 12 1 16 -4 14.500 C-5.500 9.500 -2 6 4 6 Z"/>`,
  wick: `<path class="f" d="M-15 2 Q-9 -.5 -3 2 V19 H-15 Z"/><path d="M-9 1 V-3 M-15 6 C-13 10 -11 6 -9 5 M3 9 H17 M11.500 3 L17.500 9 L11.500 15"/><path stroke="#ff9a3c" fill="#7a2f0c" d="M-9 -20 C-7.500 -14 -3.500 -12 -4 -7.500 C-4.500 -4 -6.500 -3 -9 -3 C-11.500 -3 -13.500 -4 -14 -7.500 C-14.500 -12 -10.500 -14 -9 -20 Z"/>`,
  // For what has no picture of its own yet.
  sling: `<path d="M-13 -18 C-13 -4 -6 2 0 6 C6 2 13 -4 13 -18"/><path class="f" d="M-9 4 C-5 1 5 1 9 4 C9 13 5 17 0 17 C-5 17 -9 13 -9 4 Z"/>`,
  rite: `<circle class="f" r="20.500"/><circle r="17" stroke-dasharray="1 4.340"/><path d="M0 -10 L9 6 H-9 Z M0 10 L-9 -5 H9 Z"/>`,
  charm: `<path d="M-14 -20 C-10 -8 -5 -7 0 -6 C5 -7 10 -8 14 -20"/><path class="f" d="M0 -6 L12 5 L0 20 L-12 5 Z"/><path d="M-12 5 H12"/>`,
};

const EMBLEMS: Record<OriginId, string> = {
  lampwright: `<path class="f" d="M-9 -8 L-12 14 H12 L9 -8 Z"/><path d="M-13 -8 H13 M-15 14 H15 M-11 -8 C-10 -15 -6 -17 0 -17 C6 -17 10 -15 11 -8 M-10 18 H10"/><circle cx="0" cy="-20" r="2.500"/><path stroke="none" fill="#ffb14e" d="M0 -6 C1.500 0 6 3 5 7 C4 11 -4 11 -5 7 C-6 3 -1.500 0 0 -6 Z"/>`,
  bellfounder: `<path d="M-5 -16 V-20 H5 V-16"/><path class="f" d="M-7 -16 H7 C14 -12 11 4 18 13 H-18 C-11 4 -14 -12 -7 -16 Z"/><path d="M-15 8.500 H15 M-10.500 -5 H10.500"/><path stroke="#e07a4a" d="M3 -16 L-1 -9 L4 -2 L1 4"/><circle class="s" cx="0" cy="18" r="3.500"/>`,
  glasscutter: `<path class="f" d="M0 -21 L17 0 L0 21 L-17 0 Z"/><path d="M0 -21 V21 M-17 0 H17 M-8.500 -10.500 L8.500 10.500 M8.500 -10.500 L-8.500 10.500"/><path stroke="none" fill="#5fb2ff" fill-opacity=".45" d="M0 -21 L8.500 -10.500 L0 0 Z"/><path stroke="none" fill="#c78cff" fill-opacity=".4" d="M-17 0 L-8.500 10.500 L0 0 Z"/><path stroke="#fff" stroke-width="1.200" d="M-21 13 L21 -13"/>`,
  votary: `<path class="f" d="M0 -1 C-6 -6 -14 -6 -20 -4 V15 C-14 13 -6 14 0 19 C6 14 14 13 20 15 V-4 C14 -6 6 -6 0 -1 Z"/><path d="M0 -1 V19 M-15 1.500 C-11 0.500 -8 1 -5 3 M-15 7 C-11 6 -8 6.500 -5 8.500 M15 1.500 C11 0.500 8 1 5 3 M15 7 C11 6 8 6.500 5 8.500"/><path stroke="none" fill="#ffb14e" d="M0 -22 C1.500 -17 5 -15 4.500 -11 C4 -7.500 -4 -7.500 -4.500 -11 C-5 -15 -1.500 -17 0 -22 Z"/>`,
  gleaner: `<path d="M-7 -11 C-13 -17 -7 -20 -4 -17 C-2 -21 3 -21 4 -17 C8 -20 13 -17 7 -11"/><path class="f" d="M-7 -8 C-17 0 -19 9 -15 15 C-12 20 12 20 15 15 C19 9 17 0 7 -8 Z"/><path d="M-8.500 -9.500 H8.500"/><path stroke="none" fill="#ffe9b0" d="M0 -2 L6 6 L0 14 L-6 6 Z"/>`,
  wretch: `<path d="M-9 -16.500 A19 19 0 1 0 14 -13"/><path stroke-width="1.200" d="M-9 -16.500 L-5 -11 L-8 -6 M14 -13 L10 -8 M-15 11 L-9 7 L-7 10 M13 13 L8 9"/>`,
};

const svg = (inside: string, look: string): string => `<svg class="thing ${look}" viewBox="-25 -25 50 50" aria-hidden="true">${inside}</svg>`;

export function itemArt(item: Item): string {
  return svg(('id' in item && THINGS[item.id]) || THINGS[item.kind], item.kind);
}

/** An empty slot, or one that is not open yet. */
export const slotArt = (locked: boolean): string =>
  svg(locked ? '<path class="f" d="M-9 -2 H9 V12 H-9 Z"/><path d="M-6 -2 V-7 A6 6 0 0 1 6 -7 V-2 M0 3 V7"/>' : '<path stroke-dasharray="3 4" d="M0 -17 L17 0 L0 17 L-17 0 Z"/>', 'none');

export const emblemArt = (origin: OriginId): string => svg(EMBLEMS[origin], 'emblem');

export const PACK = `<svg class="glyph" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-8 -3 C-8 -6 8 -6 8 -3 V7 C8 9 -8 9 -8 7 Z M-4 -5 V-8 C-4 -10 4 -10 4 -8 V-5 M-8 1 H8 M0 -0.500 V3"/></svg>`;

/** A keeper or a wanderer nobody has drawn yet: a hood, and nothing in it. */
const STRANGER = `
<defs><linearGradient id="stranger-cloth" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a5058"/><stop offset=".4" stop-color="#2a262c"/><stop offset="1" stop-color="#100e13"/></linearGradient></defs>
<path d="M-60 74 C-58 22 -42 2 -28 -6 C-34 -46 -16 -64 0 -64 C18 -64 34 -46 28 -6 C42 2 58 22 60 74 Z" fill="url(#stranger-cloth)" stroke="#0a080b" stroke-width="2"/>
<path d="M0 -50 C16 -50 22 -32 18 -14 C12 0 -12 0 -18 -14 C-22 -32 -16 -50 0 -50 Z" fill="#060507"/>
<path d="M28 -6 C34 -46 18 -64 0 -64 M29 -5 C44 4 57 24 59 62" fill="none" stroke="#c9a45c" stroke-width="1.500" stroke-opacity=".6"/>
<path d="M-24 -4 C-12 10 12 10 24 -4 M-10 14 C-14 34 -12 52 -16 72 M12 14 C16 34 14 52 18 72" fill="none" stroke="#0a080b" stroke-width="1.800"/>`;

/** A keeper by name, or a wanderer by id. */
export const figureArt = (who: string): string => `<svg class="figure" viewBox="-70 -70 140 145" aria-hidden="true">${figureOf(who) ?? STRANGER}</svg>`;
