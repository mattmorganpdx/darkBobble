import type { Humour } from '../sim/types';

export interface Glass {
  /** Brightest part of the inner light. */
  core: string;
  /** The humour itself. */
  glow: string;
  /** The glass near its edge. */
  deep: string;
  sigil: string;
}

export const GLASS: Record<Humour | 'wild', Glass> = {
  ember: { core: '#ff8a4a', glow: '#dc2f16', deep: '#3b0906', sigil: '#ffe0b8' },
  tide: { core: '#5fb2ff', glow: '#1d5fd6', deep: '#071a44', sigil: '#dcf0ff' },
  moss: { core: '#8ed65c', glow: '#2f8a34', deep: '#082710', sigil: '#eaffd2' },
  gilt: { core: '#ffd964', glow: '#c98a12', deep: '#372204', sigil: '#fff6cf' },
  dusk: { core: '#c78cff', glow: '#7630cc', deep: '#1d0a3c', sigil: '#f1dfff' },
  bone: { core: '#fffaf0', glow: '#a8a294', deep: '#2c2a26', sigil: '#ffffff' },
  wild: { core: '#ffffff', glow: '#8fa6b8', deep: '#1b2030', sigil: '#ffffff' },
};

export const INK = {
  night: '#0b0a0d',
  gold: '#c9a45c',
  goldBright: '#f0d596',
  goldDark: '#5d4522',
  bone: '#d8cfc0',
  ash: '#8a8174',
  blood: '#a3201a',
  bloodDark: '#3e0b0a',
};

export const SERIF = "Georgia, 'Noto Serif', 'Times New Roman', serif";

/** `#rrggbb` with an alpha. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
