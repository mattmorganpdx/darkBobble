// The game's rules, bundled into one file that every worker loads: far quicker to play than module by module.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

/** Builds it, and gives back its URL to `import`. It is gone again when the process ends. */
export async function bundleSim() {
  const { output } = await build({
    root: fileURLToPath(new URL('../..', import.meta.url)),
    configFile: false,
    logLevel: 'error',
    build: { ssr: fileURLToPath(new URL('./sim.ts', import.meta.url)), write: false, minify: false, copyPublicDir: false },
  });
  const dir = mkdtempSync(join(tmpdir(), 'ashen-vigil-balance-'));
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'sim.mjs');
  writeFileSync(file, output[0].code);
  return pathToFileURL(file).href;
}
