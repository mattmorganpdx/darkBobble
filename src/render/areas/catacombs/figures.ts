// The people of the Catacombs, as SVG markup in a box of -70 -70 140 145.

/** Pell, in the hatch: a cap, a long face, and a sheet over both arms. */
const PELL = `
<defs>
  <linearGradient id="pell-linen" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f3e7c6"/><stop offset=".45" stop-color="#a3937080"/><stop offset=".45" stop-color="#a39370"/><stop offset="1" stop-color="#4a4032"/></linearGradient>
  <linearGradient id="pell-gown" x1="1" x2="0"><stop offset="0" stop-color="#6d5a3c"/><stop offset=".4" stop-color="#352c22"/><stop offset="1" stop-color="#14110f"/></linearGradient>
  <radialGradient id="pell-lamp"><stop offset="0" stop-color="#ffd98a" stop-opacity=".8"/><stop offset="1" stop-color="#e09a3a" stop-opacity="0"/></radialGradient>
</defs>
<path d="M-62 75 V-34 C-54 -78 54 -78 62 -34 V75" fill="#0b0908" stroke="#6b5d45" stroke-width="7"/>
<circle cx="40" cy="-26" r="44" fill="url(#pell-lamp)"/>
<path d="M-44 75 C-46 26 -34 4 -15 -4 H15 C34 4 46 26 44 75 Z" fill="url(#pell-gown)" stroke="#0a0807" stroke-width="2"/>
<path d="M-14 -34 C-14 -54 14 -54 14 -34 C15 -18 9 2 0 2 C-9 2 -15 -18 -14 -34 Z" fill="#a08c69" stroke="#0a0807" stroke-width="2"/>
<path d="M-18 -30 C-24 -62 24 -62 18 -30 C10 -42 -10 -42 -18 -30 Z M-18 -31 C-22 -20 -20 -10 -17 -4 M18 -31 C22 -20 20 -10 17 -4" fill="url(#pell-linen)" stroke="#0a0807" stroke-width="1.800"/>
<path d="M-9 -26 H-3 M3 -26 H9 M-4 -9 H4 M0 -24 L-2 -15 H1" stroke="#1c140e" stroke-width="1.800"/>
<path d="M19 -30 C24 -14 38 4 42 40" stroke="#ffd98a" stroke-opacity=".6" stroke-width="1.600" fill="none"/>
<path d="M-52 34 C-30 24 30 24 52 34 L48 52 C28 44 -28 44 -48 52 Z" fill="url(#pell-linen)" stroke="#0a0807" stroke-width="2"/>
<path d="M-34 44 L-31 72 C-12 66 12 66 31 72 L34 44 C12 39 -12 39 -34 44 Z" fill="#d8c9a0" stroke="#0a0807" stroke-width="2"/>
<path d="M-22 44 L-20 67 M-6 41 V66 M10 41 L11 67 M24 43 L22 68" stroke="#6d5e44" stroke-width="1.400"/>
<path d="M-42 28 C-34 22 -24 26 -24 34 C-28 42 -40 42 -44 36 Z M42 28 C34 22 24 26 24 34 C28 42 40 42 44 36 Z" fill="#a08c69" stroke="#0a0807" stroke-width="1.600"/>
<path d="M-70 68 H70 V78 H-70 Z" fill="#6b5d45" stroke="#0a0807" stroke-width="2"/>
<path d="M48 68 V52 H58 V68 Z" fill="#d9bd78" stroke="#0a0807"/><g class="flame"><path d="M53 36 C55 42 58 45 57 49 C56 52 50 52 49 49 C48 45 51 42 53 36 Z" fill="#ffd77a"/></g>`;

export const figures = { 'Pell, Who Folds': PELL };
