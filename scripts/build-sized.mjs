// Builds the game into dist/, prints how large its JavaScript is, and fails if what loads before the title is over budget.
// Usage: pnpm size
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { BUDGET, sortChunks } from './lib/sizes.mjs';

const { output } = await build({ logLevel: 'warn' });
const { initial, later } = sortChunks(output.filter((file) => file.type === 'chunk'));

const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`.padStart(9);
const raw = (chunk) => Buffer.byteLength(chunk.code);
const row = (name, chunks) => console.log(`${name.padEnd(12)}${kB(chunks.reduce((sum, c) => sum + raw(c), 0))}${kB(chunks.reduce((sum, c) => sum + gzipSync(c.code).length, 0))} gzip`);

row('at first', initial);
for (const chunk of later.toSorted((a, b) => raw(b) - raw(a))) row(chunk.name, [chunk]);
row('in all', [...initial, ...later]);

const size = initial.reduce((sum, c) => sum + raw(c), 0);
if (size > BUDGET) {
  console.error(`The JavaScript that loads before the title is ${kB(size).trim()}. The budget is ${kB(BUDGET).trim()} (GDD §8).`);
  process.exitCode = 1;
} else console.log(`${kB(BUDGET - size).trim()} of the budget left before the title`);
