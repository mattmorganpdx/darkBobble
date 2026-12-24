// The people of the Foundry, as SVG markup in a box of -70 -70 140 145.

/** Corm, beside a balance with the same thing on it as always. */
const CORM = `
<defs>
  <linearGradient id="corm-coat" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8a5532"/><stop offset=".35" stop-color="#3a2820"/><stop offset="1" stop-color="#120e0f"/></linearGradient>
  <linearGradient id="corm-brass" x1="0" x2="1"><stop offset="0" stop-color="#4a3414"/><stop offset=".4" stop-color="#d6ab62"/><stop offset="1" stop-color="#3a2810"/></linearGradient>
  <radialGradient id="corm-fire"><stop offset="0" stop-color="#ff8a36" stop-opacity=".55"/><stop offset="1" stop-color="#c23a0c" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="50" cy="24" r="62" fill="url(#corm-fire)"/>
<path d="M-68 76 C-68 34 -58 10 -38 2 C-32 -4 0 -4 8 2 C28 10 36 34 36 76 Z" fill="url(#corm-coat)" stroke="#0a080b" stroke-width="2"/>
<path d="M-34 -30 C-34 -50 4 -50 4 -30 C5 -12 -2 4 -15 4 C-28 4 -35 -12 -34 -30 Z" fill="#a37a5a" stroke="#0a080b" stroke-width="2"/>
<path d="M-40 -32 C-38 -60 8 -60 10 -32 C-4 -38 -26 -38 -40 -32 Z" fill="#2b2523" stroke="#0a080b" stroke-width="1.500"/>
<path d="M4 -30 C5 -12 -2 4 -15 4 C-6 -6 -2 -18 -4 -34 Z" fill="#e39a5e" opacity=".5"/>
<circle cx="-23" cy="-23" r="6" fill="#120d0d" stroke="#c9a45c" stroke-width="1.800"/><circle cx="-6" cy="-23" r="6" fill="#120d0d" stroke="#c9a45c" stroke-width="1.800"/><path d="M-17 -23 H-12 M-20 -7 C-16 -9 -12 -9 -9 -7" stroke="#3a2418" stroke-width="1.800" fill="none"/><path d="M-5 -26 L-2 -22 M-22 -26 L-19 -22" stroke="#ffcf8a" stroke-width="1.500"/>
<path d="M-34 4 L-16 26 L4 4" fill="#1b1516" stroke="#0a080b" stroke-width="1.800"/>
<path d="M8 2 C27 10 35 34 35 72" fill="none" stroke="#ff9a50" stroke-width="1.600" stroke-opacity=".7"/>
<g stroke="#0a080b" stroke-width="1.500"><path d="M31 -40 H37 V62 H31 Z M16 62 H52 V69 H16 Z" fill="url(#corm-brass)"/><path d="M4 -22 L64 -44 L65 -40 L5 -18 Z" fill="url(#corm-brass)"/><circle cx="34" cy="-32" r="5" fill="#d6ab62"/></g>
<path d="M5 -20 L-9 22 M5 -20 L19 22 M64 -42 L51 2 M64 -42 L69 2" fill="none" stroke="#a98645" stroke-width="1"/>
<path d="M-12 22 H22 C20 32 -10 32 -12 22 Z M48 2 H70 V8 C64 12 52 10 48 2 Z" fill="url(#corm-brass)" stroke="#0a080b" stroke-width="1.500"/>
<path d="M-6 22 L-2 12 L6 9 L14 14 L16 22 Z" fill="#5d9080" stroke="#0a080b" stroke-width="1.500"/><path d="M-1 13 L6 10" stroke="#b9e6d6" stroke-opacity=".7"/>
<path d="M-50 38 C-40 32 -14 30 -8 34 C-4 40 -10 46 -18 46 L-48 54 Z" fill="#4a3024" stroke="#0a080b" stroke-width="1.800"/>`;

