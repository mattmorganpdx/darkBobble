// How fast the built game is, in headless Chrome with its processor held back. Software rendering only, never the GPU, so a
// frame's own time says more of this machine than of a phone: the script in a frame, what it leaves for the collector and
// what it asks of the canvas are what carry over. Run `vite build` first (`pnpm perf` does).
//   node scripts/perf.mjs [frames] [start] [heap] [idle]     all four unless some are named
//     --only "fog bank,map"   some of the moments (scripts/perf/moments.mjs)      --runs 3      --slow 4,6
//     --size 360x640,390x844  screens, at three device pixels to one      --dist DIR    another build
//     --against DIR           an older build, for a before and after: the two take turns, so whatever else the machine does is shared
//     --quality high|low|auto     how finely the field is drawn (src/render/quality.ts); high unless told
//     --json FILE             what was measured, beside the tables
//   node scripts/perf.mjs pictures DIR [--dist DIR]      each moment at fixed times, the same for every build
//   node scripts/perf.mjs compare DIR DIR                how far two sets of those are apart
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { loadModules, makeSaves, Player } from './lib/game.mjs';
import { moments } from './perf/moments.mjs';
import { probe, stopClock } from './perf/probe.mjs';
import { serve } from './perf/serve.mjs';

const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    runs: { type: 'string', default: '3' },
    slow: { type: 'string', default: '4,6' },
    size: { type: 'string', default: '360x640,390x844' },
    scale: { type: 'string', default: '3' },
    dist: { type: 'string', default: 'dist' },
    against: { type: 'string' },
    chambers: { type: 'string', default: '30' },
    turns: { type: 'string', default: '200' },
    quality: { type: 'string', default: 'high' },
    json: { type: 'string' },
  },
});
const runs = Number(values.runs);
const scale = Number(values.scale);
const throttles = values.slow.split(',').map(Number);
const sizes = values.size.split(',').map((s) => ({ width: Number(s.split('x')[0]), height: Number(s.split('x')[1]) }));

const sorted = (list) => [...list].sort((a, b) => a - b);
const at = (list, share) => sorted(list)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? NaN;
const median = (list) => at(list, 0.5);
const n1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');
/** The middle of several runs, and how far they spread. */
const spread = (list, digits = 1) => (list.length > 1 ? `${median(list).toFixed(digits)} (${Math.min(...list).toFixed(digits)} to ${Math.max(...list).toFixed(digits)})` : (list[0] ?? NaN).toFixed(digits));
function table(head, rows) {
  console.log(`\n| ${head.join(' | ')} |\n|${head.map((_, i) => (i ? '---:' : '---')).join('|')}|`);
  for (const row of rows) console.log(`| ${row.join(' | ')} |`);
}

const found = {};
const SAVE_KEY = 'ashen-vigil:save';
const OPTIONS_KEY = 'ashen-vigil:options';
/** What Chrome's own tools call Fast 3G. */
const FAST_3G = { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1000 * 1000 * 0.9) / 8, uploadThroughput: (750 * 1000 * 0.9) / 8 };

