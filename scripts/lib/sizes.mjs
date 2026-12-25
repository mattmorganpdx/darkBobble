/** What must arrive before the title can be shown, in bytes of JavaScript, uncompressed (GDD §8). */
export const BUDGET = 400_000;

/**
 * Sorts a build's chunks into what the page loads at once and what it asks for later.
 * @template {{ fileName: string, isEntry: boolean, imports: string[] }} Chunk
 * @param {Chunk[]} chunks
 * @returns {{ initial: Chunk[], later: Chunk[] }}
 */
export function sortChunks(chunks) {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const initial = new Set(chunks.filter((chunk) => chunk.isEntry));
  // A set gives what is added to it while it is gone through. `imports` leaves out what is imported with `import()`.
  for (const { imports } of initial) for (const name of imports) if (byName.has(name)) initial.add(byName.get(name));
  return { initial: [...initial], later: chunks.filter((chunk) => !initial.has(chunk)) };
}