/** Hessa, with an ear to a bell and one hand up for quiet. */
const HESSA = `
<defs>
  <linearGradient id="hessa-cloth" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#5f8a7e"/><stop offset=".35" stop-color="#2a3a38"/><stop offset="1" stop-color="#0f1214"/></linearGradient>
  <linearGradient id="hessa-bell" x1="0" x2="1"><stop offset="0" stop-color="#22170f"/><stop offset=".3" stop-color="#c1935a"/><stop offset=".6" stop-color="#5f4527"/><stop offset="1" stop-color="#140e0b"/></linearGradient>
  <radialGradient id="hessa-ring"><stop offset="0" stop-color="#8fd8c0" stop-opacity=".35"/><stop offset="1" stop-color="#3f7f70" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="34" cy="6" r="60" fill="url(#hessa-ring)"/>
<path d="M-62 76 C-62 36 -50 12 -30 4 C-20 0 4 2 12 10 C24 24 28 48 28 76 Z" fill="url(#hessa-cloth)" stroke="#08090b" stroke-width="2"/>
<g transform="rotate(9 -8 -20)"><path d="M-26 -26 C-26 -46 10 -46 10 -26 C10 -8 4 6 -8 6 C-20 6 -26 -8 -26 -26 Z" fill="#c09a7c" stroke="#08090b" stroke-width="2"/>
<path d="M-29 -20 C-34 -54 14 -58 13 -28 C6 -40 -14 -40 -20 -30 C-22 -24 -24 -20 -29 -20 Z" fill="#8d8a84" stroke="#08090b" stroke-width="1.500"/><path d="M-26 -40 C-40 -44 -44 -28 -34 -24 C-30 -26 -28 -32 -26 -40 Z" fill="#6d6a66" stroke="#08090b" stroke-width="1.500"/>
<path d="M-18 -19 C-15 -16 -11 -16 -9 -19 M-2 -19 C0 -16 4 -16 6 -19 M-10 -5 H-3" fill="none" stroke="#2a1c16" stroke-width="1.700" stroke-linecap="round"/></g>
<path d="M44 -52 V-70 M36 -48 C36 -58 52 -58 52 -48" fill="none" stroke="#7d5e33" stroke-width="4"/>
<path d="M8 44 C22 30 18 4 22 -22 C24 -44 34 -48 44 -48 C54 -48 64 -44 66 -22 C68 4 66 30 80 44 C62 53 26 53 8 44 Z" fill="url(#hessa-bell)" stroke="#08090b" stroke-width="2"/>
<path d="M20 -8 C34 -3 54 -3 68 -8 M18 18 C34 24 54 24 70 18 M13 37 C32 45 56 45 75 37" fill="none" stroke="#e0b672" stroke-width="1.600" stroke-opacity=".7"/>
<path d="M27 -36 V-12 M32 -3 V12 M58 -3 V14 M62 -30 V-10" stroke="#6fc0a6" stroke-width="2.600" stroke-opacity=".5"/>
<path d="M-60 72 C-61 38 -50 13 -31 5" fill="none" stroke="#a5e0cd" stroke-width="1.600" stroke-opacity=".6"/>
<path d="M-52 62 C-60 40 -62 22 -56 2 L-44 2 C-46 22 -42 38 -34 50 Z" fill="#2a3a38" stroke="#08090b" stroke-width="1.800"/>
<path d="M-58 4 C-60 -6 -58 -12 -55 -13 L-54 -30 C-54 -34 -49 -34 -49 -30 L-48 -14 C-44 -14 -41 -8 -42 4 C-46 8 -54 8 -58 4 Z" fill="#c09a7c" stroke="#08090b" stroke-width="1.500"/>
<path d="M-12 52 C0 44 16 42 22 48 C24 54 18 60 8 60 Z" fill="#c09a7c" stroke="#08090b" stroke-width="1.500"/><path d="M12 54 L46 62" stroke="#8b949c" stroke-width="4" stroke-linecap="round"/>`;

export const figures = { 'Corm at the Scale': CORM, 'Hessa, Who Tunes': HESSA };