/** A page at a saved state, on the title. */
async function openPage(tools, { screen, save, init = [], before }) {
  const context = await tools.browser.newContext({ viewport: screen, deviceScaleFactor: scale, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  const player = new Player(page, tools.game, screen);
  for (const [run, arg] of init) await page.addInitScript(run, arg);
  await page.addInitScript(([key, text]) => text && !localStorage.getItem(key) && localStorage.setItem(key, text), [SAVE_KEY, save && JSON.stringify(save)]);
  await page.addInitScript(([key, text]) => localStorage.setItem(key, text), [OPTIONS_KEY, JSON.stringify({ quality: values.quality })]);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await before?.(page, cdp);
  await page.goto(tools.url);
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
  return { player, page, cdp, metrics, slow: (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate }), close: () => context.close() };
}

const record = (page) => page.evaluate(() => {
  const { __perf: p } = window;
  p.frames = [];
  p.long = [];
  p.on = true;
});
const recorded = (page) => page.evaluate(() => {
  const { __perf: p } = window;
  p.on = false;
  return { frames: p.frames, long: p.long };
});

/** Seconds of processor the browser's drawing process has used. It draws in software here, and this counts all it does, whatever else the machine is at. */
async function drawingTime(browser) {
  const cdp = await browser.newBrowserCDPSession();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  await cdp.detach();
  return processInfo.find((p) => p.type === 'GPU')?.cpuTime ?? NaN;
}

/** Measures while `during` goes on. */
async function watch(tools, p, during) {
  const [drawn, before] = [await drawingTime(tools.browser), await p.metrics()];
  await record(p.page);
  await during();
  const seen = await recorded(p.page);
  const [drawnAfter, after] = [await drawingTime(tools.browser), await p.metrics()];
  const each = 1000 / seen.frames.length;
  return { ...sum(seen), main: (after.TaskDuration - before.TaskDuration) * each, drawing: (drawnAfter - drawn) * each };
}

/** What a stretch of frames comes to. */
function sum({ frames, long }) {
  // The first follows whatever was before it.
  const gaps = frames.slice(1).map((f, i) => f.began - frames[i].began);
  const script = frames.map((f) => f.script);
  const of = (key) => frames.map((f) => f[key]);
  return {
    median: median(gaps), p95: at(gaps, 0.95), worst: Math.max(...gaps),
    script: median(script), script95: at(script, 0.95), scriptWorst: Math.max(...script),
    long: long.length, longest: Math.max(0, ...long.map((l) => l.ms)),
    calls: median(of('calls')), callsMost: Math.max(...of('calls')), gradients: median(of('gradients')), texts: median(of('texts')), pixels: median(of('pixels')) / 1e6,
    heap: median(of('heap').filter((h) => h >= 0)) / 1000,
  };
}

/** Plays one moment, and gives back what each part of it came to. */
async function play(tools, moment, { screen, rate, mode }) {
  const p = await openPage(tools, { screen, save: moment.save, init: [[probe, { mode }]] });
  const { page, player } = p;
  const parts = {};
  try {
    await player.on('title');
    await player.tap('continue');
    await player.on(moment.on);
    for (const step of moment.steps ?? []) await step(player);
    if (moment.tap) {
      await page.waitForTimeout(500);
      await p.slow(rate);
      await page.waitForTimeout(300);
      const before = await p.metrics();
      await record(page);
      await page.evaluate((id) => document.querySelector(`#ui [data-id="${id}"]`).click(), moment.tap);
      await page.waitForTimeout(1500);
      const { long } = await recorded(page);
      const after = await p.metrics();
      const ms = (name) => (after[name] - before[name]) * 1000;
      parts.tap = { longest: Math.max(0, ...long.map((l) => l.ms)), long: long.length, script: ms('ScriptDuration'), layout: ms('LayoutDuration') + ms('RecalcStyleDuration'), task: ms('TaskDuration'), layouts: after.LayoutCount - before.LayoutCount };
    } else {
      // Longer than a play would wait: other work on the machine may slow it to a crawl.
      await page.waitForSelector('#ui[data-busy="false"]', { state: 'attached', timeout: 240_000 });
      const { width } = screen;
      const layout = player.layout(moment.save.battle);
      const target = moment.worth ? (await player.bestShot(moment.worth)).point : { x: width * 0.3, y: layout.vigilY - layout.unit * 3 };
      await page.mouse.move(width / 2, target.y + 40);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 3 });
      await p.slow(rate);
      await page.waitForTimeout(700);
      parts.aim = await watch(tools, p, () => page.waitForTimeout(2000));
      if (moment.worth) {
        parts.shot = await watch(tools, p, async () => {
          await page.mouse.up();
          await page.waitForTimeout(200);
          await page.waitForSelector('#ui[data-busy="false"]', { state: 'attached', timeout: 240_000 });
        });
      }
    }
    if (player.errors.length > 0) throw new Error(player.errors.join('\n'));
  } finally {
    await p.close();
  }
  return parts;
}

const over = (list, key) => list.map((r) => r[key]);

