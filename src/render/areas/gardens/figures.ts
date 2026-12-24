// The people of the Moth Gardens, as SVG markup in a box of -70 -70 140 145.

/** Fenner, at a bench of empty pots: a canvas hat, round glasses, and a pencil over a very small label. */
const FENNER = `
<defs>
  <linearGradient id="fenner-coat" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8d86a0"/><stop offset=".4" stop-color="#463f58"/><stop offset="1" stop-color="#15121c"/></linearGradient>
  <linearGradient id="fenner-hat" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9d0b4"/><stop offset=".5" stop-color="#8b8068"/><stop offset="1" stop-color="#35303a"/></linearGradient>
  <linearGradient id="fenner-clay" x1="1" x2="0"><stop offset="0" stop-color="#c07a54"/><stop offset=".5" stop-color="#6e3f34"/><stop offset="1" stop-color="#241618"/></linearGradient>
  <radialGradient id="fenner-far"><stop offset="0" stop-color="#c9a8f0" stop-opacity=".5"/><stop offset="1" stop-color="#7a55b0" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="44" cy="-26" r="56" fill="url(#fenner-far)"/>
<path d="M-50 76 C-52 30 -40 8 -18 0 L18 0 C40 8 52 30 50 76 Z" fill="url(#fenner-coat)" stroke="#0b0910" stroke-width="2"/>
<path d="M-15 2 L0 24 L15 2 M0 24 V60 M-34 22 C-36 34 -34 44 -36 52" fill="none" stroke="#0b0910" stroke-width="1.800"/>
<path d="M-18 -34 C-19 -10 -12 6 0 6 C12 6 19 -10 18 -34 Z" fill="#a88f86" stroke="#0b0910" stroke-width="1.600"/><path d="M-18 -30 C-18 -10 -12 5 0 6 C-6 -6 -8 -20 -8 -32 Z" fill="#3a2c38" opacity=".7"/>
<circle cx="-7.500" cy="-19" r="6.500" fill="#1a1524"/><circle cx="8" cy="-19" r="6.500" fill="#1a1524"/><path d="M-1 -19 H1.500 M-14 -20 L-18 -22 M14.500 -20 L18 -22" stroke="#d9c68c" stroke-width="1.500"/><g fill="none" stroke="#d9c68c" stroke-width="1.500"><circle cx="-7.500" cy="-19" r="6.500"/><circle cx="8" cy="-19" r="6.500"/></g>
<path d="M-10 -21 L-6 -23 M5.500 -21 L10 -23.500" stroke="#e8d4ff" stroke-width="1.800" stroke-linecap="round"/><path d="M-5 -3 C-1 -4.500 3 -4.500 6 -3.500" fill="none" stroke="#2a1c26" stroke-width="1.500"/>
<path d="M-44 -30 C-30 -40 -20 -40 -19 -42 C-19 -58 -10 -64 1 -64 C13 -64 20 -57 20 -42 C22 -40 32 -39 45 -28 C22 -34 -22 -36 -44 -30 Z" fill="url(#fenner-hat)" stroke="#0b0910" stroke-width="2"/><path d="M-19 -43 C-8 -39 10 -39 20 -43" fill="none" stroke="#4b2f58" stroke-width="4"/>
<path d="M22 -52 q6 -7 11 -1 q-3 7 -11 5 q-8 1 -10 -5 q5 -5 10 1" fill="#e6dcd6" stroke="#0b0910" stroke-width=".8"/>
<path d="M-70 50 H70 V80 H-70 Z" fill="#2a1f28" stroke="#0b0910" stroke-width="2"/><path d="M-70 51.500 H70" stroke="#a98fc0" stroke-opacity=".6"/>
<g stroke="#0b0910" stroke-width="1.600"><path d="M-62 30 H-38 L-42 50 H-58 Z M-64 24 H-36 V31 H-64 Z M40 32 H62 L58 50 H44 Z M38 26 H64 V33 H38 Z" fill="url(#fenner-clay)"/><path d="M-53 24 V4 H-46 V24 Z M49 26 V10 H55 V26 Z M-8 30 L10 26 L12 33 L-6 38 Z" fill="#e4dcc2"/></g>
<path d="M-51 8 V18 M-48 8 V15 M51 13 V21 M-4 33.500 L4 31.500" stroke="#3a2c38" stroke-width="1"/>
<path d="M-34 40 C-24 32 -14 32 -6 34 C-8 42 -18 46 -32 48 Z M34 42 C28 32 20 29 13 31 C12 38 20 45 32 48 Z" fill="#8f7a76" stroke="#0b0910" stroke-width="1.500"/><path d="M8 31 L24 10" stroke="#c9a45c" stroke-width="3"/><path d="M8 31 L9.500 29" stroke="#1a1524" stroke-width="3"/>`;

export const figures = { 'Fenner, Who Labels': FENNER };
