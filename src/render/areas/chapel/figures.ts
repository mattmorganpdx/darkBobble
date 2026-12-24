// The people of the Chapel, as SVG markup in a box of -70 -70 140 145.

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

/** Ibbot, at the end of a pew: small under a large hood, a slate on the knee, and chalk. */
const IBBOT = `
<defs>
  <linearGradient id="ibbot-cloth" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#7f8a86"/><stop offset=".32" stop-color="#39403f"/><stop offset="1" stop-color="#121416"/></linearGradient>
  <linearGradient id="ibbot-pew" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a3c22"/><stop offset="1" stop-color="#1a110b"/></linearGradient>
  <radialGradient id="ibbot-dim"><stop offset="0" stop-color="#b9d4cf" stop-opacity=".4"/><stop offset="1" stop-color="#6d8f8a" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="-30" cy="-30" r="52" fill="url(#ibbot-dim)"/>
<path d="M-70 6 H70 V24 H-70 Z" fill="url(#ibbot-pew)" stroke="#0d0805" stroke-width="2"/><path d="M-70 8 H70" stroke="#c98a4a" stroke-opacity=".45"/>
<path d="M-46 76 C-48 34 -40 14 -24 4 C-36 -26 -22 -52 2 -52 C24 -52 32 -28 22 2 C38 12 46 34 46 76 Z" fill="url(#ibbot-cloth)" stroke="#0a0b0c" stroke-width="2"/>
<path d="M-4 -40 C10 -42 17 -28 14 -12 C10 0 -12 2 -18 -8 C-22 -22 -16 -38 -4 -40 Z" fill="#070809"/>
<path d="M-12 -20 C-9 -28 1 -29 5 -22 C7 -14 4 -6 -3 -5 C-9 -6 -13 -12 -12 -20 Z" fill="#8f8a78" opacity=".8"/>
<path d="M-10 -19 H-5 M0 -19 H4" stroke="#141312" stroke-width="2"/><path d="M-6 -9.500 H0" stroke="#3a322b" stroke-width="1.500"/>
<path d="M-24 4 C-36 -26 -22 -52 2 -52 M-25 5 C-39 15 -47 34 -45 70" fill="none" stroke="#c4d6d1" stroke-width="1.600" stroke-opacity=".7"/>
<path d="M-18 12 C-20 30 -16 44 -20 58 M16 10 C20 22 18 30 22 40" fill="none" stroke="#0a0b0c" stroke-width="1.800"/>
<g transform="translate(4 44) rotate(-9)"><path d="M-32 -20 H30 V20 H-32 Z" fill="#6b4a2a" stroke="#0d0805" stroke-width="2"/><path d="M-27 -15 H25 V15 H-27 Z" fill="#14181a"/>
<path d="M-22 -10 V-1 M-18.500 -10 V-1 M-15 -10 V-1 M-11.500 -10 V-1 M-24.500 -2.500 L-9 -8.500 M-3 -10 V-1 M0.500 -10 V-1 M4 -10 V-1 M7.500 -10 V-1 M-5.500 -2.500 L10 -8.500 M-22 3 V12 M-18.500 3 V12 M-15 3 V12 M-11.500 3 V12" stroke="#dfe8e4" stroke-width="1.300" stroke-linecap="round"/></g>
<path d="M22 34 C30 26 42 28 42 36 C42 44 32 48 24 44 Z" fill="#8f8a78" stroke="#0a0b0c" stroke-width="1.500"/><path d="M25 42 L14 50" stroke="#f2f4ee" stroke-width="3.400" stroke-linecap="round"/>`;

export const figures = { 'Osk the Pew-Opener': OSK, 'Marl, Who Mends': MARL, ibbot: IBBOT };
