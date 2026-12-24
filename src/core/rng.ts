// Seeded randomness for the sim. The state is one 32-bit integer, so it lives in saved state as a number.

/** Advances a mulberry32 state. Returns the next state and a float in [0, 1). */
export function next(state: number): { state: number; value: number } {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { state: s, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** A generator over a holder of the state, so the sim can write `rng.int(6)` and the state stays in the saved object. */
export function rngOf(holder: { rng: number }) {
  const float = (): number => {
    const r = next(holder.rng);
    holder.rng = r.state;
    return r.value;
  };
  return {
    float,
    /** Integer in [0, n). */
    int: (n: number): number => Math.floor(float() * n),
    chance: (p: number): boolean => float() < p,
    pick: <T>(items: readonly T[]): T => items[Math.floor(float() * items.length)],
  };
}

/** A seed from a string, for chambers that must be the same each visit. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h | 0;
}
