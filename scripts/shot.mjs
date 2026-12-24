// Pictures of the built game at phone size. Run `vite build` first (`pnpm shot` does). Software rendering only.
//   node scripts/shot.mjs [out.png|out.jpg] [--screen NAME] [--size 390x844] [--shots N] [--seed N] [--notch] [--update]
//   node scripts/shot.mjs --all DIR [--only a,b]    every screen, or some, as JPEGs into a folder
//   node scripts/shot.mjs --area ID --all [DIR]     every place in one area instead, into shots/ID unless told
// With `--proving` the game has a second area, `proving`, under the Chapel (src/testing/proving.ts), for the screens that
// need one: map-descend, travel-areas and map-below. `closing` is then the card for going down.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { freed, makeSaves, PHONE, withGame } from './lib/game.mjs';

// pnpm passes a `--` through to the script.
const args = process.argv.slice(2).filter((a) => a !== '--');
const allAt = args.indexOf('--all');
const areaAt = args.indexOf('--area');
// A folder need not be named for one area.
if (allAt >= 0 && areaAt >= 0 && (args[allAt + 1] ?? '--').startsWith('--')) args.splice(allAt + 1, 0, join('shots', args[areaAt + 1]));

const { values, positionals } = parseArgs({
  args,
  allowPositionals: true,
  options: {
    screen: { type: 'string', default: 'chamber' },
    size: { type: 'string', default: `${PHONE.width}x${PHONE.height}` },
    shots: { type: 'string', default: '0' },
    seed: { type: 'string', default: '1' },
    notch: { type: 'boolean', default: false },
    update: { type: 'boolean', default: false },
    all: { type: 'string' },
    only: { type: 'string' },
    area: { type: 'string' },
    proving: { type: 'boolean', default: false },
  },
});
const [width, height] = values.size.split('x').map(Number);

/** Every place in an area, as someone of the level it is made for would find it: the same as `screens`, by node id. */
function placesIn(game, id) {
  const area = game.AREAS[id];
  if (!area) throw new Error(`No area called ${id}. There are: ${Object.keys(game.AREAS).join(', ')}`);
  const { begin, inArea, nearlyWon } = makeSaves(game);
  const chambers = area.nodes.filter(game.hasChamber);
  const boss = area.nodes.find((n) => n.kind === 'boss');
  const lanterns = area.nodes.filter((n) => n.kind === 'lantern').map((n) => n.id);
  const open = { kindled: lanterns, cleared: chambers.filter((n) => n !== boss).map((n) => n.id) };
  const on = (screen, then) => async (p) => (await p.tap('continue'), await p.on(screen), await then?.(p));
  const visit = (node) => {
    const save = inArea(id, node.id, open);
    // A wanderer may not have come this far yet.
    const isOut = node.kind === 'wanderer' && !game.wandererAt(save);
    return [save, on('map', async (p) => (await p.tap(node.id), isOut || (await p.tap('go'), await p.on(node.kind))))];
  };
  return {
    map: [inArea(id, area.start, open), on('map')],
    'map-first': [inArea(id, area.start), on('map')],
    ...Object.fromEntries(area.nodes.filter((n) => !game.hasChamber(n)).map((n) => [n.id, visit(n)])),
    ...Object.fromEntries(chambers.map((n) => [n.id, [begin(inArea(id, n.id, n === boss ? open : {})), on('chamber', (p) => p.ready())]])),
    ending: [nearlyWon(inArea(id, boss.id, open)), on('chamber', async (p) => {
      await p.ready();
      await p.shoot(freed);
      await p.tap('onward');
      await p.page.waitForSelector('#ui:is([data-screen="closing"], [data-screen="descent"])[data-fading="false"]', { state: 'attached' });
      await p.page.waitForTimeout(1000);
    })],
  };
}

