// The people of the Throne, as SVG markup in a box of -70 -70 140 145.

/** Wend, behind the counter: small, upright, among more coats than there were ever people. */
const WEND = `
<defs>
  <linearGradient id="wend-coat" x1="0" x2="1"><stop offset="0" stop-color="#4b5663"/><stop offset=".5" stop-color="#20252c"/><stop offset="1" stop-color="#0d0f12"/></linearGradient>
  <linearGradient id="wend-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6a7480"/><stop offset=".2" stop-color="#2a2f37"/><stop offset="1" stop-color="#0c0e11"/></linearGradient>
  <radialGradient id="wend-cold"><stop offset="0" stop-color="#d9ebff" stop-opacity=".5"/><stop offset="1" stop-color="#8fa9c4" stop-opacity="0"/></radialGradient>
</defs>
<path d="M-70 -58 H70" stroke="#77828e" stroke-width="3"/>
${[-62, -46, 38, 56].map((x, i) => `<path d="M${x} -58 V-52 C${x - 12} -48 ${x - 14} -40 ${x - 15} ${30 + i * 4} H${x + 15} C${x + 14} -40 ${x + 12} -48 ${x} -52" fill="url(#wend-coat)" stroke="#07080a" stroke-width="1.500"/><circle cx="${x + 4}" cy="-30" r="4" fill="#c3d0dc"/>`).join('')}
<circle cx="-4" cy="-26" r="46" fill="url(#wend-cold)"/>
<path d="M-32 60 C-34 26 -26 6 -10 0 H12 C28 6 36 26 34 60 Z" fill="#2c323a" stroke="#07080a" stroke-width="2"/>
<path d="M-9 0 L1 22 L11 0 Z" fill="#d6dee6"/><path d="M1 8 V58" stroke="#07080a" stroke-width="1.500"/>
<path d="M1 26 h.1 M1 36 h.1 M1 46 h.1" stroke="#c3d0dc" stroke-width="3.500" stroke-linecap="round"/>
<path d="M-15 -26 C-15 -46 17 -46 17 -26 C17 -10 9 1 1 1 C-7 1 -15 -10 -15 -26 Z" fill="#a9b0b4" stroke="#07080a" stroke-width="1.800"/>
<path d="M-17 -24 C-22 -50 24 -50 19 -24 C15 -38 -9 -40 -17 -24 Z" fill="#59646f" stroke="#07080a" stroke-width="1.500"/>
<path d="M-10 -22 H-3 M5 -22 H12" stroke="#14171c" stroke-width="2.600"/><path d="M1 -20 L-1 -13 H2 M-4 -7 H6" fill="none" stroke="#4a4f55" stroke-width="1.500"/>
<path d="M-70 40 H70 V75 H-70 Z" fill="url(#wend-wood)" stroke="#07080a" stroke-width="2"/><path d="M-70 41.500 H70" stroke="#dcecff" stroke-opacity=".45"/>
<path d="M-26 40 C-26 30 -10 30 -10 40 Z" fill="#c3d0dc" stroke="#07080a"/><path d="M-18 31 V27" stroke="#c3d0dc" stroke-width="2.500"/>
<path d="M14 26 L34 22 L37 36 L17 40 Z" fill="#e8eef3" stroke="#07080a"/><path d="M20 33 V28 M24 32 L27 27 L30 31" fill="none" stroke="#343b45" stroke-width="1.600"/>`;

export const figures = { 'Wend, Who Has the Coats': WEND };
