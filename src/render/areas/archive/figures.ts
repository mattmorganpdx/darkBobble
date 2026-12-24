// The people of the Archive, as SVG markup in a box of -70 -70 140 145. Ibbot was painted for the Chapel.

/** Wenna, at the desk: a high bun with a pencil through it, a green shade, and the stamp. */
const WENNA = `
<defs>
  <linearGradient id="wenna-cloth" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5f8f78"/><stop offset=".35" stop-color="#22382f"/><stop offset="1" stop-color="#0b1210"/></linearGradient>
  <linearGradient id="wenna-face" x1="1" x2="0"><stop offset="0" stop-color="#d9cfa6"/><stop offset=".5" stop-color="#8d9078"/><stop offset="1" stop-color="#2f3a34"/></linearGradient>
  <linearGradient id="wenna-desk" x1="1" x2="0"><stop offset="0" stop-color="#8a6632"/><stop offset=".5" stop-color="#44311a"/><stop offset="1" stop-color="#17110a"/></linearGradient>
  <radialGradient id="wenna-lamp"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".8"/><stop offset=".35" stop-color="#d8b45e" stop-opacity=".25"/><stop offset="1" stop-color="#5a8a5e" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="46" cy="2" r="60" fill="url(#wenna-lamp)"/>
<path d="M-54 76 C-54 26 -42 8 -20 0 L-8 -8 H10 L20 0 C40 8 48 28 50 76 Z" fill="url(#wenna-cloth)" stroke="#070b0a" stroke-width="2"/>
<path d="M-15 -4 L0 18 L15 -4 L9 -14 H-9 Z" fill="#d8cfaa" stroke="#070b0a" stroke-width="1.500"/><path d="M0 18 V40" stroke="#070b0a" stroke-width="1.600"/>
<path d="M-17 -36 C-17 -56 19 -56 19 -36 C20 -20 12 -6 1 -5 C-10 -6 -17 -20 -17 -36 Z" fill="url(#wenna-face)" stroke="#070b0a" stroke-width="2"/>
<path d="M-19 -30 C-24 -58 24 -60 21 -32 C16 -46 4 -49 -4 -46 C-12 -44 -17 -40 -19 -30 Z M-10 -53 C-14 -70 14 -72 12 -54 Z" fill="#26302c" stroke="#070b0a" stroke-width="1.500"/><path d="M-18 -66 L20 -56" stroke="#d8ab58" stroke-width="2.600"/>
<path d="M-13 -31 H-2 V-24 H-13 Z M4 -31 H15 V-24 H4 Z M-2 -29 H4" fill="#0a100e" stroke="#d8ab58" stroke-width="1.500"/><path d="M-10 -27.500 H-5 M7 -27.500 H12" stroke="#ffe9b0" stroke-width="1.500"/>
<path d="M-4 -13 H6" stroke="#2c2c22" stroke-width="1.500"/><path d="M20 0 C40 8 48 28 50 66" fill="none" stroke="#c9e8c8" stroke-width="1.600" stroke-opacity=".7"/>
<path d="M-70 46 H70 V80 H-70 Z" fill="url(#wenna-desk)" stroke="#0a0805" stroke-width="2"/><path d="M-70 47 H70" stroke="#e8c57a" stroke-opacity=".6"/>
<path d="M-36 44 L-30 34 H10 L16 44 Z" fill="#d8cfaa" stroke="#070b0a" stroke-width="1.500"/><path d="M-10 34 V44 M-28 37 H-14 M-29 40 H-14 M-6 37 H8 M-6 40 H9" stroke="#3a3a2a"/>
<path d="M14 26 C22 20 32 24 31 32 C26 38 16 38 13 33 Z" fill="#b9b492" stroke="#070b0a" stroke-width="1.500"/><path d="M18 20 H27 V34 H31 V40 H14 V34 H18 Z" fill="#7d4a26" stroke="#0a0805" stroke-width="1.500"/><path d="M14 41 H31" stroke="#c23a24" stroke-width="2"/>
<path d="M52 46 V14 M42 46 H62" stroke="#c9a45c" stroke-width="3.500"/><path d="M36 16 C38 4 46 0 52 0 C58 0 66 4 68 16 Z" fill="#2f7a5c" stroke="#070b0a" stroke-width="2"/><path d="M37 16 H67" stroke="#ffe9b0" stroke-width="2.500"/>`;

export const figures = { 'Wenna, Under-Librarian': WENNA };
