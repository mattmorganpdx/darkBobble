// Pictures of the built game at phone size. Run `vite build` first (`pnpm shot` does). Software rendering only.
//   node scripts/shot.mjs [out.png|out.jpg] [--screen NAME] [--size 390x844] [--shots N] [--seed N] [--notch] [--update]
//   node scripts/shot.mjs --all DIR    every screen as a JPEG, into a folder
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { freed, makeSaves, PHONE, withGame } from './lib/game.mjs';

const { values, positionals } = parseArgs({
  // pnpm passes a `--` through to the script.
  args: process.argv.slice(2).filter((a) => a !== '--'),
  allowPositionals: true,
  options: {
    screen: { type: 'string', default: 'chamber' },
    size: { type: 'string', default: `${PHONE.width}x${PHONE.height}` },
    shots: { type: 'string', default: '0' },
    seed: { type: 'string', default: '1' },
    notch: { type: 'boolean', default: false },
    update: { type: 'boolean', default: false },
    all: { type: 'string' },
  },
});
const [width, height] = values.size.split('x').map(Number);

/** For each screen: the save to start from, and how to get there from the title. */
function screens(game) {
  const { at, withMotes, begin, nearlyWon, nearlyLost } = makeSaves(game);
  const midway = withMotes(at('nave', 'narthex', { cleared: ['narthex', 'nave'], remnant: { area: 'chapel', node: 'choir-stair', motes: 412 }, carried: { health: 64, phials: 2, curse: 0 } }), 286, 12_480);
  const lit = withMotes(at('door-lantern', null, { cleared: ['narthex', 'nave'] }), 1250, 12_480);
  const own = (node, motes) => ({ remnant: { area: 'chapel', node, motes } });
  const resume = (then) => async (p) => {
    await p.tap('continue');
    await then?.(p);
  };
  const sit = resume(async (p) => {
    await p.on('map');
    await p.tap('door-lantern');
    await p.tap('go');
    await p.on('lantern');
  });
  /** One shot, then the ending in full. */
  const finish = (worth) => async (p) => {
    await p.on('chamber');
    await p.ready();
    await p.shoot(worth);
    await p.page.locator('[data-id=onward]').waitFor({ timeout: 20_000 });
  };
  const win = resume(finish(freed));
  const lose = resume(finish((after) => (after.phase === 'lost' ? 1 : 0)));
  const all = ['narthex', 'nave', 'almonry', 'choir-stair', 'font', 'sextons-walk'];
  return {
    title: [midway, async () => {}],
    'title-first': [null, async () => {}],
    map: [midway, resume((p) => p.on('map'))],
    'map-first': [null, async (p) => (await p.tap('new'), await p.on('map'))],
    'map-late': [withMotes(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'], shortcuts: ['chapel-lift'], kindled: ['door-lantern', 'choir-lantern'], at: 'bell-rope', from: 'sextons-walk' }), 2210, 30_112), resume((p) => p.on('map'))],
    menu: [midway, resume(async (p) => (await p.on('map'), await p.tap('menu')))],
    'lantern-cold': [null, async (p) => (await p.tap('new'), await p.on('map'), await p.tap('go'), await p.on('lantern'))],
    kindled: [null, async (p) => (await p.tap('new'), await p.on('map'), await p.tap('go'), await p.on('lantern'), await p.tap('rest'), await p.page.waitForTimeout(1200))],
    lantern: [lit, async (p) => (await sit(p), await p.tap('rest'))],
    levelup: [lit, async (p) => (await sit(p), await p.tap('levelup'), await p.on('levelup'))],
    chamber: [
      begin({ ...at('narthex', 'door-lantern'), seed: Number(values.seed) }),
      resume(async (p) => {
        await p.on('chamber');
        for (let i = 0; i < Number(values.shots) && (await p.ready()) === 'playing'; i++) await p.shoot();
        // Finish mid-aim, so the guide is in the picture.
        if ((await p.ready()) === 'playing') await p.page.mouse.move(width * 0.68, height * 0.5, { steps: 4 });
      }),
    ],
    nave: [begin(at('nave', 'narthex', { cleared: ['narthex'] })), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.shoot(), await p.ready()))],
    door: [begin(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'] })), resume(async (p) => (await p.on('chamber'), await p.ready()))],
    pause: [begin(at('narthex', 'door-lantern')), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.tap('pause')))],
    abandon: [begin(withMotes(at('narthex', 'door-lantern', own('nave', 90)), 320)), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.tap('pause'), await p.tap('abandon')))],
    victory: [nearlyWon(withMotes(at('narthex', 'door-lantern', own('narthex', 412)), 55)), win],
    'victory-lever': [nearlyWon(withMotes(at('bell-rope', 'sextons-walk', { cleared: all }), 1900)), win],
    'victory-boss': [nearlyWon(withMotes(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'] }), 2900)), win],
    death: [nearlyLost(withMotes(at('narthex', 'door-lantern', own('nave', 90)), 320)), lose],
    woken: [nearlyLost(withMotes(at('narthex', 'door-lantern'), 320)), async (p) => (await lose(p), await p.tap('onward'), await p.on('lantern'))],
  };
}

const errors = [];
await withGame(async ({ open, game }) => {
  const known = screens(game);
  const shoot = async (name, out) => {
    if (!known[name]) throw new Error(`No screen "${name}". There are: ${Object.keys(known).join(', ')}`);
    const [save, reach] = known[name];
    const player = await open({ screen: { width, height }, save, query: `?seed=${values.seed}`, insets: values.notch ? { top: 47, bottom: 34 } : null });
    if (values.update) await player.page.evaluate(() => dispatchEvent(new CustomEvent('vigil:update-ready')));
    await reach(player);
    await player.page.waitForTimeout(700);
    await player.page.screenshot({ path: out, ...(out.endsWith('.jpg') && { quality: 86 }) });
    console.log(out);
    errors.push(...player.errors);
    await player.page.context().close();
  };
  if (values.all) {
    await mkdir(values.all, { recursive: true });
    for (const name of Object.keys(known)) await shoot(name, join(values.all, `${name}.jpg`));
  } else await shoot(values.screen, positionals[0] ?? 'shot.png');
});
if (errors.length > 0) {
  console.error(errors);
  process.exit(1);
}
