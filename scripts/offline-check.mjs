// Proves the built game installs, boots with the server gone, goes down into areas it has never shown, and picks up a new deploy.
// Usage: pnpm check:offline
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { loadModules, makeSaves, Player } from './lib/game.mjs';
import { writeWorker } from './pwa/precache.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
// The same sub-path as GitHub Pages, so a URL that is not relative fails here too.
const base = '/darkBobble/';
const outDir = await mkdtemp(join(tmpdir(), 'vigil-offline-'));

let server;
let browser;

async function serve(port) {
  server = await preview({
    root,
    base,
    logLevel: 'warn',
    build: { outDir },
    preview: { host: '127.0.0.1', port: port ?? 4190, strictPort: port !== undefined, open: false },
  });
  return new URL(server.resolvedUrls.local[0]);
}

async function stopServing() {
  const closing = server;
  server = undefined;
  await closing?.close();
}

const pass = (message) => console.log(`  ok  ${message}`);

/** Collects everything that would mean a broken boot. `take()` returns what was seen and starts afresh. */
function watchErrors(page) {
  let seen = [];
  page.on('pageerror', (error) => seen.push(`pageerror: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && seen.push(`console: ${message.text()}`));
  page.on('requestfailed', (request) => seen.push(`failed: ${request.url()} ${request.failure()?.errorText}`));
  page.on('response', (response) => response.status() >= 400 && seen.push(`${response.status()}: ${response.url()}`));
  return () => {
    const taken = seen;
    seen = [];
    return taken;
  };
}

const pageState = () => ({
  title: document.title,
  canvas: document.querySelector('canvas#game') !== null,
  controlled: navigator.serviceWorker.controller !== null,
  revision: document.documentElement.dataset.revision ?? 'first',
  // transferSize is 0 for anything that did not come over the network.
  scripts: performance
    .getEntriesByType('resource')
    .filter((entry) => new URL(entry.name).pathname.endsWith('.js') && entry.initiatorType !== 'other')
    .map((entry) => ({ url: entry.name, viaWorker: entry.workerStart > 0 })),
});

async function assertBooted(page, takeErrors, revision) {
  await page.waitForTimeout(500);
  const state = await page.evaluate(pageState);
  assert.deepEqual(takeErrors(), [], 'the page booted with errors');
  assert.equal(state.title, 'Ashen Vigil');
  assert.ok(state.canvas, 'the game canvas is missing');
  assert.ok(state.controlled, 'the service worker does not control the page');
  assert.equal(state.revision, revision);
  assert.ok(state.scripts.length > 0, 'no script was loaded');
  assert.ok(state.scripts.every((script) => script.viaWorker), `not served by the worker: ${JSON.stringify(state.scripts)}`);
}

async function checkManifest(page, url) {
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifestUrl = new URL(href, url);
  const response = await page.request.get(manifestUrl.href);
  assert.equal(response.status(), 200, 'manifest did not load');
  const manifest = await response.json();
  assert.equal(new URL(manifest.start_url, manifestUrl).href, url.href);
  assert.equal(new URL(manifest.scope, manifestUrl).href, url.href);
  pass(`manifest "${manifest.name}", start and scope at ${url.pathname}`);

  const touch = page.locator('link[rel=apple-touch-icon]');
  const icons = [
    ...manifest.icons.map((icon) => ({ url: new URL(icon.src, manifestUrl).href, size: parseInt(icon.sizes, 10) })),
    { url: new URL(await touch.getAttribute('href'), url).href, size: 180 },
    { url: new URL(await page.locator('link[rel=icon]').getAttribute('href'), url).href },
  ];
  for (const icon of icons) {
    const width = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image.naturalWidth;
    }, icon.url);
    if (icon.size) assert.equal(width, icon.size, `${icon.url} is ${width}px wide`);
    pass(`icon ${new URL(icon.url).pathname}${icon.size ? ` ${width}px` : ''}`);
  }

  const cdp = await page.context().newCDPSession(page);
  const { errors } = await cdp.send('Page.getAppManifest');
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Playwright contexts are incognito, which Chrome reports as not installable. Nothing else may be wrong.
  const real = installabilityErrors.filter((error) => error.errorId !== 'in-incognito');
  assert.deepEqual([...errors, ...real], [], 'Chrome would not install this');
  await cdp.detach();
  pass('Chrome finds nothing against installing it');
}

/** With the server gone: down from the Chapel into the next area and a chamber there, and then a save in each of the others. */
async function goBelow(page, takeErrors, game) {
  const saves = makeSaves(game);
  const player = new Player(page, game, page.viewportSize());
  const boss = game.AREAS.chapel.nodes.find((n) => n.kind === 'boss');
  const [below, ...deeper] = game.areasInOrder().slice(1);
  const cameByWorker = async (id) => {
    const { scripts } = await page.evaluate(pageState);
    const chunk = scripts.find(({ url }) => new URL(url).pathname.includes(`/assets/${id}-`));
    assert.ok(chunk?.viaWorker, `${id} is not a chunk that came from the worker: ${JSON.stringify(scripts)}`);
  };

  await player.replaceSave(saves.at(boss.id, 'bell-rope', { slain: [boss.boss], cleared: game.AREAS.chapel.nodes.filter(game.hasChamber).map((n) => n.id) }));
  await player.tap('continue');
  await player.on('map');
  await player.tap('go');
  await player.on('lantern');
  assert.equal((await player.save()).area, below.id);
  await cameByWorker(below.id);
  const first = below.nodes.find(game.hasChamber);
  await player.replaceSave(saves.begin(saves.inArea(below.id, first.id)));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await player.ready();
  assert.ok((await player.save()).battle.turn > 0, 'no shot was taken');
  pass(`offline, down to ${below.name} and a shot in ${first.name}`);

  for (const { id, start, name } of deeper) {
    await player.replaceSave(saves.inArea(id, start));
    await player.tap('continue');
    await player.on('map');
    await cameByWorker(id);
    pass(`offline, a save in ${name}`);
  }

  // The Deepwell, from the head of it, and as far down as every floor draws on two areas.
  const past = saves.pastTheChandler({ lit: 40 });
  await player.replaceSave(past);
  await player.tap('continue');
  await player.on('map');
  await player.tap('well-head');
  await player.tap('go');
  await player.on('well');
  await cameByWorker('well-flow');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('onward');
  await player.on('floor');
  await player.tap('go');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await player.ready();
  pass('offline, down the Deepwell and a shot on floor 41');

  await page.reload();
  await player.on('title');
  await player.tap('options');
  await player.tap('backup');
  await page.locator('[data-id=text]').waitFor();
  await cameByWorker('options');
  pass('offline, the options and a backup');
  assert.deepEqual(takeErrors(), [], 'an area had errors offline');
}

async function run() {
  await build({ root, logLevel: 'warn', build: { outDir, emptyOutDir: true } });
  const url = await serve();
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const takeErrors = watchErrors(page);

  await page.goto(url.href);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15_000 });
  assert.deepEqual(takeErrors(), [], 'the first load had errors');
  pass('first load, worker in control');
  await checkManifest(page, url);
  takeErrors();

  await context.setOffline(true);
  await stopServing();
  await assert.rejects(fetch(url), 'the server is still up, so this would prove nothing');
  await page.reload();
  await assertBooted(page, takeErrors, 'first');
  await page.goto(`${url.href}?source=homescreen`);
  await assertBooted(page, takeErrors, 'first');
  pass('boots offline with the server stopped');

  const { modules, close } = await loadModules();
  try {
    await goBelow(page, takeErrors, modules);
  } finally {
    await close();
  }

  // Chrome looks for a new worker by itself shortly after each navigation. Let that fail while still
  // offline, so that below only the page becoming visible can find the update.
  await page.waitForTimeout(3000);
  takeErrors();

  // A new deploy: one file changes, and with it the worker.
  const indexPath = join(outDir, 'index.html');
  await writeFile(indexPath, (await readFile(indexPath, 'utf8')).replace('<html', '<html data-revision="second"'));
  writeWorker(outDir);
  await serve(Number(url.port));
  await context.setOffline(false);
  await page.evaluate(async () => {
    await caches.open('some-other-game-v1');
    window.updateReady = new Promise((resolve) => window.addEventListener('vigil:update-ready', resolve, { once: true }));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.evaluate(() =>
    Promise.race([
      window.updateReady.then((event) => void (window.applyUpdate = event.detail.applyUpdate)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('no vigil:update-ready within 15 s')), 15_000)),
    ]),
  );
  await page.reload();
  await assertBooted(page, takeErrors, 'first');
  pass('a new deploy is announced and waits its turn');

  // Still waiting after that reload, so a fresh page must announce it again without a visibility change.
  await page.addInitScript(() => {
    window.addEventListener('vigil:update-ready', (event) => (window.applyUpdate = event.detail.applyUpdate));
  });
  await page.reload();
  await page.waitForFunction(() => window.applyUpdate, null, { timeout: 15_000 });
  // What the title fetches ahead would be cut short by the reload, and be taken for a failure.
  await page.waitForLoadState('networkidle');
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => window.applyUpdate())]);
  await assertBooted(page, takeErrors, 'second');
  const cacheNames = await page.evaluate(() => caches.keys());
  assert.equal(cacheNames.filter((name) => name.startsWith('ashen-vigil-')).length, 1, `old caches remain: ${cacheNames}`);
  assert.ok(cacheNames.includes('some-other-game-v1'), "another game's cache was deleted");
  pass('applyUpdate() switches to it and clears only our old cache');
}

try {
  await run();
  console.log('offline check passed');
} catch (error) {
  console.error('offline check FAILED\n', error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopServing();
  await rm(outDir, { recursive: true, force: true });
}
