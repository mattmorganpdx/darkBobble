// Pictures of scripted combat scenes (src/render/demo/combat.ts), each frozen so many seconds in:
//   node scripts/shot-combat.mjs DIR strike@0.45 boss@0.1 ... [--size 390x844]
//   node scripts/shot-combat.mjs DIR --gear      what docs/screens has of rites, items and slings
// Software rendering only. The scenes are dev only, so this runs the dev server and needs no build.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  allowPositionals: true,
  options: { size: { type: 'string', default: '390x844' }, gear: { type: 'boolean', default: false } },
});
const GEAR = [
  'gear', 'tip', 'leaving', 'choose-tide@0.3', 'choose-foe@0.3', 'aim-shatter', 'aim-needle', 'aim-twin', 'aim-lob', 'aim-pitch',
  'unbind@0.62', 'lamplight@0.25', 'lance@0.26', 'stillness@1', 'ward-broken@0.9', 'burst@0.42', 'charm@0.5',
];
const [dir, ...named] = positionals;
const scenes = values.gear ? [...named, ...GEAR] : named;
if (!dir || scenes.length === 0) throw new Error('Usage: node scripts/shot-combat.mjs DIR scene@seconds ...');
const [width, height] = values.size.split('x').map(Number);

await mkdir(dir, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
let browser;
const errors = [];
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => errors.push(e));
  for (const spec of scenes) {
    const [scene, at = '0'] = spec.split('@');
    const query = new URLSearchParams({ demo: 'combat', scene, at });
    await page.goto(`${server.resolvedUrls.local[0]}?${query}`);
    await page.waitForSelector('#ui[data-busy="false"]', { state: 'attached', timeout: 60_000 });
    const out = join(dir, `combat-${scene}${values.size === '390x844' ? '' : `-${values.size}`}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
    console.log(out);
  }
} finally {
  await browser?.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors);
  process.exit(1);
}
