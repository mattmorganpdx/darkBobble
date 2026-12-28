// Pictures of the built game at phone size. Run `vite build` first (`pnpm shot` does). Software rendering only.
//   node scripts/shot.mjs [out.png|out.jpg] [--screen NAME] [--size 390x844] [--shots N] [--seed N] [--notch] [--update]
//       [--options '{"boldOrbs":true}'] [--mouse]    with options as src/core/options.ts has them; with a mouse and no touch
//       [--sight protanopia|deuteranopia|tritanopia|achromatopsia]    as Chrome simulates it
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
    options: { type: 'string', default: 'null' },
    mouse: { type: 'boolean', default: false },
    sight: { type: 'string', default: 'none' },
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
  const door = begin(inArea(id, boss.id, open));
  // One that hangs near the top of a long clot is only seen with most of the rest gone.
  const lowest = Math.max(...door.battle.enemies.flatMap((e) => e.cells.map((c) => c.row)));
  if (door.battle.rows.length - lowest > game.REST_ROW) {
    door.battle.rows = door.battle.rows.slice(0, lowest + 3);
    door.battle.scroll = door.battle.rows.length - 1 - game.REST_ROW;
  }
  const phases = game.ENEMIES[boss.boss].phases ?? [];
  /** The boss in each phase after the first: its health put a hair over where that one begins, and then hit. */
  const roused = (phase) => async (p) => {
    const put = async (save) => (await p.replaceSave(save), await p.tap('continue'), await p.on('chamber'), await p.ready());
    // Nobody is to die of having a picture taken.
    const healed = (save) => (Object.assign(save.battle.player, { health: save.battle.player.maxHealth, phials: save.character.phialsMax }), save);
    for (let next = 1; next <= phase; next++) {
      const save = healed(await p.save());
      const [one] = save.battle.enemies;
      one.health = Math.ceil(one.maxHealth * phases[next - 1].belowHealth) + 1;
      await put(save);
      for (;;) {
        await p.shoot((after, events) => freed(after, events) / 1000 - after.enemies[0].health);
        await p.ready();
        const now = await p.save();
        if (now.battle.enemies[0].phase >= next) break;
        if (now.battle.player.health < now.battle.player.maxHealth / 2 || now.battle.pressed > 1) await put({ ...healed(now), battle: { ...now.battle, scroll: now.battle.scroll + now.battle.pressed, pressed: 0 } });
      }
    }
    // One that hides is shown shut in its second phase, and open in the others.
    const { hides } = game.ENEMIES[boss.boss];
    const isShut = async () => (await p.save()).battle.enemies[0].countdown > hides;
    for (let turn = 0; hides && turn < 4 && (await isShut()) !== (phase === 1); turn++) (await p.shoot(), await p.ready());
  };
  const dim = begin(inArea(id, chambers[0].id));
  dim.battle.snuffed = true;
  return {
    map: [inArea(id, area.start, open), on('map')],
    'map-over': [inArea(id, boss.id, { ...open, cleared: chambers.map((n) => n.id), slain: [boss.boss] }), on('map')],
    ...Object.fromEntries([0, ...phases.keys().map((i) => i + 1)].map((phase) => [`boss-${phase + 1}`, [door, on('chamber', async (p) => (await p.ready(), await roused(phase)(p)))]])),
    'guide-out': [dim, on('chamber', async (p) => (await p.ready(), await p.page.mouse.move(width * 0.62, height * 0.5, { steps: 4 })))],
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
  const { at: taught, withMotes, begin, nearlyWon, nearlyLost, kitted, chestLoose, phialLeft } = saves;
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
  const options = (then) => async (p) => (await p.tap('options'), await p.page.locator('.options').waitFor(), await then?.(p));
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
  /** Sworn, with some of it done: at rank 2, and a little short of the third. */
  const counts = { dropped: 1187, mostDropped: 24, greatDrops: 35, felled: 41 };
  const oathed = (save, kept = counts) => kitted(save, { oath: 'rope-cutters', oaths: { 'rope-cutters': { rank: 2, counts: kept }, gilders: { rank: 1, counts: { gilt: 64, mostGilt: 7, caches: 3 } } } });
  const hear = (then) => resume(async (p) => (await p.on('map'), await p.tap('unclaimed-stalls'), await p.tap('go'), await p.on('oaths'), await then?.(p)));
  const page = (id) => hear(async (p) => (await p.tap(`oath-${id}`), await p.on('oath')));
  const done = { ...counts, dropped: 1250, felled: 60 };
  const did = (save, deeds) => ({ ...save, deeds: { ...save.deeds, ...deeds } });
  const readWall = async (p) => (await p.on('chamber'), await p.ready(), await p.readWalls());
  // The Deepwell, for somebody at the level of the second area, who has been down before.
  const been = { deepest: { lampwright: { floor: 43, began: 40 }, votary: { floor: 17, began: 0 }, wretch: { floor: 6, began: 0 } }, fromTop: 22, turns: 311, before: { vigils: 1, motes: 2_204_118, deaths: 61, cycles: 1 } };
  const grown = { level: 11, stats: { vigor: 15, might: 15, finesse: 10, insight: 12, attunement: 10, fortune: 11 }, sling: { id: 'censer-sling', plus: 1 }, inventory: { pitch: 1 } };
  const outside = { ...kitted(withMotes(saves.pastTheChandler({ lit: 40 }), 2310, 412_906), grown), records: been };
  const under = (cleared, began = 0, over = {}) => ({ ...saves.inWell(outside, cleared, began), ...over });
  const dropped = { remnant: { area: 'deepwell', node: '43', motes: 5120 } };
  const goTo = (screen, then) => resume(async (p) => (await p.on(screen), await then?.(p)));
  const look = goTo('map', async (p) => (await p.tap('well-head'), await p.tap('go'), await p.on('well')));
  const inFloor = (cleared, began) => [begin(under(cleared, began)), goTo('chamber', (p) => p.ready())];
  const records = async (p) => (await p.tap('records'), await p.page.locator('.records').waitFor());
  const full = (state) => ({ ...state, character: { ...state.character, lifetimeMotes: 999_999_999 } });
  const well = () => ({
    'title-well': [outside, async () => {}],
    'map-well': [outside, goTo('map', (p) => p.tap('well-head'))],
    'map-well-shut': [midway, goTo('map', (p) => p.tap('well-head'))],
    'well-first': [saves.pastTheChandler(), look],
    well: [{ ...outside, ...dropped }, look],
    'floor-first': [under(0), goTo('floor')],
    'floor-turn': [under(5), goTo('lantern', async (p) => (await p.tap('onward'), await p.on('floor')))],
    'floor-warden': [under(44, 40, dropped), goTo('floor')],
    floor: [under(42, 40, dropped), goTo('floor')],
    'floor-deep': [saves.inWell({ ...outside, well: { ...outside.well, lit: 995 } }, 1997, 995), goTo('floor')],
    'well-chamber': inFloor(7, 0),
    'well-chamber-deep': inFloor(207, 40),
    'well-chamber-2000': inFloor(1999, 40),
    'well-warden': inFloor(4, 0),
    'well-boss': inFloor([...Array(40).keys()].map((i) => 29 + 5 * i).find((n) => game.floorOf(under(n, 0)).isBoss), 0),
    'well-pause': [begin(under(152, 40)), goTo('chamber', async (p) => (await p.ready(), await p.tap('pause')))],
    'well-abandon': [begin(under(42, 40, dropped)), goTo('chamber', async (p) => (await p.ready(), await p.tap('pause'), await p.tap('abandon')))],
    'well-victory': [nearlyWon(under(7)), win],
    'well-lantern': [nearlyWon(under(24)), async (p) => (await win(p), await p.tap('onward'), await p.on('lantern'))],
    'well-lantern-new': [nearlyWon(under(44, 40)), async (p) => (await win(p), await p.tap('onward'), await p.on('lantern'), await p.page.waitForTimeout(1200))],
    'well-death': [nearlyLost(under(44, 40)), lose],
    'well-death-old': [nearlyLost(under(3, 0, dropped)), lose],
    records: [outside, records],
    'records-full': [full(outside), records],
    'records-none': [midway, records],
  });
  // The far end: somebody who has turned the Vigil, and been deep.
  const old = { level: 58, stats: { vigor: 38, might: 38, finesse: 12, insight: 14, attunement: 14, fortune: 11 }, sling: { id: 'censer-sling', plus: 10, infused: 'warm' }, slings: [{ id: 'windlass', plus: 3 }], charms: ['last-wick', 'cracked-mask', 'heel-of-bread', 'counted-stone'], equippedCharms: ['last-wick', 'heel-of-bread'], rites: ['rebuke', 'long-watch'], equippedRites: ['long-watch'], inventory: { shards: 31, pitch: 2, cure: 1, wick: 1, lees: 7 }, oath: 'gilders', oaths: { gilders: { rank: 3, counts: { gilt: 900 } } } };
  const farther = { ...been, deepest: { ...been.deepest, lampwright: { floor: 112, began: 0 } }, fromTop: 112 };
  const turnedTo = (cycle, over = {}) => ({ ...kitted(withMotes(at('choir-lantern', 'choir-stair', deep), 18_240, 4_120_906), old), cycle, records: farther, ...over });
  const deepUnder = (cleared, began = 0) => ({ ...saves.inWell({ ...turnedTo(3), well: { ...outside.well, lit: 110 } }, cleared, began) });
  const spoiled = () => {
    const state = nearlyWon(deepUnder(54));
    const { warden } = game.floorOf(state);
    // The first roll that leaves gear as well as lees.
    const roll = [...Array(99).keys()].find((n) => game.takeSpoils(state, 55, warden, n).found.length > 1);
    state.battle.loot = [{ source: 'slain', enemy: warden, roll }];
    return state;
  };
  const ended = (cycle) => ({ ...saves.inArea('throne', 'seat', { kindled: ['stair-lantern', 'last-lantern'], cleared: ['seat'], slain: ['first-lampwright'] }), cycle, tally: { deaths: 44, turns: 6120 } });
  const toCard = async (p) => (await p.tap('card'), await p.page.locator('.shared img').waitFor());
  const far = () => ({
    'title-cycle': [turnedTo(3), async () => {}],
    'title-cycle-late': [turnedTo(9), async () => {}],
    'closing-turn': [ended(2), resume(async (p) => (await p.on('map'), await p.tap('seat'), await p.tap('go'), await p.on('closing'), await p.page.waitForTimeout(1200)))],
    'closing-turn-late': [ended(8), resume(async (p) => (await p.on('map'), await p.tap('seat'), await p.tap('go'), await p.on('closing'), await p.page.waitForTimeout(1200)))],
    'merchant-cycle': [turnedTo(7), speak('poor-box', async (p) => (await p.tap('ware-door-wedge'), await p.page.locator('[data-id=ware-door-wedge]').scrollIntoViewIfNeeded()))],
    'smith-full': [turnedTo(2), speak('cold-forge')],
    infuse: [turnedTo(2), speak('cold-forge', async (p) => (await p.tap('infuse'), await p.on('infuse'), await p.tap('lees-heavy')))],
    'infuse-done': [turnedTo(2), speak('cold-forge', async (p) => (await p.tap('infuse'), await p.on('infuse'), await p.tap('lees-heavy'), await p.tap('confirm')))],
    'chamber-hushed': [begin({ ...kitted(at('nave', 'narthex', { cleared: ['narthex'] }), old), cycle: 3 }), resume(async (p) => (await p.on('chamber'), await p.ready()))],
    'well-spoils': [spoiled(), win],
    'well-phial': [((state) => (state.battle.loot.push({ source: 'slain', enemy: game.floorOf(state).warden, roll: 7 }), state))(nearlyWon(under(24))), win],
    'floor-long': [deepUnder(52), goTo('floor')],
    'well-marks': [{ ...turnedTo(3), well: { ...outside.well, lit: 110 } }, look],
    'well-milestone': [{ ...nearlyWon(deepUnder(24)), records: been.deepest && { ...been, deepest: { lampwright: { floor: 24, began: 0 } } } }, async (p) => (await win(p), await p.tap('onward'), await p.on('lantern'))],
    'records-marks': [turnedTo(3), records],
    card: [turnedTo(3), async (p) => (await records(p), await toCard(p))],
    'card-death': [nearlyLost(deepUnder(112)), async (p) => (await lose(p), await toCard(p))],
  });
  /** What is given once, in the areas that give it. */
  const givers = () => {
    /** Where the first phial hangs. */
    const turning = withMotes(saves.inArea('catacombs', 'bearers-turning', { kindled: ['larder-lantern'] }), 1900, 38_400);
    /** With a slot more than they have filled. */
    const roomy = kitted(withMotes(saves.inArea('gardens', 'stile-lantern'), 900, 160_300), { charms: ['last-wick', 'oil-soaked-rag', 'plumb-weight'], equippedCharms: ['last-wick', 'plumb-weight'] });
    const sitDown = (then) => async (p) => (await p.tap('continue'), await p.on('map'), await p.tap('stile-lantern'), await p.tap('go'), await p.on('lantern'), await then?.(p));
    return {
      'victory-phial': [nearlyWon(turning), win],
      'victory-phial-left': [phialLeft(turning), win],
      'victory-slot': [nearlyWon(withMotes(saves.inArea('archive', 'readers-door', { kindled: ['reading-lantern'] }), 9100, 141_200)), win],
      'equipment-slots': [roomy, sitDown(async (p) => (await p.tap('equipment'), await p.on('equipment'), await p.page.locator('.locked.told').scrollIntoViewIfNeeded()))],
      'lantern-room': [roomy, sitDown()],
    };
  };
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
    options: [midway, options()],
    'options-aim': [midway, options((p) => p.page.locator('[data-id=confirmFire]').scrollIntoViewIfNeeded())],
    'options-sight': [midway, options((p) => p.page.locator('[data-id=largeText]').scrollIntoViewIfNeeded())],
    'options-end': [midway, options((p) => p.page.locator('[data-id=backup]').scrollIntoViewIfNeeded())],
    'options-pause': [begin(at('narthex', 'door-lantern')), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.tap('pause'), await p.tap('options'), await p.page.locator('.options').waitFor(), await p.page.locator('[data-id=largeText]').scrollIntoViewIfNeeded()))],
    backup: [midway, options((p) => p.tap('backup'))],
    'backup-refused': [midway, options(async (p) => (await p.tap('backup'), await p.page.fill('[data-id=paste]', 'ashen-vigil 1 0badcafe eyJ2ZXJzaW9uIjo2'), await p.tap('take')))],
    'backup-ask': [midway, options(async (p) => (await p.tap('backup'), await p.page.fill('[data-id=paste]', JSON.stringify(choir)), await p.tap('take')))],
    /** All six humours, the odd ones among them, and all there is to press. */
    humours: [
      ((state) => {
        const { HUMOURS } = game;
        state.battle.rows.forEach((row, r) => row.forEach((cell, c) => {
          if (cell?.kind === 'orb') row[c] = { kind: 'orb', humour: HUMOURS[(c + r * 2) % 6], ...(r === 3 && { mod: ['chained', 'cursed', 'ember', 'fog'][c % 4] }) };
        }));
        state.battle.rows[4][3] = { kind: 'wild' };
        state.battle.rows[4][5] = { kind: 'stone' };
        return state;
      })(begin(kitted(at('narthex', 'door-lantern'), { ...laden, stats: { ...laden.stats, attunement: 34 }, rites: Object.keys(RITES), equippedRites: ['vespers', 'sentence', 'stillness', 'rebuke'], inventory: { ...laden.inventory, wick: 1 } }))),
      resume(async (p) => (await p.on('chamber'), await p.ready(), await p.page.mouse.move(width / 2 + 40, height * 0.5, { steps: 4 }))),
    ],
    menu: [midway, resume(async (p) => (await p.on('map'), await p.tap('menu')))],
    'lantern-cold': [null, async (p) => (await first(p), await p.tap('go'), await p.on('lantern'))],
    kindled: [null, async (p) => (await first(p), await p.tap('go'), await p.on('lantern'), await p.tap('rest'), await p.page.waitForTimeout(1200))],
    lantern: [lit, async (p) => (await sit(p), await p.tap('rest'))],
    levelup: [lit, async (p) => (await sit(p), await p.tap('levelup'), await p.on('levelup'))],
    'map-wanderer': [pew, resume(async (p) => (await p.on('map'), await p.tap('last-pew')))],
    wanderer: [pew, calls()],
    'wanderer-given': [pew, calls((p) => p.tap('give'))],
    'map-oaths': [choir, resume(async (p) => (await p.on('map'), await p.tap('unclaimed-stalls')))],
    'oaths-first': [choir, hear()],
    oaths: [oathed(choir), hear()],
    'oath-first': [choir, page('quiet-counters')],
    oath: [oathed(choir), page('rope-cutters')],
    'oath-other': [oathed(choir), page('gilders')],
    'oath-change': [oathed(withMotes(choir, 3140, 18_020)), hear(async (p) => (await p.tap('oath-well-sounders'), await p.on('oath'), await p.tap('confirm')))],
    'oath-sworn': [oathed(withMotes(choir, 3140, 18_020)), hear(async (p) => (await p.tap('oath-well-sounders'), await p.on('oath'), await p.tap('confirm'), await p.tap('yes'), await p.on('oaths')))],
    'oath-sheet': [oathed(choir), resume(async (p) => (await p.on('map'), await p.tap('menu'), await p.tap('oath')))],
    'pause-oath': [begin(oathed(at('narthex', 'door-lantern'))), resume(async (p) => (await p.on('chamber'), await p.ready(), await p.tap('pause')))],
    'victory-task': [did(nearlyWon(oathed(withMotes(at('narthex', 'door-lantern'), 55), { ...done, felled: 41, greatDrops: 30, dropped: 1198 })), { dropped: 5 }), win],
    'victory-rank': [nearlyWon(oathed(withMotes(at('narthex', 'door-lantern', own('narthex', 412)), 55), done)), win],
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
    // The proving ground has none of the areas these need.
    ...(!game.AREAS.proving && { ...well(), ...far(), ...givers() }),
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
    const player = await open({ screen: { width, height }, save, query: `?seed=${values.seed}`, insets: values.notch ? { top: 47, bottom: 34 } : null, options: JSON.parse(values.options), touch: !values.mouse });
    if (values.update) await player.page.evaluate(() => dispatchEvent(new CustomEvent('vigil:update-ready')));
    if (values.sight !== 'none') await (await player.page.context().newCDPSession(player.page)).send('Emulation.setEmulatedVisionDeficiency', { type: values.sight });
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
