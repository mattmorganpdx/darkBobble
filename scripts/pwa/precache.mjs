import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

export const WORKER_FILE = 'sw.js';

const template = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');

/** Whether a built file belongs in the offline cache. The worker must never cache itself. */
export function isPrecached(path) {
  return path !== WORKER_FILE && !path.endsWith('.map') && !path.split('/').some((part) => part.startsWith('.'));
}

/**
 * The precache list, sorted so the same files always give the same worker.
 * @param {Iterable<[path: string, content: string | Uint8Array]>} files paths relative to the site root, `/` separated
 * @returns {[url: string, integrity: string][]}
 */
export function precacheList(files) {
  return [...files]
    .filter(([path]) => isPrecached(path))
    .map(([path, content]) => [
      path.split('/').map(encodeURIComponent).join('/'),
      `sha256-${createHash('sha256').update(content).digest('base64')}`,
    ])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** A short version that changes when any file, any name or the worker's own code does. */
export function versionOf(list) {
  return createHash('sha256').update(template).update(JSON.stringify(list)).digest('hex').slice(0, 12);
}

export function workerSource(list) {
  return template
    .replace('__VERSION__', () => versionOf(list))
    .replace('__FILES__', () => JSON.stringify(list, null, 2));
}

/** Write the service worker for everything currently in `dir`. */
export function writeWorker(dir) {
  const paths = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(dir, sep).length));
  const list = precacheList(paths.map((path) => [path.split(sep).join('/'), readFileSync(join(dir, path))]));
  writeFileSync(join(dir, WORKER_FILE), workerSource(list));
  return list;
}
