import { expect, it } from 'vitest';
import { sortChunks } from './sizes.mjs';

const chunk = (fileName, imports = [], isEntry = false) => ({ fileName, imports, isEntry });
const names = (chunks) => chunks.map((c) => c.fileName);

it('counts what the entry imports, however far down, and not what is asked for later', () => {
  const { initial, later } = sortChunks([chunk('throne.js', ['index.js', 'kit.js']), chunk('index.js', ['a.js'], true), chunk('kit.js'), chunk('a.js', ['b.js', 'index.js']), chunk('b.js')]);
  expect(names(initial)).toEqual(['index.js', 'a.js', 'b.js']);
  expect(names(later)).toEqual(['throne.js', 'kit.js']);
});
