// Screenshot of the built game at phone size: node scripts/shot.mjs [out.png] [--shots N] [--seed N]
// Uses software rendering only. Run `vite build` first (`pnpm shot` does).
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const { values, positionals } = parseArgs({
  // pnpm passes a `--` through to the script.
  args: process.argv.slice(2).filter((a) => a !== '--'),
  allowPositionals: true,
  options: { shots: { type: 'string', default: '0' }, seed: { type: 'string', default: '1' } },
});
const out = positionals[0] ?? 'shot.png';
const SCREEN = { width: 390, height: 844 };

const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
let browser;
const errors = [];
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: SCREEN, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => errors.push(e));
  await page.goto(`${server.resolvedUrls.local[0]}?seed=${values.seed}`);
  const ready = () => page.waitForSelector('#ui[data-busy="false"]', { state: 'attached', timeout: 15000 });
  const phase = () => page.getAttribute('#ui', 'data-phase');
  await ready();

  for (let i = 0; i < Number(values.shots) && (await phase()) === 'playing'; i++) {
    // Sweep the finger across the clot, a different spot each time.
    const x = SCREEN.width * (0.12 + 0.76 * ((i * 0.618) % 1));
    await page.mouse.move(SCREEN.width / 2, 560);
    await page.mouse.down();
    await page.mouse.move(x, 330, { steps: 4 });
    await page.mouse.up();
    await ready();
  }

  // Finish mid-aim, so the guide is in the picture.
  if ((await phase()) === 'playing') await page.mouse.move(SCREEN.width * 0.68, 420, { steps: 4 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: out });
  console.log(`${out}: ${values.shots} shots, ${await phase()}`);
} finally {
  await browser?.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors);
  process.exit(1);
}