/** For each screen: the save to start from, and how to get there from the title. */
function screens(game) {
  const { SLINGS, RITES, CHARMS } = game;
  const saves = makeSaves(game);
  const { at: taught, withMotes, begin, nearlyWon, nearlyLost, kitted, chestLoose } = saves;
  // Without the first-time hints, but for the pictures of them.
  const at = (node, from, over = {}) => taught(node, from, { hints: { on: false, seen: [] }, ...over });
  /** A hint over the field, every one before it already seen. */
  const hinted = (save, text, seen = []) => [{ ...save, hints: { on: true, seen } }, resume(async (p) => (await p.on('chamber'), await p.hint(text)))];
  const midway = withMotes(at('nave', 'narthex', { cleared: ['narthex', 'nave'], remnant: { area: 'chapel', node: 'choir-stair', motes: 412 }, carried: { health: 64, phials: 2, curse: 0 } }), 286, 12_480);
  const lit = withMotes(at('door-lantern', null, { cleared: ['narthex', 'nave'] }), 1250, 12_480);
  /** Some of everything, at the second Lantern. */
  const laden = {
    stats: { vigor: 14, might: 12, finesse: 13, insight: 11, attunement: 17, fortune: 12 },
    level: 20,
    sling: { id: 'censer-sling', plus: 2 },
    slings: [{ id: 'bell-hammer', plus: 0 }, { id: 'shroud-needle', plus: 1 }],
    charms: ['oil-soaked-rag', 'mourners-hood', 'tithe-bell'],
    equippedCharms: ['oil-soaked-rag'],
    rites: ['kindle', 'stillness'],
    equippedRites: ['kindle'],
    inventory: { shards: 4, keys: 1, pitch: 2, cure: 1, wick: 0 },
  };
  const deep = { cleared: ['narthex', 'nave', 'almonry', 'choir-stair'], kindled: ['door-lantern', 'choir-lantern'] };
  const choir = kitted(withMotes(at('choir-lantern', 'choir-stair', deep), 1240, 18_020), laden);
  /** All there is. */
  const hoard = kitted(choir, {
    stats: { ...laden.stats, attunement: 34 },
    slings: Object.keys(SLINGS).slice(1).map((id) => ({ id, plus: 0 })),
    rites: Object.keys(RITES),
    charms: Object.keys(CHARMS),
    equippedRites: ['vespers', 'sentence', 'stillness', 'rebuke'],
  });
  const own = (node, motes) => ({ remnant: { area: 'chapel', node, motes } });
  const resume = (then) => async (p) => {
    await p.tap('continue');
    await then?.(p);
  };
  const sitAt = (node) =>
    resume(async (p) => {
      await p.on('map');
      await p.tap(node);
      await p.tap('go');
      await p.on('lantern');
    });
  const sit = sitAt('door-lantern');
  const toGear = (then) => async (p) => {
    await sitAt('choir-lantern')(p);
    await p.tap('equipment');
    await p.on('equipment');
    await then?.(p);
  };
  const speak = (node, then) =>
    resume(async (p) => {
      await p.on('map');
      await p.tap(node);
      await p.tap('go');
      await p.on(node === 'poor-box' ? 'merchant' : 'smith');
      await then?.(p);
    });
  const origin = (id) => async (p) => {
    await p.tap('new');
    await p.on('origins');
    if (!id) return;
    await p.tap(id);
    // The cards slide, and on a busy machine take their time about it.
    await p.page.waitForFunction(() => Math.abs(document.querySelector('.origin.chosen').getBoundingClientRect().left * 2 + document.querySelector('.origin.chosen').offsetWidth - innerWidth) < 4);
  };
  const first = async (p) => {
    await origin()(p);
    await p.tap('begin');
    await p.on('map');
  };
  /** One shot, then the ending in full. */
  const finish = (worth) => async (p) => {
    await p.on('chamber');
    await p.ready();
    await p.shoot(worth);
    await p.page.locator('[data-id=onward]').waitFor({ timeout: 20_000 });
  };
  const win = resume(finish(freed));
  const lose = resume(finish((after) => (after.phase === 'lost' ? 1 : 0)));
  const atHand = (save) => (save.battle.enemies.forEach((e) => (e.countdown = 1)), save);
  const missed = (save) => (Object.assign(save.battle, { misses: 2, turn: 3 }), save);
  const all = ['narthex', 'nave', 'almonry', 'choir-stair', 'font', 'sextons-walk'];
  const pew = kitted(at('last-pew', 'nave', { cleared: ['narthex', 'nave'] }), { inventory: { shards: 3 } });
  const calls = (then) => resume(async (p) => (await p.on('map'), await p.tap('last-pew'), await p.tap('go'), await p.on('wanderer'), await then?.(p)));
  /** The first cycle whose narthex has two messages, so that both walls are in the picture. */
  const written = [...Array(99).keys()].slice(1).find((cycle) => game.marksIn('chapel', 'narthex', cycle).length === 2);
  const slain = { kindled: ['door-lantern', 'choir-lantern'], cleared: [...all, 'bell-rope', 'chandlers-door'], slain: ['chandler'], shortcuts: ['chapel-lift'] };
  const readWall = async (p) => (await p.on('chamber'), await p.ready(), await p.readWalls());
  return {
    title: [midway, async () => {}],
    'title-first': [null, async () => {}],
    map: [midway, resume((p) => p.on('map'))],
    'map-first': [null, first],
    'map-late': [withMotes(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'], shortcuts: ['chapel-lift'], kindled: ['door-lantern', 'choir-lantern'], at: 'bell-rope', from: 'sextons-walk' }), 2210, 30_112), resume((p) => p.on('map'))],
    'map-merchant': [choir, resume(async (p) => (await p.on('map'), await p.tap('poor-box')))],
    'map-chest': [{ ...choir, at: 'almonry', from: 'nave', lockedChests: [{ area: 'chapel', node: 'almonry', roll: 3 }] }, resume(async (p) => (await p.on('map'), await p.tap('almonry')))],
    chest: [{ ...choir, at: 'almonry', from: 'nave', lockedChests: [{ area: 'chapel', node: 'almonry', roll: 3 }] }, resume(async (p) => (await p.on('map'), await p.tap('almonry'), await p.tap('unlock')))],
    'origin-lampwright': [null, origin()],
    'origin-votary': [null, origin('votary')],
    'origin-gleaner': [null, origin('gleaner')],
    'origin-wretch': [null, origin('wretch')],
    equipment: [choir, toGear()],
    slings: [choir, toGear(async (p) => (await p.tap('sling'), await p.tap('bell-hammer')))],
    charms: [choir, toGear(async (p) => (await p.tap('charm-0'), await p.tap('mourners-hood')))],
    rites: [choir, toGear(async (p) => (await p.tap('rite-1'), await p.tap('stillness')))],
    'hoard-slings': [hoard, toGear((p) => p.tap('sling'))],
    'hoard-rites': [hoard, toGear((p) => p.tap('rite-0'))],
    'hoard-charms': [hoard, toGear((p) => p.tap('charm-1'))],
    'rites-none': [withMotes(at('choir-lantern', 'choir-stair', deep), 90), toGear((p) => p.tap('rite-0'))],
    merchant: [choir, speak('poor-box')],
    'merchant-rites': [kitted(choir, { stats: { ...laden.stats, attunement: 10 }, rites: [] }), speak('poor-box', async (p) => (await p.tap('ware-unbind'), await p.page.locator('[data-id=ware-unbind]').scrollIntoViewIfNeeded()))],
    'merchant-confirm': [choir, speak('poor-box', async (p) => (await p.tap('ware-drowned-bead'), await p.tap('confirm')))],
    'merchant-sell': [choir, speak('poor-box', (p) => p.tap('tab-sell'))],
    smith: [choir, speak('cold-forge')],
    'smith-mended': [choir, speak('cold-forge', (p) => p.tap('confirm'))],
    pack: [choir, resume(async (p) => (await p.on('map'), await p.tap('pack')))],
    'pack-chamber': [begin(kitted(at('narthex', 'door-lantern'), laden)), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.tap('pause'), await p.tap('pack')))],
    menu: [midway, resume(async (p) => (await p.on('map'), await p.tap('menu')))],
    'lantern-cold': [null, async (p) => (await first(p), await p.tap('go'), await p.on('lantern'))],
    kindled: [null, async (p) => (await first(p), await p.tap('go'), await p.on('lantern'), await p.tap('rest'), await p.page.waitForTimeout(1200))],
    lantern: [lit, async (p) => (await sit(p), await p.tap('rest'))],
    levelup: [lit, async (p) => (await sit(p), await p.tap('levelup'), await p.on('levelup'))],
    'map-wanderer': [pew, resume(async (p) => (await p.on('map'), await p.tap('last-pew')))],
    wanderer: [pew, calls()],
    'wanderer-given': [pew, calls((p) => p.tap('give'))],
    travel: [withMotes(at('choir-lantern', 'choir-stair', { ...deep, ...own('nave', 412) }), 90), async (p) => (await sitAt('choir-lantern')(p), await p.tap('travel'), await p.on('travel'))],
    message: [begin(at('narthex', 'door-lantern', { cycle: written })), resume(async (p) => (await p.on('chamber'), await p.ready()))],
    'message-read': [begin(at('narthex', 'door-lantern', { cycle: written })), resume(readWall)],
    ...(game.AREAS.proving && {
      'map-descend': [withMotes(at('chandlers-door', 'bell-rope', slain), 4400, 31_450), resume((p) => p.on('map'))],
      'travel-areas': [withMotes(saves.inArea('proving', 'proving-lantern', { kindled: ['proving-lantern'], progress: at('narthex', null, slain).progress, ...own('font', 2973) }), 90), resume(async (p) => (await p.on('map'), await p.tap('proving-lantern'), await p.tap('go'), await p.on('lantern'), await p.tap('travel'), await p.on('travel')))],
      'map-below': [withMotes(saves.inArea('proving', 'proving-lantern', { kindled: ['proving-lantern'], ...own('font', 2973) }), 90), resume((p) => p.on('map'))],
    }),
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
    'victory-chest': [chestLoose(withMotes(at('almonry', 'nave', { cleared: ['narthex', 'nave'] }), 240)), win],
    'victory-loot': [
      ((state) => {
        state.battle.loot = [{ source: 'slain', enemy: 'sexton', roll: 5 }, { source: 'slain', enemy: 'guttering', roll: 86 }, { source: 'slain', enemy: 'guttering', roll: 11 }, { source: 'chest', roll: 1 }];
        return state;
      })(nearlyWon(kitted(withMotes(at('sextons-walk', 'font', { cleared: all.slice(0, -1), ...own('sextons-walk', 412) }), 900), { slings: [{ id: 'bell-hammer', plus: 0 }, { id: 'shroud-needle', plus: 0 }] }))),
      win,
    ],
    'victory-lever': [nearlyWon(withMotes(at('bell-rope', 'sextons-walk', { cleared: all }), 1900)), win],
    'victory-boss': [nearlyWon(withMotes(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'] }), 2900)), win],
    closing: [
      { ...nearlyWon(withMotes(at('chandlers-door', 'bell-rope', { cleared: [...all, 'bell-rope'] }), 2900, 31_450)), tally: { deaths: 6, turns: 341 } },
      async (p) => (await win(p), await p.tap('onward'), await p.on(game.areaBelow('chapel') ? 'descent' : 'closing')),
    ],
    'hint-aim': hinted(begin(taught('narthex', 'door-lantern')), 'Drag to aim'),
    'hint-intent': hinted(begin(taught('nave', 'narthex')), 'The tag at its foot', ['aim']),
    'hint-parry': hinted(atHand(begin(taught('nave', 'narthex'))), 'It acts after', ['aim', 'intent']),
    'hint-press': hinted(missed(begin(taught('narthex', 'door-lantern'))), 'A shot that frees nothing', ['aim']),
    death: [nearlyLost(withMotes(at('narthex', 'door-lantern', own('nave', 90)), 320)), lose],
    woken: [nearlyLost(withMotes(at('narthex', 'door-lantern'), 320)), async (p) => (await lose(p), await p.tap('onward'), await p.on('lantern'))],
  };
}

const errors = [];
await withGame(async ({ open, game }) => {
  const known = values.area ? placesIn(game, values.area) : screens(game);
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
    for (const name of values.only?.split(',') ?? Object.keys(known)) await shoot(name, join(values.all, `${name}.jpg`));
  } else await shoot(values.screen, positionals[0] ?? 'shot.png');
}, { proving: values.proving });
if (errors.length > 0) {
  console.error(errors);
  process.exit(1);
}