async function frames(tools, known) {
  const rows = [];
  const taps = [];
  const asked = [];
  const builds = tools.against ? [['before ', { ...tools, url: tools.against }], ['after ', tools]] : [['', tools]];
  for (const screen of sizes) {
    const name = `${screen.width}x${screen.height}`;
    for (const [title, moment] of known) {
      if (!moment.tap) {
        for (const [build, its] of builds) {
          const counted = await play(its, moment, { screen, rate: 1, mode: 'count' });
          const weighed = await play(its, moment, { screen, rate: 1, mode: 'heap' });
          for (const [part, r] of Object.entries(counted)) {
            r.heap = weighed[part].heap;
            asked.push([`${title}, ${part}`, `${build}${name}`, r.calls, r.callsMost, r.gradients, r.texts, n1(r.pixels), n1(r.heap)]);
            (found.canvas ??= {})[`${title}, ${part}, ${build}${name}`] = r;
          }
        }
      }
      for (const rate of throttles) {
        const times = new Map(builds.map(([build]) => [build, []]));
        for (let i = 0; i < runs; i++) for (const [build, its] of builds) times.get(build).push(await play(its, moment, { screen, rate, mode: 'time' }));
        for (const part of Object.keys(times.get(builds[0][0])[0])) {
          for (const [build] of builds) {
            const all = times.get(build).map((t) => t[part]);
            (found.frames ??= {})[`${title}, ${part}, ${build}${name}, ${rate}x`] = all;
            if (part === 'tap') taps.push([title, `${build}${name}`, `${rate}x`, spread(over(all, 'longest'), 0), spread(over(all, 'script'), 0), spread(over(all, 'layout'), 0), median(over(all, 'layouts'))]);
            else rows.push([`${title}, ${part}`, `${build}${name}`, `${rate}x`, spread(over(all, 'median')), n1(median(over(all, 'p95'))), n1(median(over(all, 'worst'))), spread(over(all, 'script')), n1(median(over(all, 'script95'))), n1(median(over(all, 'scriptWorst'))), n1(median(over(all, 'main'))), spread(over(all, 'drawing'), 0)]);
          }
          console.error(`${title}, ${part}, ${name}, ${rate}x`);
        }
      }
    }
  }
  if (rows.length > 0) {
    console.log('\nMilliseconds, the middle run (least to most). The frame is from one to the next, the script what the game itself takes in it, the main thread all that the page does.');
    console.log('Drawing is processor time in the process that stands in for the graphics chip, over all its threads. It is not held back, and other work on the machine hardly moves it.');
    table(['Moment', 'Build and screen', 'Held back', 'Frame median', '95th', 'Worst', 'Script median', '95th', 'Worst', 'Main thread', 'Drawing'], rows);
    console.log('\nAsked of the canvas in the median frame, and left for the collector.');
    table(['Moment', 'Build and screen', 'Calls', 'Most calls', 'Gradients', 'Texts', 'Megapixels', 'kB'], asked);
  }
  if (taps.length > 0) {
    console.log('\nMilliseconds in the second and a half after a tap.');
    table(['Tap', 'Build and screen', 'Held back', 'Longest task', 'Script', 'Style and layout', 'Layouts'], taps);
  }
}

