// Line art for the screens, as SVG markup. Colours follow `src/render/palette.ts`; the parts that move are named by
// class and moved in ui.css.
import type { AreaNode } from '../world/types';

export const FLAME = 'M0 -30 C3 -17 15 -9 13 6 C12 16 6 21 0 21 C-6 21 -12 16 -13 6 C-14 -4 -4 -12 0 -30 Z';

/** Long enough to run off the top of any screen it hangs in. */
const CHAIN = Array.from({ length: 30 }, (_, i) => `<ellipse cx="0" cy="${-102 - i * 13}" rx="${i % 2 ? 4 : 2}" ry="8"/>`).join('');

/** A hanging lantern. `lit` puts a flame in it. */
export function lanternArt(lit: boolean): string {
  return `
<div class="lamp ${lit ? 'lit' : 'out'}" aria-hidden="true">
  <i class="halo"></i>
  <svg viewBox="-100 -150 200 320">
    <defs>
      <linearGradient id="brass" x1="0" x2="1"><stop offset="0" stop-color="#3a2912"/><stop offset=".22" stop-color="#a98645"/><stop offset=".45" stop-color="#f0d596"/><stop offset=".62" stop-color="#b08a46"/><stop offset="1" stop-color="#33230f"/></linearGradient>
      <linearGradient id="pane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lit ? '#5b2c0c' : '#14171f'}" stop-opacity=".88"/><stop offset=".62" stop-color="${lit ? '#c2681a' : '#1b202b'}" stop-opacity=".72"/><stop offset="1" stop-color="${lit ? '#f2a640' : '#11131a'}" stop-opacity=".78"/></linearGradient>
      <radialGradient id="fire" cx=".5" cy=".72" r=".7"><stop offset="0" stop-color="#fffbe6"/><stop offset=".4" stop-color="#ffd77a"/><stop offset=".78" stop-color="#ff9226"/><stop offset="1" stop-color="#d8480e"/></radialGradient>
    </defs>
    <g fill="none" stroke="#7a5f30" stroke-width="2.4">
      ${CHAIN}
      <circle cx="0" cy="-84" r="11" stroke="url(#brass)" stroke-width="4"/>
    </g>
    <path d="M-8 -73 H8 L12 -62 C34 -57 46 -44 50 -28 H-50 C-46 -44 -34 -57 -12 -62 Z" fill="url(#brass)" stroke="#120c06"/>
    <path d="M-34 -42 C-28 -50 -20 -54 -10 -56 M34 -42 C28 -50 20 -54 10 -56" fill="none" stroke="#2b1d0b" stroke-width="1.4"/>
    <path d="M-44 -26 L-52 92 H52 L44 -26 Z" fill="#0a0809"/>
    <path d="M-44 -26 L-52 92 H52 L44 -26 Z" fill="url(#pane)"/>
    ${
      lit
        ? `<g transform="translate(0 52)"><g class="flame"><path d="${FLAME}" fill="url(#fire)" transform="scale(1.75)"/><path d="${FLAME}" fill="#fffdf0" opacity=".8" transform="translate(0 14) scale(.8)"/></g></g>`
        : '<path d="M0 88 V70 q3 -4 1 -8" fill="none" stroke="#565049" stroke-width="2.4"/>'
    }
    <path d="M-7 92 L-4 84 H4 L7 92 Z" fill="#2b2018"/>
    <path d="M-38 -14 L-44 80" stroke="#fff" stroke-opacity="${lit ? 0.2 : 0.08}" stroke-width="3" fill="none"/>
    <g fill="none" stroke="url(#brass)" stroke-width="5"><path d="M-46 -26 L-54 92"/><path d="M46 -26 L54 92"/></g>
    <g fill="none" stroke="#6b5127" stroke-width="2.6"><path d="M-16 -26 L-19 92 M16 -26 L19 92"/><path d="M-17 -26 Q0 -2 17 -26 M-45 -26 Q-30 -4 -17 -26 M45 -26 Q30 -4 17 -26"/></g>
    <path d="M-56 -32 H56 V-23 H-56 Z M-62 90 H62 V101 H-62 Z" fill="url(#brass)" stroke="#120c06"/>
    <path d="M-54 101 H54 L38 118 H-38 Z M-12 118 H12 L0 140 Z" fill="url(#brass)" stroke="#120c06"/>
    <path d="M0 -25 l5 5 -5 5 -5 -5 Z M0 90.500 l5 5 -5 5 -5 -5 Z" fill="#1a1208"/>
  </svg>
</div>`;
}

