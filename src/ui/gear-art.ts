// Icons for gear, goods and origins, and the two who trade in them, as SVG markup in the manner of ./art.ts.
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

/** Osk, behind the box: a hood, a lamp, and the slot in the lid. */
const OSK = `
<defs>
  <linearGradient id="osk-cloth" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6b4a2c"/><stop offset=".35" stop-color="#33262a"/><stop offset="1" stop-color="#131015"/></linearGradient>
  <linearGradient id="osk-wood" x1="1" x2="0"><stop offset="0" stop-color="#8a5a2c"/><stop offset=".5" stop-color="#4a2e18"/><stop offset="1" stop-color="#1d120b"/></linearGradient>
  <radialGradient id="osk-lamp"><stop offset="0" stop-color="#ffce7a" stop-opacity=".85"/><stop offset=".3" stop-color="#ff9a3c" stop-opacity=".3"/><stop offset="1" stop-color="#ff7a1c" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="56" cy="-12" r="58" fill="url(#osk-lamp)"/>
<path d="M-58 70 C-56 20 -40 2 -26 -6 C-30 -44 -14 -62 4 -62 C24 -62 34 -42 30 -8 C46 2 56 22 58 70 Z" fill="url(#osk-cloth)" stroke="#0a080b" stroke-width="2"/>
<path d="M2 -48 C16 -48 21 -32 19 -14 C15 -2 -9 -2 -14 -14 C-17 -32 -10 -48 2 -48 Z" fill="#060507"/>
<path d="M8 -36 C15 -32 16 -20 13 -11 C10 -8 5 -9 4 -13 C6 -18 3 -20 5 -24 C6 -28 5 -33 8 -36 Z" fill="#7d5a3c" opacity=".75"/>
<circle cx="8.500" cy="-26" r="1.700" fill="#ffdf9e"/><circle cx="-4" cy="-26" r="1.300" fill="#c98a4a"/>
<path d="M30 -8 C33 -40 24 -60 6 -62 M31 -7 C46 3 55 24 57 60" fill="none" stroke="#e2a55c" stroke-width="1.600" stroke-opacity=".75"/>
<path d="M-24 -4 C-14 8 16 9 29 -5 M-34 14 C-30 30 -32 44 -36 60 M14 10 C18 24 16 34 18 40" fill="none" stroke="#0a080b" stroke-width="1.800"/>
<g transform="translate(56 -14)"><path d="M0 -34 V-20 M-9 -14 H9 L12 14 H-12 Z M-10 -14 C-8 -21 8 -21 10 -14" fill="#5a2c0c" stroke="#c9a45c" stroke-width="2"/><g class="flame"><path d="M0 -9 C2 -3 8 1 6.500 7 C5 12 -5 12 -6.500 7 C-8 1 -2 -3 0 -9 Z" fill="#ffd77a"/></g><path d="M-14 14 H14" stroke="#c9a45c" stroke-width="3"/></g>
<path d="M-50 40 H50 V80 H-50 Z" fill="url(#osk-wood)" stroke="#0d0805" stroke-width="2"/><path d="M-54 34 H54 V44 H-54 Z" fill="#6d4420" stroke="#0d0805" stroke-width="2"/>
<path d="M-12 39 H12" stroke="#0a0604" stroke-width="3.400"/><path d="M-50 45 H50" stroke="#e2a55c" stroke-opacity=".4"/><path d="M-36 34 V80 M36 34 V80" stroke="#b08a46" stroke-width="4"/>
<path d="M-32 30 C-26 24 -16 26 -14 33 C-20 36 -30 36 -32 30 Z M30 30 C24 24 15 26 13 33 C19 36 28 36 30 30 Z" fill="#3a2a26" stroke="#0a080b" stroke-width="1.500"/>`;

/** Marl, at a forge with no fire in it: broad, bareheaded, a hammer across the anvil. */
const MARL = `
<defs>
  <linearGradient id="marl-skin" x1="0" x2="1"><stop offset="0" stop-color="#8fb0c4"/><stop offset=".3" stop-color="#3d4a56"/><stop offset="1" stop-color="#14161b"/></linearGradient>
  <linearGradient id="marl-hide" x1="0" x2="1"><stop offset="0" stop-color="#5d5148"/><stop offset=".4" stop-color="#2d2623"/><stop offset="1" stop-color="#121013"/></linearGradient>
  <linearGradient id="marl-iron" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7f8c98"/><stop offset=".25" stop-color="#39404a"/><stop offset="1" stop-color="#0f1115"/></linearGradient>
  <radialGradient id="marl-cold"><stop offset="0" stop-color="#9fd0ea" stop-opacity=".5"/><stop offset="1" stop-color="#4a86a8" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="-36" cy="-22" r="50" fill="url(#marl-cold)"/>
<path d="M-66 74 C-66 24 -56 0 -34 -8 C-20 -12 20 -12 34 -8 C56 0 66 24 66 74 Z" fill="url(#marl-hide)" stroke="#08090b" stroke-width="2"/>
<path d="M-19 -40 C-19 -62 19 -62 19 -40 C20 -24 14 -8 0 -8 C-14 -8 -20 -24 -19 -40 Z" fill="url(#marl-skin)" stroke="#08090b" stroke-width="2"/>
<path d="M-19 -38 C-20 -64 20 -64 20 -38 C14 -50 -10 -52 -19 -38 Z" fill="#1c1a1e"/>
<path d="M-15 -34 H-3 M3 -34 H15" stroke="#0a0b0e" stroke-width="3"/><circle cx="-8" cy="-31" r="1.500" fill="#d9f1ff"/><circle cx="8" cy="-31" r="1.200" fill="#7fa0b2"/>
<path d="M-14 -24 C-10 -14 -4 -20 0 -20 C4 -20 10 -14 14 -24 C16 -6 8 2 0 3 C-8 2 -16 -6 -14 -24 Z" fill="#25262b" stroke="#08090b"/>
<path d="M-26 -9 L-20 40 H20 L26 -9" fill="#3b2a20" stroke="#0a080b" stroke-width="1.800"/><path d="M-26 -9 L-20 40" stroke="#a98a6a" stroke-opacity=".6" stroke-width="1.500"/>
<path d="M-65 60 C-64 24 -55 2 -34 -7" fill="none" stroke="#a9d3e6" stroke-width="1.700" stroke-opacity=".7"/>
<path d="M-58 44 H46 C42 56 24 57 20 62 V68 H32 V80 H-32 V68 H-20 V62 C-32 58 -52 58 -58 44 Z" fill="url(#marl-iron)" stroke="#08090b" stroke-width="2"/><path d="M-57 45 H45" stroke="#d5ecf8" stroke-opacity=".6"/>
<g transform="translate(20 32) rotate(-16)"><path d="M-58 -3 H8 V3 H-58 Z" fill="#5b3d22" stroke="#0a0806"/><path d="M-6 -11 H16 V11 H-6 Z" fill="url(#marl-iron)" stroke="#08090b" stroke-width="1.600"/></g>
<path d="M-40 25 C-34 18 -18 20 -18 30 C-18 40 -36 42 -41 36 Z" fill="#4d5d69" stroke="#08090b" stroke-width="1.500"/>
<path d="M-30 45 L-24 37 L-19 45 Z M-16 45 L-12 39 L-8 45 Z" fill="#a9d3e6" stroke="#e9f7ff" stroke-width=".8"/>`;

export const figureArt = (kind: 'merchant' | 'smith'): string => `<svg class="figure ${kind}" viewBox="-70 -70 140 145" aria-hidden="true">${kind === 'merchant' ? OSK : MARL}</svg>`;