/** From nothing in the cache to a title that can be tapped, on a slow line. */
async function start(tools) {
  const saves = makeSaves(tools.game);
  const rows = [];
  for (const [name, save] of [['new player', null], ['Continue, in the Chapel', saves.at('narthex', 'door-lantern')], ['Continue, in the Foundry', saves.inArea('foundry', tools.game.AREAS.foundry.start)]]) {
    for (const rate of [4]) {
      const all = [];
      for (let i = 0; i < runs; i++) {
        const p = await openPage(tools, {
          screen: sizes.at(-1),
          save,
          init: [[() => {
            new MutationObserver((_, self) => {
              const ui = document.getElementById('ui');
              if (ui?.dataset.screen !== 'title' || ui.dataset.fading !== 'false') return;
              window.__ready = performance.now();
              self.disconnect();
            }).observe(document, { subtree: true, childList: true, attributes: true });
          }]],
          before: async (_, cdp) => {
            await cdp.send('Network.enable');
            await cdp.send('Network.emulateNetworkConditions', FAST_3G);
            await cdp.send('Emulation.setCPUThrottlingRate', { rate });
          },
        });
        await p.page.waitForFunction(() => window.__ready, undefined, { timeout: 60_000 });
        all.push(await p.page.evaluate(() => ({
          ready: window.__ready,
          paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          loaded: Math.max(...performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js')).map((r) => r.responseEnd)),
        })));
        await p.close();
      }
      (found.start ??= {})[name] = all;
      rows.push([name, `${rate}x`, spread(over(all, 'paint'), 0), spread(over(all, 'loaded'), 0), spread(over(all, 'ready'), 0)]);
    }
  }
  console.log('\nMilliseconds from a cold start on Fast 3G.');
  table(['Start', 'Held back', 'First paint', 'Script is there', 'Can tap'], rows);
}

/** How busy the page is with nobody touching it. */
async function idle(tools) {
  const saves = makeSaves(tools.game);
  const save = saves.at('door-lantern', null, { cleared: ['narthex'] });
  const rows = [];
  for (const [name, go] of [['title', async () => {}], ['map', async (p) => (await p.tap('continue'), await p.on('map'))], ['Lantern', async (p) => (await p.tap('continue'), await p.on('map'), await p.tap('door-lantern'), await p.tap('go'), await p.on('lantern'))]]) {
    const all = [];
    for (let i = 0; i < runs; i++) {
      const p = await openPage(tools, { screen: sizes.at(-1), save, init: [[probe, { mode: 'time' }]] });
      await p.player.on('title');
      await go(p.player);
      await p.slow(4);
      await p.page.waitForTimeout(1500);
      await record(p.page);
      const [drawn, before] = [await drawingTime(tools.browser), await p.metrics()];
      await p.page.waitForTimeout(4000);
      const [drawnAfter, after] = [await drawingTime(tools.browser), await p.metrics()];
      const { frames: own } = await recorded(p.page);
      const each = (key) => ((after[key] - before[key]) * 1000) / (after.Timestamp - before.Timestamp);
      all.push({ busy: each('TaskDuration'), script: each('ScriptDuration'), styles: (after.RecalcStyleCount - before.RecalcStyleCount) / (after.Timestamp - before.Timestamp), own: own.length / 4, drawing: ((drawnAfter - drawn) * 1000) / (after.Timestamp - before.Timestamp) });
      await p.close();
    }
    (found.idle ??= {})[name] = all;
    rows.push([name, spread(over(all, 'busy')), spread(over(all, 'script')), spread(over(all, 'styles')), spread(over(all, 'own')), spread(over(all, 'drawing'), 0)]);
  }
  console.log('\nIn each second with nobody touching it, held back 4x.');
  table(['Screen', 'Main thread, ms', 'Script, ms', 'Style passes', 'Frames asked for', 'Drawing, ms'], rows);
}

/** Many chambers in one page: a few turns in each, then out by giving it up or by how it ends, until there have been `--chambers` and `--turns`. What is still held after each is what leaks. */
async function heap(tools) {
  const saves = makeSaves(tools.game);
  const save = { ...saves.at('narthex', 'door-lantern'), hints: { on: false, seen: [] } };
  // Time runs three times as fast for the game, so that two hundred turns do not take a quarter of an hour.
  const hurry = () => {
    const by = 3;
    const now = performance.now.bind(performance);
    const later = window.setTimeout.bind(window);
    const raf = window.requestAnimationFrame.bind(window);
    performance.now = () => now() * by;
    window.setTimeout = (run, ms = 0, ...rest) => later(run, ms / by, ...rest);
    window.requestAnimationFrame = (run) => raf((t) => run(t * by));
  };
  const p = await openPage(tools, { screen: sizes[0], save, init: [[probe, { mode: 'time' }], [hurry]] });
  const { page, player } = p;
  const rows = [];
  const look = async (chambers, turns) => {
    for (let i = 0; i < 3; i++) await p.cdp.send('HeapProfiler.collectGarbage');
    const m = await p.metrics();
    const { alive, area } = await page.evaluate(() => {
      const held = window.__perf.canvases.map((ref) => ref.deref()).filter(Boolean);
      return { alive: held.length, area: held.reduce((sum, c) => sum + c.width * c.height, 0) };
    });
    const row = { chambers, turns, heap: m.JSHeapUsedSize / 1e6, nodes: m.Nodes, listeners: m.JSEventListeners, audio: m.AudioHandlers, canvases: alive, canvasMB: (area * 4) / 1e6 };
    rows.push(row);
    console.error(JSON.stringify(row));
  };
  /** Every chamber fills again, so there is always the same one to go into. */
  const rest = async () => {
    if ((await player.save()).at !== 'door-lantern') {
      await player.tap('door-lantern');
      await player.tap('go');
      // The map is put up afresh once the flame has got there. A selector waited for would be held on to, and look like a leak.
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).at === 'door-lantern' && !!document.querySelector('#ui .map:not([inert])'));
    }
    await player.tap('door-lantern');
    await player.tap('go');
    await player.on('lantern');
    await player.tap('rest');
    await player.tap('leave');
    await player.on('map');
  };
  await player.on('title');
  await player.tap('continue');
  await player.on('map');
  await rest();
  let turns = 0;
  await look(0, 0);
  const total = Number(values.chambers);
  for (let chamber = 1; chamber <= total || turns < Number(values.turns); chamber++) {
    await player.on('map');
    await player.tap('narthex');
    await player.tap('go');
    await player.on('chamber');
    let phase = await player.ready();
    for (let turn = 0; turn < 7 && phase === 'playing'; turn++) {
      if ((await player.save()).battle === null) break;
      await player.shoot();
      turns++;
      phase = await player.ready();
    }
    if (phase === 'playing' && (await player.save()).battle !== null) {
      await player.tap('pause');
      await player.tap('abandon');
      await player.tap('yes');
    }
    await player.tap('onward');
    await page.waitForFunction(() => !!document.querySelector('#ui:is([data-screen="map"], [data-screen="lantern"])[data-fading="false"]'), undefined, { timeout: 30_000 });
    if ((await page.getAttribute('#ui', 'data-screen')) === 'lantern') await player.tap('leave');
    await player.on('map');
    await rest();
    if (chamber % 5 === 0 || chamber === 1) await look(chamber, turns);
  }
  if (player.errors.length > 0) throw new Error(player.errors.join('\n'));
  await p.close();
  found.heap = rows;
  console.log('\nStill held after a collection, back on the map.');
  table(['Chambers', 'Turns', 'Heap, MB', 'DOM nodes', 'Listeners', 'Audio nodes', 'Canvases', 'Canvas, MB'], rows.map((r) => [r.chambers, r.turns, r.heap.toFixed(2), r.nodes, r.listeners, r.audio, r.canvases, r.canvasMB.toFixed(1)]));
}