/** A small flame: where you stand, or, pale, where you fell. */
export const flameArt = (kind: 'you' | 'remnant'): string => `
<span class="wisp ${kind}" aria-hidden="true"><i></i><svg viewBox="-20 -34 40 60"><g class="flame"><path d="${FLAME}" fill="${kind === 'you' ? '#ff8f2a' : '#7fb8dd'}"/><path d="${FLAME}" fill="${kind === 'you' ? '#fff0b8' : '#f2fbff'}" transform="translate(0 8) scale(.55)"/></g></svg></span>`;

/** Drawn in a box from -24 to 24, in the current colour. */
const ICONS: Record<AreaNode['kind'], string> = {
  lantern: `<path class="pane" d="M-8 -7 L-10 11 H10 L8 -7 Z"/><path d="M-8 -7 L-10 11 H10 L8 -7 Z M-11 -7 H11 M-13 11 H13 M-10 -7 C-9 -13 -5 -15 0 -15 C5 -15 9 -13 10 -7 M0 -15 V-18 M-8 15 H8"/><circle cx="0" cy="-20.500" r="2.500"/><path class="spark" d="M0 -5 C1 -1 5 1 4 5 C3 9 -3 9 -4 5 C-5 1 -1 0 0 -5 Z"/>`,
  chamber: `<path class="back" d="M0 -21 L21 0 L0 21 L-21 0 Z"/><path d="M0 -21 L21 0 L0 21 L-21 0 Z"/><circle class="orb" cx="-5" cy="-3.500" r="4.600"/><circle class="orb" cx="5" cy="-3.500" r="4.600"/><circle class="orb" cx="0" cy="5" r="4.600"/>`,
  elite: `<path class="back" d="M0 -23 L23 0 L0 23 L-23 0 Z"/><path d="M0 -23 L23 0 L0 23 L-23 0 Z M0 -18.500 L18.500 0 L0 18.500 L-18.500 0 Z"/><path class="solid" d="M0 -11 C7 -10 9 -4 9 2 C9 6 6 7 5 11 H-5 C-6 7 -9 6 -9 2 C-9 -4 -7 -10 0 -11 Z"/><path class="eyes" d="M-6 1 L-1.500 3 L-5 5 Z M6 1 L1.500 3 L5 5 Z"/>`,
  treasure: `<path class="back" d="M0 -21 L21 0 L0 21 L-21 0 Z"/><path d="M0 -21 L21 0 L0 21 L-21 0 Z"/><path class="solid" d="M-10 -1 C-10 -9 10 -9 10 -1 Z M-10 1 H10 V9 H-10 Z"/><path class="eyes" d="M-2 -2 H2 V4 H-2 Z"/>`,
  merchant: `<path class="back" d="M-15 -6 H15 L18 17 H-18 Z"/><path d="M-15 -6 H15 L18 17 H-18 Z M-9 -6 C-9 -18 9 -18 9 -6"/><path class="solid" d="M0 -1 L5 5 L0 11 L-5 5 Z"/>`,
  smith: `<path class="back" d="M-20 -8 H18 C16 0 8 1 7 5 V11 H13 V17 H-11 V11 H-5 V5 C-12 4 -19 0 -20 -8 Z"/><path d="M-20 -8 H18 C16 0 8 1 7 5 V11 H13 V17 H-11 V11 H-5 V5 C-12 4 -19 0 -20 -8 Z"/>`,
  wanderer: `<path class="back" d="M0 -21 C12 -19 13 -6 16 17 H-16 C-13 -6 -12 -19 0 -21 Z"/><path d="M0 -21 C12 -19 13 -6 16 17 H-16 C-13 -6 -12 -19 0 -21 Z"/><path class="solid" d="M0 -14 C7 -13 7 -3 4 1 C2 3 -2 3 -4 1 C-7 -3 -7 -13 0 -14 Z"/><path d="M-6 6 C-7 10 -7 13 -8 17 M6 6 C7 10 7 13 8 17"/>`,
  well: `<path class="back" d="M-17 -2 H17 V14 C17 19 -17 19 -17 14 Z"/><path d="M-17 -2 V14 C-17 19 17 19 17 14 V-2 M-14 -4 V-20 M14 -4 V-20 M-18 -20 H18 M-17 7 C-17 11 17 11 17 7"/><ellipse class="solid" cx="0" cy="-2" rx="17" ry="5"/><path class="rope" d="M0 -20 V-1"/>`,
  oaths: `<path class="back" d="M-20 -13 C-13 -16 -6 -15 0 -10 C6 -15 13 -16 20 -13 V13 C13 10 6 11 0 16 C-6 11 -13 10 -20 13 Z"/><path d="M-20 -13 C-13 -16 -6 -15 0 -10 C6 -15 13 -16 20 -13 V13 C13 10 6 11 0 16 C-6 11 -13 10 -20 13 Z M0 -10 V16 M-15 -7 C-11 -8 -8 -8 -5 -6 M-15 -1 C-11 -2 -8 -2 -5 0 M-15 5 C-11 4 -8 4 -5 6"/><path class="solid" d="M10 -6 L14.500 0 L10 6 L5.500 0 Z"/>`,
  boss: `<path class="back" d="M-24 30 V-6 C-24 -20 -10 -30 0 -36 C10 -30 24 -20 24 -6 V30 Z"/><path d="M-24 30 V-6 C-24 -20 -10 -30 0 -36 C10 -30 24 -20 24 -6 V30 Z M-19 30 V-5 C-19 -16 -8 -25 0 -30 C8 -25 19 -16 19 -5 V30 M-19 0 H19 M-19 17 H19"/><path class="seam" d="M0 -29 V30"/><g class="seal"><circle cx="0" cy="8" r="8"/><path d="M-5 8 C-2 4 2 4 5 8 C2 12 -2 12 -5 8 Z"/><circle class="eyes" cx="0" cy="8" r="1.700"/></g>`,
};

/** `own` is an area's drawing, in place of the usual one. */
export function iconArt(kind: AreaNode['kind'], own?: string): string {
  const box = kind === 'boss' ? '-28 -40 56 74' : '-26 -26 52 52';
  return `<svg class="icon" viewBox="${box}" aria-hidden="true">${own ?? ICONS[kind]}</svg>`;
}

export const PHIAL = `<svg class="glyph phial" viewBox="-13 -16 26 30" aria-hidden="true"><path class="oil" d="M-9.500 1 H9.500 C10 7 6 11 0 11 C-6 11 -10 7 -9.500 1 Z"/><path d="M-3 -12 V-5 C-12 0 -10 12 0 12 C10 12 12 0 3 -5 V-12 Z M-4.500 -13.500 H4.500"/></svg>`;
export const MOTE = `<svg class="glyph mote" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0 -8 L8 0 L0 8 L-8 0 Z"/></svg>`;
export const PAUSE = `<svg class="glyph" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-4 -7 V7 M4 -7 V7"/></svg>`;
export const MENU = `<svg class="glyph" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-8 -5.500 H8 M-8 0 H8 M-8 5.500 H8"/></svg>`;
