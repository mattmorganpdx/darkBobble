import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { precacheList, versionOf, workerSource, writeWorker } from './precache.mjs';

const files = [
  ['index.html', '<!doctype html>'],
  ['assets/index-abc.js', 'boot()'],
  ['manifest.webmanifest', '{}'],
];

describe('precacheList', () => {
  it('sorts, so build order does not matter', () => {
    const list = precacheList(files);
    expect(list.map(([url]) => url)).toEqual(['assets/index-abc.js', 'index.html', 'manifest.webmanifest']);
    expect(precacheList([...files].reverse())).toEqual(list);
  });

  it('gives relative URLs with subresource integrity', () => {
    expect(precacheList([['a b.txt', 'abc']])).toEqual([
      ['a%20b.txt', 'sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0='],
    ]);
  });

  it('leaves out the worker, source maps and dotfiles', () => {
    const extra = [['sw.js', ''], ['assets/index-abc.js.map', ''], ['.nojekyll', ''], ['.vite/manifest.json', '']];
    expect(precacheList([...files, ...extra])).toEqual(precacheList(files));
  });
});

describe('versionOf', () => {
  const version = versionOf(precacheList(files));

  it('is stable for the same files', () => {
    expect(versionOf(precacheList([...files].reverse()))).toBe(version);
  });

  it('changes when content, a name or the set of files changes', () => {
    const [index, ...rest] = files;
    const variants = [
      [['index.html', '<!doctype html> '], ...rest],
      [['home.html', index[1]], ...rest],
      rest,
    ];
    const versions = variants.map((v) => versionOf(precacheList(v)));
    expect(new Set([version, ...versions]).size).toBe(4);
  });
});

describe('worker', () => {
  it('fills in the template with valid script', () => {
    const list = precacheList(files);
    const source = workerSource(list);
    expect(source).not.toMatch(/__[A-Z]+__/);
    expect(source).toContain(`const VERSION = '${versionOf(list)}'`);
    expect(() => new Function(source)).not.toThrow();
  });

  it('lists nested files and ignores a worker left by an earlier build', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vigil-precache-'));
    try {
      mkdirSync(join(dir, 'assets'));
      for (const [path, content] of files) writeFileSync(join(dir, path), content);
      const first = writeWorker(dir);
      const source = readFileSync(join(dir, 'sw.js'), 'utf8');
      expect(first).toEqual(precacheList(files));
      expect(writeWorker(dir)).toEqual(first);
      expect(readFileSync(join(dir, 'sw.js'), 'utf8')).toBe(source);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