/** Each moment at fixed times on a clock that only moves when told, with chance the same every time. */
async function pictures(tools, known, dir) {
  await mkdir(dir, { recursive: true });
  for (const screen of sizes) {
    for (const [title, moment] of known) {
      const p = await openPage(tools, { screen, save: moment.save, init: [[stopClock]] });
      const { page, player } = p;
      const pass = (ms) => page.evaluate((t) => window.__pass(t), ms);
      const until = async (selector) => {
        for (let i = 0; i < 400; i++) {
          if (await page.evaluate((s) => document.querySelector(s) !== null, selector)) return;
          await pass(100);
        }
        throw new Error(`${title}: ${selector} never came`);
      };
      const on = (name) => until(`#ui[data-screen="${name}"][data-fading="false"]`);
      let shots = 0;
      const tap = async (id) => {
        await until(`#ui [data-id="${id}"]`);
        await page.evaluate((name) => document.querySelector(`#ui [data-id="${name}"]`).click(), id);
        // What the tap has sent for arrives while the clock stands still, or how soon it came would show in the picture.
        await page.waitForTimeout(400);
        await page.waitForLoadState('networkidle');
      };
      const shoot = (when) => page.screenshot({ path: join(dir, `${title.replaceAll(' ', '-')}-${when}-${screen.width}x${screen.height}.png`), animations: 'disabled', scale: 'device' });
      await on('title');
      if (title === known[0][0]) await shoot('title');
      await tap('continue');
      await on(moment.on);
      const steps = { tap, on, page };
      for (const step of moment.steps ?? []) await step(steps);
      if (moment.tap) {
        await pass(1000);
        await shoot('before');
        await tap(moment.tap);
        await pass(1000);
        await shoot('after');
      } else {
        await until('#ui[data-busy="false"]');
        await pass(2000);
        const layout = player.layout(moment.save.battle);
        const target = moment.worth ? (await player.bestShot(moment.worth)).point : { x: screen.width * 0.3, y: layout.vigilY - layout.unit * 3 };
        await page.mouse.move(screen.width / 2, target.y + 40);
        await page.mouse.down();
        await page.mouse.move(target.x, target.y);
        await pass(400);
        await shoot('aim');
        if (moment.worth) {
          await page.mouse.up();
          for (const ms of [200, 200, 200, 300, 500, 700]) {
            await pass(ms);
            await shoot(`shot-${(shots += ms)}`);
          }
        }
      }
      if (player.errors.length > 0) throw new Error(player.errors.join('\n'));
      await p.close();
      console.error(`${title}, ${screen.width}x${screen.height}`);
    }
  }
}

/** How far apart the same pictures of two builds are, by the channel, out of 255. */
async function compare(tools, a, b) {
  const page = await (await tools.browser.newContext()).newPage();
  const rows = [];
  const there = new Set(await readdir(b));
  for (const name of (await readdir(a)).filter((f) => f.endsWith('.png') && there.has(f)).sort()) {
    const [one, two] = await Promise.all([a, b].map(async (dir) => `data:image/png;base64,${(await readFile(join(dir, name))).toString('base64')}`));
    const { most, mean, off, size, box } = await page.evaluate(async (urls) => {
      const [x, y] = await Promise.all(urls.map(async (url) => {
        const image = await createImageBitmap(await (await fetch(url)).blob());
        const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, image.width, image.height);
      }));
      if (x.width !== y.width || x.height !== y.height) return { most: 255, mean: 255, off: 1, size: false };
      let [most, total, off] = [0, 0, 0];
      const box = [Infinity, Infinity, -1, -1];
      for (let i = 0; i < x.data.length; i += 4) {
        const d = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]));
        most = Math.max(most, d);
        total += d;
        if (d <= 8) continue;
        off++;
        const [px, py] = [(i / 4) % x.width, Math.floor(i / 4 / x.width)];
        [box[0], box[1], box[2], box[3]] = [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)];
      }
      return { most, mean: total / (x.data.length / 4), off: off / (x.data.length / 4), size: true, box: off > 0 ? box.join(' ') : '' };
    }, [one, two]);
    rows.push([name, size ? most : 'sizes differ', mean.toFixed(4), `${(off * 100).toFixed(4)}%`, box ?? '']);
  }
  table(['Picture', 'Most', 'Mean', 'Pixels more than 8 apart', 'Within'], rows);
}

const [first] = positionals;
const { modules, close } = await loadModules();
const server = await serve(values.dist);
const older = values.against ? await serve(values.against) : null;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
try {
  const tools = { browser, url: server.url, against: older?.url, game: modules };
  const every = moments(modules);
  const known = (values.only?.split(',') ?? Object.keys(every)).map((name) => {
    if (!every[name]) throw new Error(`No moment "${name}". There are: ${Object.keys(every).join(', ')}`);
    return [name, every[name]];
  });
  if (first === 'pictures') await pictures(tools, known, positionals[1]);
  else if (first === 'compare') await compare(tools, positionals[1], positionals[2]);
  else {
    const parts = { frames: () => frames(tools, known), start: () => start(tools), idle: () => idle(tools), heap: () => heap(tools) };
    for (const name of positionals.length > 0 ? positionals : Object.keys(parts)) await parts[name]();
    if (values.json) await writeFile(values.json, JSON.stringify(found, null, 1));
  }
} finally {
  await browser.close();
  await server.close();
  await older?.close();
  await close();
}
