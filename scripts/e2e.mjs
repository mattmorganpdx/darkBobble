// Plays the built game from the title to the grave and back, by touch, in headless Chrome. Software rendering only.
// Usage: pnpm e2e [run|turned|far|unreachable|deepwell|options|desk|below]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeSaves, withGame } from './lib/game.mjs';

/** Turns the bot may take over a chamber. It needs about ten. */
const TURNS = 60;
/** Goes the bot may have at a chamber that can be lost. It wins nine in ten. */
const TRIES = 4;

const pass = (message) => console.log(`  ok  ${message}`);

/** Every control that can be pressed is on the screen, if need be by scrolling its list, and large enough for a thumb. */
async function checkTargets(player, where) {
  const { width, height } = player.screen;
  const buttons = await player.page.evaluate(() => {
    const scrolls = document.querySelector('#ui .scrolls');
    const top = scrolls?.scrollTop;
    const all = [...document.querySelectorAll('#ui button')].filter((b) => b.checkVisibility({ visibilityProperty: true }) && !b.closest('[inert]'));
    const measured = all.map((b) => {
      // With larger text a whole screen may scroll.
      if (scrolls?.contains(b) || b.closest('.large .screen')) b.scrollIntoView({ block: 'nearest' });
      return { id: b.dataset.id, ...b.getBoundingClientRect().toJSON() };
    });
    if (scrolls) scrolls.scrollTop = top;
    return measured;
  });
  assert.ok(buttons.length > 0, `${where} has no buttons`);
  for (const b of buttons) {
    assert.ok(b.width >= 44 && b.height >= 44, `${where}: ${b.id} is only ${b.width} x ${b.height}`);
    assert.ok(b.left >= 0 && b.top >= 0 && b.right <= width + 0.5 && b.bottom <= height + 0.5, `${where}: ${b.id} is off the screen`);
  }
}

async function playToEnd(player, worth) {
  for (let turn = 0; turn < TURNS; turn++) {
    const phase = await player.ready();
    if (phase !== 'playing') return phase;
    // Once the end has been reached the save has moved on, though the screen has yet to show it.
    if ((await player.save()).battle === null) return playToEndOfPlayback(player);
    await player.drinkIfHurt();
    await player.shoot(worth);
  }
  throw new Error(`the chamber was still going after ${TURNS} turns`);
}

async function playToEndOfPlayback(player) {
  await player.page.waitForSelector('#ui[data-screen="victory"], #ui[data-screen="death"]', { timeout: 20_000 });
  return (await player.page.getAttribute('#ui', 'data-screen')) === 'victory' ? 'won' : 'lost';
}

/** At the second Lantern with something to put on, something to spend and a locked chest behind. */
const laden = (saves) =>
  saves.kitted(
    saves.withMotes(
      saves.at('choir-lantern', 'choir-stair', { cleared: ['narthex', 'nave', 'almonry', 'choir-stair'], kindled: ['door-lantern', 'choir-lantern'], lockedChests: [{ area: 'chapel', node: 'almonry', roll: 3 }] }),
      1000,
    ),
    { charms: ['mourners-hood', 'tithe-bell'], rites: ['kindle'], inventory: { shards: 2, keys: 1, pitch: 1 } },
  );

/** A rite, an item and the way out, each by touching it in the chamber. */
async function useGear(player, game, saves) {
  const { page } = player;
  const held = ['pitch', 'wick'];
  const votary = saves.kitted({ ...saves.at('narthex', 'door-lantern'), character: game.newCharacter('votary') }, { inventory: { pitch: 1, wick: 1 } });
  const start = saves.begin(votary);
  await player.replaceSave(start);
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.press(0, held);
  await player.ready();
  assert.deepEqual((await player.save()).battle, start.battle, 'Kindle was cast with no charge');

  const { cost } = start.battle.loadout.rites[0];
  await player.replaceSave({ ...start, battle: { ...start.battle, charge: cost + 1 } });
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.press(0, held);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.loaded.kind === 'ember');
  await player.ready();
  assert.equal((await player.save()).battle.charge, 1);
  await player.press('pitch', held);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.boons.pitch === 1);
  await player.ready();
  const { battle } = await player.save();
  assert.deepEqual([battle.items.pitch, battle.turn], [0, 0], 'a rite or a flask took the turn');
  await player.shoot();
  await player.ready();
  assert.equal((await player.save()).battle.boons.pitch, 0, 'the flask did not go with the shot');
  pass('Kindle cast and a pitch flask thrown by touch');

  await player.press('wick', held);
  // The pause it asks for is in the game's own time, which runs slow when the machine is too busy for 20 frames a second.
  await page.waitForTimeout(2000);
  assert.ok((await player.save()).battle, 'the wick burned without being asked twice');
  await player.press('wick', held);
  await player.on('lantern');
  const back = await player.save();
  assert.deepEqual([back.at, back.battle, back.character.inventory.wick, back.character.inventory.pitch], ['door-lantern', null, 0, 0]);
  pass('left by the homeward wick');
}

/** Origins, equipment, the merchant, the smith and chests. */
async function gear(player, game, saves) {
  const { page } = player;
  const text = (where) => page.locator(where).innerText();

  for (const id of game.ORIGIN_IDS) {
    await page.reload();
    await player.on('title');
    await player.tap('new');
    await player.tap('yes');
    await player.on('origins');
    await player.tap(id);
    // The card chosen is the one on the screen once the deck has stopped.
    await page.waitForFunction((name) => {
      const card = [...document.querySelectorAll('.origin')].find((c) => c.querySelector('h2').textContent === name).getBoundingClientRect();
      return card.left >= 0 && card.right <= innerWidth;
    }, game.ORIGINS[id].name);
    await player.tap('begin');
    await player.on('map');
    assert.deepEqual((await player.save()).character, game.newCharacter(id), `${id} did not begin as an origin should`);
  }
  // By swiping, too.
  await page.reload();
  await player.on('title');
  await player.tap('new');
  await player.tap('yes');
  await player.on('origins');
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 300 }] });
  for (let x = 310; x >= 60; x -= 10) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 300 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.locator(`[data-id="${game.ORIGIN_IDS[1]}"][aria-pressed="true"]`).waitFor();
  pass('began as each origin, and swiped between them');

  await player.replaceSave(laden(saves));
  await player.tap('continue');
  await player.on('map');
  await player.tap('pack');
  await checkTargets(player, 'pack');
  await player.tap('change');
  await player.on('equipment');
  await checkTargets(player, 'equipment');
  await player.tap('charm-0');
  await player.on('pick');
  await player.tap('mourners-hood');
  await checkTargets(player, 'pick');
  assert.match(await text('.changes'), /Health 100 → 120/);
  await player.tap('confirm');
  await player.on('equipment');
  await player.tap('rite-0');
  await player.on('pick');
  await player.tap('confirm');
  await player.on('equipment');
  const worn = (await player.save()).character;
  assert.deepEqual([worn.equippedCharms, worn.equippedRites], [['mourners-hood'], ['kindle']]);
  // And off again.
  await player.tap('charm-0');
  await player.on('pick');
  await player.tap('confirm');
  await player.on('equipment');
  assert.deepEqual((await player.save()).character.equippedCharms, []);
  await player.tap('back');
  await player.on('lantern');
  await player.tap('leave');
  await player.on('map');
  pass('a charm and a rite equipped at a Lantern');

  const osk = game.WORDS.chapel.keepers['Osk the Pew-Opener'];
  await player.tap('poor-box');
  await player.tap('go');
  await player.on('merchant');
  await checkTargets(player, 'merchant');
  assert.ok((await text('.says')).includes(osk.first[0]), 'a stranger is not greeted as one');
  await player.tap('ware-pitch');
  await player.tap('confirm');
  assert.equal((await player.save()).character.inventory.pitch, 2);
  await player.tap('ware-drowned-bead');
  await player.tap('confirm');
  assert.equal((await player.save()).character.charms.includes('drowned-bead'), false, 'something dear was sold without a yes');
  await player.tap('yes');
  await player.tap('tab-sell');
  await player.tap('mine-pitch');
  await player.tap('confirm');
  const bought = (await player.save()).character;
  assert.ok(bought.charms.includes('drowned-bead'));
  assert.equal(bought.inventory.pitch, 1);
  assert.equal(bought.motes, 1000 - 90 - 700 + game.sellPrice({ kind: 'pitch', count: 1 }));
  await player.tap('leave');
  await player.on('map');
  await player.tap('go');
  await player.on('merchant');
  assert.ok((await text('.says')).includes(osk.again[0][0]), 'the second visit is greeted as the first');
  await player.tap('leave');
  await player.on('map');
  pass('bought from the merchant, sold to them, and remembered');

  await player.tap('cold-forge');
  await player.tap('go');
  await player.on('smith');
  await checkTargets(player, 'smith');
  assert.match(await text('.changes'), /Freeing harm 10 → 11/);
  await player.tap('confirm');
  const mended = (await player.save()).character;
  assert.deepEqual([mended.sling, mended.inventory.shards], [{ id: 'censer-sling', plus: 1 }, 1]);
  await player.tap('leave');
  await player.on('map');
  pass('reinforced at the smith');

  await player.tap('almonry');
  await checkTargets(player, 'map with a locked chest');
  await player.tap('unlock');
  await page.locator('.panel .found .name').waitFor();
  const unlocked = await player.save();
  assert.deepEqual([unlocked.at, unlocked.lockedChests, unlocked.character.inventory.keys], ['almonry', [], 0]);
  await player.tap('close');
  pass('a locked chest opened with a key');

  await player.replaceSave(saves.chestLoose(saves.at('almonry', 'nave', { cleared: ['narthex', 'nave'] })));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.tap('pause');
  await player.tap('pack');
  await checkTargets(player, 'pack in a chamber');
  await player.tap('close');
  await player.tap('resume');
  const after = await player.shoot();
  const { found } = game.finishChamber(saves.at('almonry', 'nave', { cleared: ['narthex', 'nave'] }), after);
  assert.equal(found.length, 1, 'the chest was not cut loose');
  await player.on('victory');
  await page.locator('[data-id=onward]').waitFor();
  assert.ok((await text('.found')).includes(game.nameOf(found[0].item)), 'the loot is not named');
  await player.tap('onward');
  await player.on('map');
  pass(`a chest opened: ${game.nameOf(found[0].item)}`);
}

/** Somebody met twice, what is scratched on a wall, and going from one Lantern to the other. */
async function met(player, game, saves) {
  const { page } = player;
  const says = () => page.locator('.says').innerText();
  const [stage] = game.WANDERERS.ibbot.stages;
  await player.replaceSave(saves.kitted(saves.at('nave', 'narthex', { cleared: ['narthex', 'nave'] }), { inventory: { shards: 1 } }));
  await player.tap('continue');
  await player.on('map');
  await player.tap('last-pew');
  await page.locator('.card', { hasText: stage.seen }).waitFor();
  await player.tap('go');
  await player.on('wanderer');
  await checkTargets(player, 'wanderer');
  assert.ok((await says()).includes(stage.first[0]));
  assert.equal((await player.save()).character.inventory.cure, 1, 'nothing was given on meeting');
  await player.tap('give');
  assert.ok((await says()).includes(stage.asks.thanks[0]));
  const { inventory } = (await player.save()).character;
  assert.deepEqual([inventory.shards, inventory.pitch, await page.locator('[data-id=give]').count()], [0, 2, 0]);
  await player.tap('leave');
  await player.on('map');
  await player.tap('go');
  await player.on('wanderer');
  assert.ok((await says()).includes(stage.again[0][0]), 'the second meeting is as the first');
  // Reloaded, they still know you.
  await page.reload();
  await player.on('title');
  assert.deepEqual((await player.save()).met, { ibbot: { visits: 2, stage: 0, here: 2, given: true } });
  pass('a wanderer met, given what they asked for, and met again');

  const cycle = [...Array(99).keys()].slice(1).find((c) => game.marksIn('chapel', 'narthex', c).length === 2);
  const marks = game.marksIn('chapel', 'narthex', cycle);
  await player.replaceSave(saves.begin(saves.at('narthex', 'door-lantern', { cycle })));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  assert.deepEqual(await player.readWalls(), marks.map((m) => m.text));
  const written = await player.save();
  assert.deepEqual(written.read, marks.map((m) => m.id));
  assert.equal(written.battle.turn, 0, 'reading the wall threw the orb');
  // A finger that goes down on one and moves is aiming.
  const [{ x, y, w, h }] = game.marksFor(player.layout(written.battle), marks);
  await page.mouse.move(x + w / 2, y + h / 2);
  await page.mouse.down();
  await page.mouse.move(player.screen.width / 2, 300, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === 1);
  await player.ready();
  assert.equal(await page.locator('.scratched.up').count(), 0, 'the message is still up after a shot');
  pass('messages read off both walls, and a drag from one aims');

  await player.replaceSave(saves.at('choir-lantern', 'choir-stair', { kindled: ['door-lantern', 'choir-lantern'] }));
  await player.tap('continue');
  await player.on('map');
  await player.tap('choir-lantern');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('travel');
  await player.on('travel');
  await checkTargets(player, 'travel');
  await player.tap('confirm');
  await player.on('lantern');
  await page.getByRole('heading', { name: 'Lantern at the Drowned Door' }).waitFor();
  const crossed = await player.save();
  assert.deepEqual([crossed.at, crossed.lastLantern], ['door-lantern', 'door-lantern']);
  pass('travelled from one Lantern to another');
}

/** An oath sworn, a task of its first rank finished by playing, seen counted, and the oath changed for another. */
async function sworn(player, game, saves) {
  const { page } = player;
  const { name } = game.OATHS.gilders;
  const [gilt] = game.tasksFor('gilders', 1);
  const deep = { kindled: ['door-lantern', 'choir-lantern'], cleared: ['narthex', 'nave', 'choir-stair'] };
  const toStalls = async () => {
    await player.tap('continue');
    await player.on('map');
    await player.tap('unclaimed-stalls');
    await player.tap('go');
    await player.on('oaths');
  };
  await player.replaceSave(saves.at('choir-lantern', 'choir-stair', deep));
  await toStalls();
  await checkTargets(player, 'oaths');
  await player.tap('oath-gilders');
  await player.on('oath');
  await checkTargets(player, 'oath');
  await player.tap('confirm');
  await player.on('oaths');
  await page.locator('.says', { hasText: 'You are sworn to the Gilders.' }).waitFor();
  const swore = await player.save();
  assert.deepEqual([swore.character.oath, swore.character.oaths], ['gilders', { gilders: { rank: 0, counts: {} } }]);

  // Three short, and there are three in the last shot.
  const short = saves.kitted({ ...saves.progressed(swore, { cleared: [] }), at: 'narthex', from: 'door-lantern' }, { oaths: { gilders: { rank: 0, counts: { gilt: gilt.goal - 3 } } } });
  await player.replaceSave(saves.nearlyWon(short));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await player.on('victory');
  await page.locator('.tally dl', { hasText: 'Done: match or drop' }).waitFor();
  const won = await player.save();
  assert.equal(won.character.oaths.gilders.counts.gilt, gilt.goal);
  await page.locator('[data-id=onward]').waitFor();
  await player.tap('onward');
  await player.on('map');
  await player.tap('menu');
  await player.tap('oath');
  await checkTargets(player, 'the oath, from the map');
  const task = page.locator('.panel .task', { hasText: game.taskWords(gilt) });
  assert.match(await task.innerText(), /Done/);
  assert.ok((await page.locator('.panel').innerText()).includes(name));
  await player.tap('close');

  const cost = game.oathCost(won.character);
  await player.replaceSave(saves.withMotes({ ...won, at: 'choir-lantern', from: null }, cost + 5));
  await toStalls();
  await player.tap('oath-abstainers');
  await player.on('oath');
  await player.tap('confirm');
  assert.equal((await player.save()).character.oath, 'gilders', 'the oath was changed without a yes');
  await player.tap('yes');
  await player.on('oaths');
  const { character } = await player.save();
  assert.deepEqual([character.oath, character.motes, character.oaths.gilders], ['abstainers', 5, won.character.oaths.gilders]);
  await player.tap('leave');
  await player.on('map');
  pass('an oath sworn, a task of it finished and counted, and the oath changed');
}

/** A save as the build before this one left it, in the middle of a battle. */
async function oldSave(player, game) {
  const { page } = player;
  const old = JSON.parse(await readFile(new URL('../src/world/fixtures/save-v3.json', import.meta.url), 'utf8'));
  await page.evaluate(([seed]) => localStorage.setItem('ashen-vigil:visits', JSON.stringify({ seed, times: { 'Osk the Pew-Opener': 1 } })), [old.seed]);
  await player.replaceSave(old);
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await page.waitForFunction((turn) => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle?.turn !== turn, old.battle.turn);
  const now = await player.save();
  assert.equal(now.version, game.newGame('lampwright', 1).version);
  assert.deepEqual(now.progress.chapel.slain, ['chandler']);
  assert.deepEqual(now.remnant, old.remnant);
  await player.replaceSave({ ...now, battle: null, at: 'choir-lantern', from: null });
  await player.tap('continue');
  await player.on('map');
  await player.tap('poor-box');
  await player.tap('go');
  await player.on('merchant');
  assert.ok((await page.locator('.says').innerText()).includes(game.WORDS.chapel.keepers['Osk the Pew-Opener'].after[0][0]), 'visits from before were forgotten');
  pass('a save from before there were many areas plays on');
}

/** What is given once: to an older save that is past it, in a battle that was on before any of it was, and at a Lantern after. */
async function given(player, game, saves) {
  const { page } = player;
  const old = JSON.parse(await readFile(new URL('../src/world/fixtures/save-v7.json', import.meta.url), 'utf8'));
  await player.replaceSave(old);
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await page.waitForFunction((turn) => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle?.turn !== turn, old.battle.turn);
  const now = await player.save();
  assert.deepEqual([now.character.charmSlots, now.character.phialsMax, now.character.once], [3, 5, ['catacombs/bearers-turning', 'archive/readers-door']]);

  // The same place again, with a phial in it, two orbs from being won.
  await player.replaceSave(saves.nearlyWon({ ...now, battle: null }));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot();
  await player.on('victory');
  await page.locator('.gain', { hasText: 'One phial more' }).waitFor();
  const won = await player.save();
  assert.deepEqual([won.character.phialsMax, won.character.once.at(-1)], [6, 'gardens/hedge']);

  // A third charm on, and the last slot shut.
  await player.replaceSave({ ...won, at: 'sundial-lantern', from: null });
  await player.tap('continue');
  await player.on('map');
  await player.tap('sundial-lantern');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('equipment');
  await player.on('equipment');
  assert.equal(await page.locator('.locked.told li').count(), 1);
  await player.tap('charm-2');
  await player.on('pick');
  await player.tap('sextons-prop');
  await player.tap('confirm');
  await player.on('equipment');
  await checkTargets(player, 'equipment with a third charm');
  assert.deepEqual((await player.save()).character.equippedCharms, ['last-wick', 'plumb-weight', 'sextons-prop']);
  pass('an older save given what it had earned, a phial won, and a third charm worn');
}

/** The last boss dead, the ending, and the next cycle from the first Lantern, on the smallest phone. */
async function turned({ open, game }) {
  const saves = makeSaves(game);
  const last = Object.values(game.AREAS).find((a) => a.last);
  const boss = last.nodes.find((n) => n.kind === 'boss');
  const others = last.nodes.filter((n) => game.hasChamber(n) && n !== boss).map((n) => n.id);
  const { ending } = game.WORDS[last.id];
  const player = await open({ screen: { width: 360, height: 640 }, scale: 1, save: saves.nearlySlain(saves.withMotes(saves.inArea(last.id, boss.id, { cleared: others }), 700)) });
  const { page } = player;
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('[data-id=onward]').waitFor();
  await player.tap('onward');
  await player.on('closing');
  await page.getByText(ending.lines[0]).waitFor();
  await page.waitForTimeout(1000);
  await checkTargets(player, 'ending at 360x640');
  // Not yet: it waits at the boss's door, over a reload.
  await player.tap('onward');
  await player.on('map');
  await page.reload();
  await player.on('title');
  await player.tap('continue');
  await player.on('map');
  await player.tap(boss.id);
  await player.tap('go');
  await player.on('closing');
  const before = await player.save();
  assert.deepEqual([before.cycle, before.progress[last.id].slain], [1, [boss.boss]]);
  await page.waitForTimeout(1000);
  await player.tap('turn');
  await player.on('lantern');
  await page.getByText(ending.again[0]).waitFor();
  const after = await player.save();
  assert.deepEqual([after.cycle, after.area, after.at], [2, 'chapel', 'door-lantern']);
  assert.deepEqual([Object.keys(after.progress), after.progress.chapel.slain, after.met, after.lockedChests], [['chapel'], [], {}, []]);
  assert.deepEqual(after.character, before.character);
  await player.tap('leave');
  await player.on('map');
  await player.tap('narthex');
  await player.tap('go');
  await player.on('chamber');
  await player.ready();
  const { battle } = await player.save();
  assert.ok(battle.scale.health > 3, 'the second cycle is no harder than the first');
  assert.deepEqual(player.errors, [], 'the page had errors at the end');
  assert.equal(battle.pressed, 1, 'the roof has not settled in the second cycle');
  pass('the last boss slain, the ending read, and the second cycle begun');
}

/** The far end: what a warden leaves, lees worked into a sling, what a cycle brings for sale, and the card. On the smallest phone. */
async function far({ open, game }) {
  const saves = makeSaves(game);
  const full = { sling: { id: 'censer-sling', plus: 10 }, level: 60, inventory: { lees: 2 } };
  const rich = saves.withMotes(saves.kitted(saves.pastTheChandler({ lit: 50 }), full), 60_000, 2_000_000);
  // The warden of floor 55, with a roll that leaves gear as well as lees.
  const near = saves.nearlyWon({ ...saves.inWell({ ...rich, cycle: 2 }, 54, 50) });
  const { warden } = game.floorOf(near);
  const roll = [...Array(99).keys()].find((n) => game.takeSpoils(near, 55, warden, n).found.length > 1);
  near.battle.loot = [{ source: 'slain', enemy: warden, roll }];
  const player = await open({ screen: { width: 360, height: 640 }, scale: 1, save: near });
  const { page } = player;
  await page.locator('.turned', { hasText: 'Cycle 2' }).waitFor();
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('[data-id=onward]').waitFor();
  await checkTargets(player, 'a warden’s spoils at 360x640');
  const [gear] = game.takeSpoils(near, 55, warden, roll).found;
  await page.locator('.found', { hasText: game.nameOf(gear.item) }).waitFor();
  await page.locator('.found', { hasText: 'Lees' }).waitFor();
  await player.tap('onward');
  await player.on('lantern');
  await page.locator('.record', { hasText: 'Rope’s End' }).waitFor();
  const { character } = await player.save();
  assert.equal(character.inventory.lees, 3);
  assert.ok([...character.charms, ...character.rites, ...character.slings.map((s) => s.id)].includes(gear.item.id), 'what the warden left is not in the hand');
  pass('a warden left gear and lees, and there is a mark on the rim');

  await player.replaceSave({ ...saves.withMotes(saves.kitted(saves.at('choir-lantern', 'choir-stair', { cleared: ['narthex', 'nave', 'choir-stair'], kindled: ['door-lantern', 'choir-lantern'] }), { ...full, inventory: { lees: 3 } }), 60_000, 2_000_000), cycle: 2 });
  await player.tap('continue');
  await player.on('map');
  await player.tap('cold-forge');
  await player.tap('go');
  await player.on('smith');
  await player.tap('infuse');
  await player.on('infuse');
  await checkTargets(player, 'lees at 360x640');
  await player.tap('lees-bitter');
  await player.tap('confirm');
  await page.locator('[data-id=lees-bitter]', { hasText: 'In it now' }).waitFor();
  const worked = (await player.save()).character;
  assert.deepEqual([worked.sling, worked.inventory.lees], [{ id: 'censer-sling', plus: 10, infused: 'bitter' }, 0]);
  await player.tap('back');
  await player.on('smith');
  await player.tap('leave');
  await player.on('map');
  await player.tap('poor-box');
  await player.tap('go');
  await player.on('merchant');
  await player.tap('ware-door-wedge');
  await player.tap('confirm');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).character.charms.includes('door-wedge'));
  assert.equal(await page.locator('[data-id=ware-twice-shy]').count(), 0, 'what the third cycle brings is for sale in the second');
  await player.tap('leave');
  await player.on('map');
  pass('lees worked into a sling, and the second cycle’s charm bought');

  // From the title straight to the well, before anything has asked for the gear in hand.
  const bare = await player.save();
  await player.replaceSave({ ...bare, well: { ...bare.well, lit: 5 } });
  await player.tap('well');
  await player.on('well');
  await player.tap('top');
  await player.tap('go');
  await player.on('floor');
  await player.tap('back');
  await player.on('map');
  pass('down the well from the title with lees in the sling');

  await player.tap('menu');
  await player.tap('records');
  await player.tap('card');
  await page.locator('.shared img').waitFor();
  await checkTargets(player, 'the card at 360x640');
  // Without a way to share a file, it is saved.
  const [download] = await Promise.all([page.waitForEvent('download'), player.tap('send')]);
  const picture = await readFile(await download.path());
  assert.deepEqual([download.suggestedFilename(), picture.subarray(1, 4).toString(), picture.readUInt32BE(16), picture.readUInt32BE(20)], ['ashen-vigil.png', 'PNG', 1080, 1350]);
  await player.tap('close');
  await page.locator('.records').waitFor();
  await player.tap('close');
  assert.deepEqual(player.errors, [], 'the page had errors at the far end');
  pass('the card made from the records, and saved as a picture');
}

/** An area whose chunk is slow, or does not come: nothing is lost, and the player stays where they are until it does. */
async function unreachable({ open, game }) {
  const saves = makeSaves(game);
  const below = game.areaBelow('chapel');
  const { arrival } = game.WORDS[below.id];
  const boss = game.AREAS.chapel.nodes.find((n) => n.kind === 'boss');
  const all = game.AREAS.chapel.nodes.filter((n) => game.hasChamber(n)).map((n) => n.id);
  const atTheDoor = saves.at(boss.id, 'bell-rope', { cleared: all, slain: [boss.boss] });
  const player = await open({ screen: { width: 360, height: 640 }, scale: 1 });
  const { page } = player;
  const chunk = `**/assets/${below.id}-*.js`;
  const panel = (text) => page.locator('.panel', { hasText: text }).waitFor();
  const REFUSED = 'The light does not reach';

  await page.route(chunk, (route) => route.abort());
  await player.replaceSave(atTheDoor);
  await player.tap('continue');
  await player.on('map');
  await player.tap('go');
  await panel(REFUSED);
  await checkTargets(player, 'an area that did not come, at 360x640');
  await player.tap('no');
  assert.equal(await page.locator('.panel').count(), 0);
  await player.tap('go');
  await panel(REFUSED);
  await player.tap('yes');
  // Asked for twice, it may be a new version's doing.
  await page.locator('[data-id=yes]', { hasText: 'Reload' }).waitFor();
  assert.deepEqual(await player.save(), atTheDoor, 'the save moved without the area');
  await Promise.all([page.waitForEvent('load'), player.tap('yes')]);
  await player.on('title');
  assert.deepEqual(await player.save(), atTheDoor, 'the save did not outlast the reload');
  pass('a descent that could not be made changed nothing');

  await page.unroute(chunk);
  let letThrough;
  const held = new Promise((done) => (letThrough = done));
  await page.route(chunk, async (route) => {
    await held;
    await route.continue();
  });
  await player.tap('continue');
  await player.on('map');
  await player.tap('go');
  await panel('The way is long');
  await checkTargets(player, 'waiting for an area at 360x640');
  await player.tap('stay');
  assert.deepEqual(await player.save(), atTheDoor);
  await player.tap('go');
  await panel('The way is long');
  letThrough();
  await player.on('lantern');
  await page.getByText(arrival[0]).waitFor();
  assert.equal((await player.save()).area, below.id);
  await page.unroute(chunk);
  pass('waited for a slow one, and went down when it came');

  // The field itself, which the title does not wait for.
  const field = '**/assets/chamber-*.js';
  const atTheMap = saves.at('door-lantern', null);
  await page.route(field, (route) => route.abort());
  await player.replaceSave(atTheMap);
  await player.tap('continue');
  await player.on('map');
  await player.tap('narthex');
  await player.tap('go');
  await panel(REFUSED);
  await player.tap('no');
  assert.deepEqual(await player.save(), atTheMap, 'the save went into a chamber there was no field for');
  await page.unroute(field);
  await player.replaceSave(atTheMap);
  await player.tap('continue');
  await player.on('map');
  await player.tap('narthex');
  await player.tap('go');
  await player.on('chamber');
  assert.equal(await player.ready(), 'playing');
  pass('a chamber that could not be shown was not gone into');

  // A battle there, and a Lantern there, from a page that has not loaded it.
  const first = below.nodes.find((n) => game.hasChamber(n));
  const fighting = saves.begin(saves.inArea(below.id, first.id));
  await page.route(chunk, (route) => route.abort());
  await player.replaceSave(fighting);
  await player.tap('continue');
  await panel(REFUSED);
  await player.tap('no');
  assert.equal(await page.getAttribute('#ui', 'data-screen'), 'title');
  assert.deepEqual(await player.save(), fighting, 'the battle was lost with the area');
  await player.tap('continue');
  await panel(REFUSED);
  await page.unroute(chunk);
  await player.tap('yes');
  await player.on('chamber');
  await player.ready();
  assert.deepEqual((await player.save()).battle, fighting.battle);

  const atALantern = saves.progressed(saves.at('door-lantern', null), { kindled: [below.start] }, below.id);
  await page.route(chunk, (route) => route.abort());
  await player.replaceSave(atALantern);
  await player.tap('continue');
  await player.on('map');
  await player.tap('door-lantern');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('travel');
  await player.on('travel');
  await player.tap(`to-${below.start}`);
  await player.tap('confirm');
  await panel(REFUSED);
  await page.unroute(chunk);
  await player.tap('no');
  assert.deepEqual(await player.save(), atALantern, 'the player left a Lantern for one that is not there');
  await player.tap('confirm');
  await player.on('lantern');
  assert.deepEqual([(await player.save()).area, (await player.save()).at], [below.id, below.start]);
  // What was refused is in the console, and nothing else is.
  assert.deepEqual(player.errors.filter((e) => !/net::ERR_FAILED/.test(e)), [], 'the page had errors without an area');
  pass('neither a battle nor a Lantern in an area that did not come was lost');
}

/** The Deepwell: into it from the map, a floor won, a death on the next with a record, the remnant fetched, a Lantern, and out. */
async function deepwell({ open, game }) {
  const saves = makeSaves(game);
  // A Vigil whose well begins gently, for the bot that plays here goes for no relic and is no great shot.
  const isGentle = ({ params: { goal, humours } }) => goal.kind !== 'reach' && humours.length === 3;
  const start = [...Array(999).keys()].map((seed) => ({ ...saves.withMotes(saves.pastTheChandler(), 120, 5000), seed })).find((state) => isGentle(game.floorOf(game.enterWell(state, 0))));
  const player = await open({ scale: 1, save: start });
  const { page } = player;
  await checkTargets(player, 'title past the Chandler');
  await player.tap('continue');
  await player.on('map');
  await player.tap('well-head');
  await checkTargets(player, 'map at the well-head');
  await player.tap('go');
  await player.on('well');
  await checkTargets(player, 'head of the well');
  await player.tap('go');
  await player.on('floor');
  await checkTargets(player, 'first floor');
  const begun = await player.save();
  assert.deepEqual([begun.well.dug, begun.well.run.began, begun.well.run.cleared, begun.at], [1, 0, 0, 'well-head']);
  // Out again before anything has happened, and back.
  await player.tap('back');
  await player.on('map');
  assert.equal((await player.save()).well.run, null);
  await player.tap('go');
  await player.on('well');
  await player.tap('go');
  await player.on('floor');
  await player.tap('go');
  await player.on('chamber');
  assert.equal(await player.ready(), 'playing');
  await player.shoot();
  await player.ready();
  await page.reload();
  await player.on('title');
  await page.locator('[data-id=continue]', { hasText: 'The Deepwell, floor 1' }).waitFor();
  assert.equal(await page.locator('[data-id=well]').count(), 0, 'a second descent is offered in the middle of one');
  await player.tap('continue');
  await player.on('chamber');
  const { battle: resumed } = await player.save();
  assert.equal(resumed.chamber, game.floorId((await player.save()).well.run.seed, 1));
  pass('down the Deepwell from the map, and resumed on its first floor');

  // Won by playing it. The bot may lose, and then goes at the same floor again.
  const down = await player.save();
  let result = await playToEnd(player);
  for (let tries = 1; result !== 'won'; tries++) {
    assert.ok(tries < TRIES, `the first floor was lost ${TRIES} times`);
    await player.replaceSave({ ...saves.begin({ ...down, battle: null, attempts: down.attempts + tries }) });
    await player.tap('continue');
    await player.on('chamber');
    result = await playToEnd(player);
  }
  const won = await player.save();
  assert.equal(won.well.run.cleared, 1);
  assert.ok(won.character.lifetimeMotes > 5000 && won.battle === null);
  await player.tap('onward');
  await player.on('floor');
  await page.getByRole('heading', { name: 'Floor 2' }).waitFor();
  pass(`the first floor won, ${won.character.motes - 120} motes`);

  // Dead on the second, in one move, and the record said.
  await player.replaceSave(saves.nearlyLost(won));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot((after) => (after.phase === 'lost' ? 1 : 0));
  await player.on('death');
  const dead = await player.save();
  assert.deepEqual(dead.remnant, { area: 'deepwell', node: '2', motes: won.character.motes });
  assert.deepEqual([dead.well.run, dead.records.deepest, dead.records.fromTop, dead.at], [null, { lampwright: { floor: 2, began: 0 } }, 2, 'choir-lantern']);
  assert.ok(dead.records.turns > 1);
  await page.locator('.record', { hasText: 'Floor 2, all the way from the top' }).waitFor();
  await checkTargets(player, 'death in the Deepwell');
  await player.tap('onward');
  await player.on('lantern');
  await player.tap('leave');
  await player.on('map');
  await page.locator('.afar', { hasText: 'the Deepwell: floor 2' }).waitFor();
  await player.tap('menu');
  await player.tap('records');
  assert.match(await page.locator('.records').innerText(), /Deepest floor\s+2\s*Lampwright, from the top/);
  await checkTargets(player, 'records');
  await player.tap('close');
  pass('died on the second floor: a remnant, a record, and awake in the Chapel');

  // The same well again, since something hangs in it.
  await player.tap('well-head');
  await player.tap('go');
  await player.on('well');
  await page.locator('.card', { hasText: 'this is the same well' }).waitFor();
  await player.tap('go');
  await player.on('floor');
  const again = await player.save();
  assert.equal(again.well.run.seed, won.well.run.seed);
  await player.replaceSave(saves.nearlyWon({ ...again, well: { ...again.well, run: { ...again.well.run, cleared: 1 } } }));
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('.banner', { hasText: 'Motes Reclaimed' }).waitFor();
  assert.equal((await player.save()).remnant, null);
  pass('the remnant fetched from the same well');

  // The warden of the fifth floor, the Lantern under it, and the turn of the well.
  const fourth = await player.save();
  await player.replaceSave(saves.nearlyWon({ ...fourth, well: { ...fourth.well, run: { ...fourth.well.run, cleared: 4 } } }));
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await player.tap('onward');
  await player.on('lantern');
  await page.locator('.banner', { hasText: 'Lantern Kindled' }).waitFor();
  await page.locator('.record', { hasText: 'Floor 5' }).waitFor();
  await checkTargets(player, 'Lantern in the Deepwell');
  const sat = await player.save();
  assert.deepEqual([sat.well.lit, sat.well.run.cleared, sat.carried.phials], [5, 5, sat.character.phialsMax]);
  await player.replaceSave(saves.withMotes(sat, 9000));
  await player.tap('continue');
  await player.on('lantern');
  await player.tap('levelup');
  await player.on('levelup');
  await player.tap('confirm');
  await player.tap('back');
  await player.on('lantern');
  await player.tap('equipment');
  await player.on('equipment');
  await player.tap('back');
  await player.on('lantern');
  await player.tap('onward');
  await player.on('floor');
  const [turn] = game.turnsAt(sat.well.run.seed, 6);
  await page.locator('.turning', { hasText: turn.name }).waitFor();
  await player.tap('back');
  await player.on('lantern');
  await player.tap('climb');
  await player.on('map');
  const out = await player.save();
  assert.deepEqual([out.well.run, out.character.level, out.at], [null, sat.character.level + 1, again.at]);
  pass(`a Lantern lit under floor 5, a level bought at it, "${turn.name}" read, and out`);

  // From the title, and from the Lantern this time.
  await page.reload();
  await player.on('title');
  await player.tap('well');
  await player.on('well');
  await page.getByRole('heading', { name: 'Floor 6 first' }).waitFor();
  await checkTargets(player, 'head of the well with a Lantern lit');
  await player.tap('up');
  await page.getByRole('heading', { name: 'Floor 1 first' }).waitFor();
  await player.tap('last');
  await player.tap('go');
  await player.on('lantern');
  assert.equal((await player.save()).well.run.began, 5);
  pass('begun again from the title, at the Lantern');

  // What is down there may not come, neither the well itself nor an area it draws on, and then nobody goes.
  const lit = [...Array(99).keys()].map((seed) => ({ ...saves.pastTheChandler({ lit: 5 }), seed })).find((state) => game.areasBelow(game.enterWell(state, 5)).includes('archive'));
  await player.replaceSave(lit);
  for (const [chunk, screen] of [['well-flow', 'title'], ['archive', 'well']]) {
    const files = `**/assets/${chunk}-*.js`;
    await page.route(files, (route) => route.abort());
    await player.tap(screen === 'title' ? 'well' : 'go');
    await page.locator('.panel', { hasText: 'The light does not reach' }).waitFor();
    await player.tap('no');
    await player.on(screen);
    assert.deepEqual(await player.save(), lit, `a descent began without ${chunk}`);
    await page.unroute(files);
    await player.tap(screen === 'title' ? 'well' : 'go');
    await player.on(screen === 'title' ? 'well' : 'lantern');
  }
  await player.tap('onward');
  await player.on('floor');
  assert.deepEqual(player.errors.filter((e) => !/net::ERR_FAILED/.test(e)), [], 'the page had errors in the Deepwell');
  await page.context().close();
  pass('a descent that could not be made changed nothing');

  // The smallest phone, as far down as there are three turns at once.
  const deep = saves.inWell({ ...saves.withMotes(saves.pastTheChandler({ lit: 200 }), 1_234_567, 999_999_999), remnant: { area: 'deepwell', node: '204', motes: 999_999_999 } }, 200, 200);
  const small = await open({ screen: { width: 360, height: 640 }, scale: 1, save: { ...deep, well: { ...deep.well, run: null } } });
  await checkTargets(small, 'title with the Deepwell at 360x640');
  await small.tap('records');
  await small.page.locator('.records b', { hasText: '999 999 999' }).waitFor();
  await checkTargets(small, 'records at 360x640');
  await small.tap('close');
  await small.tap('well');
  await small.on('well');
  await checkTargets(small, 'head of the well at 360x640');
  await small.tap('go');
  await small.on('lantern');
  await checkTargets(small, 'Lantern in the Deepwell at 360x640');
  await small.tap('onward');
  await small.on('floor');
  await checkTargets(small, 'floor 201 at 360x640');
  await small.tap('go');
  await small.on('chamber');
  await small.ready();
  await small.tap('pause');
  await checkTargets(small, 'pause on floor 201 at 360x640');
  await small.tap('records');
  await small.tap('close');
  await small.tap('resume');
  assert.deepEqual(small.errors, [], 'the page had errors at 360x640 in the Deepwell');
  pass('floor 201 fits at 360x640');
}

/** With a second area under the first: down to it, and back up by the light. */
async function below({ open, game }) {
  const saves = makeSaves(game);
  const all = game.AREAS.chapel.nodes.filter((n) => game.hasChamber(n) && n.kind !== 'boss').map((n) => n.id);
  const player = await open({ screen: { width: 360, height: 640 }, scale: 1, save: saves.nearlySlain(saves.withMotes(saves.at('chandlers-door', 'bell-rope', { cleared: all }), 40)) });
  const { page } = player;
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('[data-id=onward]').waitFor();
  await player.tap('onward');
  await player.on('descent');
  await page.waitForTimeout(1000);
  await checkTargets(player, 'descent at 360x640');
  // Not now, but from the map.
  await player.tap('onward');
  await player.on('map');
  await player.tap('go');
  await player.on('lantern');
  await page.locator('.banner', { hasText: 'Lantern Kindled' }).waitFor();
  await page.getByText(game.WORDS.proving.arrival[0]).waitFor();
  const down = await player.save();
  assert.deepEqual([down.area, down.at, down.lastLantern], ['proving', 'proving-lantern', 'proving-lantern']);
  assert.deepEqual(down.progress.proving.kindled, ['proving-lantern']);
  assert.deepEqual(down.progress.chapel.slain, ['chandler']);
  pass('down the stair behind the Chandler, to a Lantern that took light');

  await player.tap('leave');
  await player.on('map');
  await player.tap('go');
  await player.on('chamber');
  await player.ready();
  const { battle } = await player.save();
  assert.ok(battle.scale.health > 1, 'the second area is no harder than the first');
  await player.shoot();
  await player.ready();
  await player.tap('pause');
  await player.tap('abandon');
  await player.tap('yes');
  await player.on('death');
  await player.tap('onward');
  await player.on('lantern');
  await player.tap('travel');
  await player.on('travel');
  await checkTargets(player, 'travel at 360x640');
  await player.tap('to-door-lantern');
  await player.tap('confirm');
  await player.on('lantern');
  const up = await player.save();
  assert.deepEqual([up.area, up.at, up.remnant.area], ['chapel', 'door-lantern', 'proving']);
  await player.tap('leave');
  await player.on('map');
  await page.locator('.afar', { hasText: 'the Proving Ground' }).waitFor();
  await checkTargets(player, 'map at 360x640 with a remnant elsewhere');
  pass('back up by the light, and the map says where the remnant hangs');
  assert.deepEqual(player.errors, [], 'the page had errors below');
}

/** The options kept over a reload, and what they do to a chamber; the save taken out, lost, and brought back. */
async function options({ open, game }) {
  const saves = makeSaves(game);
  const start = saves.withMotes(saves.at('nave', 'narthex', { cleared: ['narthex'] }), 90, 5120);
  const player = await open({ scale: 1, save: start });
  const { page } = player;
  const isOn = (id) => page.locator(`[data-id=${id}]`).getAttribute('aria-checked');
  const isLarge = () => page.evaluate(() => document.documentElement.classList.contains('large'));
  const toBackup = async () => {
    await player.tap('options');
    await player.tap('backup');
    await page.locator('[data-id=paste]').waitFor();
  };

  await player.tap('options');
  await page.locator('.options').waitFor();
  await checkTargets(player, 'options');
  for (const id of ['boldOrbs', 'largeText', 'confirmFire', 'leftHanded', 'motion-less']) await player.tap(id);
  assert.ok(await isLarge(), 'larger text did not take at once');
  await player.tap('close');
  await page.reload();
  await player.on('title');
  assert.ok(await isLarge(), 'larger text was forgotten');
  assert.ok(await page.evaluate(() => document.documentElement.classList.contains('calm')));
  await player.tap('options');
  assert.deepEqual([await isOn('boldOrbs'), await isOn('leftHanded'), await isOn('quick')], ['true', 'true', 'false']);
  assert.equal(await page.locator('[data-id=motion-less]').getAttribute('aria-pressed'), 'true');
  await player.tap('largeText');
  await player.tap('close');
  assert.deepEqual(await player.save(), start, 'an option changed the save');
  pass('options kept over a reload');

  // Out by file and by text, which are the same.
  await toBackup();
  await checkTargets(player, 'backup');
  const [download] = await Promise.all([page.waitForEvent('download'), player.tap('export')]);
  assert.match(download.suggestedFilename(), /^ashen-vigil-level-1-.*\.txt$/);
  const file = await download.path();
  const text = await page.locator('[data-id=text]').inputValue();
  assert.equal(await readFile(file, 'utf8'), text);

  // What is no save, or half of one, changes nothing.
  for (const [bad, said] of [['', 'nothing in it'], ['Dear Osk', 'not a save'], [text.slice(0, -9), 'missing or changed'], [JSON.stringify({ ...start, version: 999 }), 'later version'], [JSON.stringify({ ...start, area: 'attic' }), 'cannot make sense']]) {
    await page.fill('[data-id=paste]', bad);
    await player.tap('take');
    await page.locator('.told.bad', { hasText: said }).waitFor();
    assert.deepEqual(await player.save(), start, `the save was touched by ${bad.slice(0, 20)}`);
  }
  const bad = page.locator('[data-id=file]');
  await bad.setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x10]) });
  await page.locator('.told.bad', { hasText: 'not a save' }).waitFor();
  assert.deepEqual(await player.save(), start);
  pass('what is not a whole save is refused, and nothing is changed');

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await player.on('title');
  assert.equal(await page.locator('[data-id=continue]').count(), 0);
  await toBackup();
  await page.locator('[data-id=file]').setInputFiles(file);
  await page.locator('[data-id=continue]').waitFor();
  await player.on('title');
  assert.deepEqual(await player.save(), start, 'the save did not come back as it went');
  await player.tap('continue');
  await player.on('map');
  await page.reload();
  await player.on('title');
  assert.deepEqual(await player.save(), start);
  pass('exported, wiped, imported and gone on with');

  // An old one over a present one: asked about, brought up to date, and undone.
  const old = await readFile(new URL('../src/world/fixtures/save-v3.json', import.meta.url), 'utf8');
  await toBackup();
  await page.fill('[data-id=paste]', old);
  await player.tap('take');
  await checkTargets(player, 'asking about an import');
  await player.tap('no');
  assert.deepEqual(await player.save(), start, 'the save was replaced without a yes');
  // With no room to set the present one aside, nothing is replaced.
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function (key, value) {
      if (key.endsWith(':aside')) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  });
  await page.fill('[data-id=paste]', old);
  await player.tap('take');
  await player.tap('yes');
  await page.locator('.panel', { hasText: 'There is no room for it' }).waitFor();
  assert.equal(await page.locator('.panel').count(), 1);
  await player.tap('no');
  await page.locator('[data-id=paste]').waitFor();
  assert.deepEqual(await player.save(), start, 'the save was replaced with no room to keep it');
  await page.reload();
  await player.on('title');
  await toBackup();
  await page.fill('[data-id=paste]', old);
  await player.tap('take');
  await player.tap('yes');
  await page.locator('[data-id=continue]', { hasText: 'Mid-chamber' }).waitFor();
  await player.on('title');
  const brought = await player.save();
  assert.deepEqual([brought.version, brought.character.motes], [start.version, JSON.parse(old).character.motes]);
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await player.ready(), 'playing');
  // From the pause panel this time, with the chamber behind it.
  await player.tap('pause');
  await toBackup();
  await player.tap('aside');
  await player.tap('yes');
  await player.on('title');
  assert.deepEqual(await player.save(), start, 'what was set aside did not come back');
  await player.tap('continue');
  await player.on('map');
  pass('a save from version 3 brought in over another, and the other put back');

  // The chamber, by the left hand, with a tap to fire. A paused battle is not touched by options.
  const votary = saves.begin(saves.kitted({ ...saves.at('narthex', 'door-lantern', { hints: { on: false, seen: [] } }), character: game.newCharacter('votary') }, { inventory: { pitch: 1 } }));
  // Two that are not alike, for a swap to be seen.
  votary.battle.loaded = { kind: 'orb', humour: 'ember' };
  votary.battle.queue[0] = { kind: 'orb', humour: 'tide' };
  await player.replaceSave(votary);
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.tap('pause');
  await player.tap('options');
  for (const id of ['leftHanded', 'confirmFire', 'boldOrbs', 'quick']) await player.tap(id);
  await player.tap('close');
  await checkTargets(player, 'pause after options');
  await player.tap('resume');
  player.mirrored = true;
  assert.deepEqual((await player.save()).battle, votary.battle, 'an option touched the battle');
  await player.press('pitch', ['pitch']);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.boons.pitch === 1);
  await player.ready();
  const { sling, next } = player.layout(votary.battle);
  assert.ok(next[0].x > sling.x);
  await page.touchscreen.tap(next[0].x, next[0].y);
  await player.ready();
  assert.equal((await player.save()).battle.loaded.humour, 'tide', 'the swap is not where it is drawn');
  await player.fireAt({ x: 250, y: 420 });
  await page.waitForTimeout(400);
  assert.equal((await player.save()).battle.turn, 0, 'letting go fired');
  // Wherever it is, a tap fires where the aim was.
  const angle = game.aimAt({ x: (250 - player.layout(votary.battle).field.x) / player.layout(votary.battle).unit, y: (420 - player.layout(votary.battle).field.y) / player.layout(votary.battle).unit });
  const expected = (await player.save()).battle;
  game.battle.act(expected, { kind: 'fire', angle });
  await page.touchscreen.tap(60, 300);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === 1);
  assert.deepEqual((await player.save()).battle, expected, 'the tap did not fire along the aim that was kept');
  await player.ready();
  pass('left-handed, and aimed first and fired by a tap after');

  // Fine: a tap fires nothing, and a drag low on the screen fires.
  await player.tap('pause');
  await player.tap('options');
  for (const id of ['confirmFire', 'fineAim']) await player.tap(id);
  await player.tap('close');
  await player.tap('resume');
  await page.touchscreen.tap(60, 500);
  await page.waitForTimeout(400);
  assert.equal((await player.save()).battle.turn, 1, 'a tap fired under a fine aim');
  await page.mouse.move(100, 560);
  await page.mouse.down();
  await page.mouse.move(130, 560, { steps: 6 });
  await page.mouse.move(130, 40, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  assert.equal((await player.save()).battle.turn, 1, 'letting go at the top of the screen fired');
  await player.fireAt({ x: 150, y: 520 });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === 2);
  await player.ready();
  pass('a fine aim turned the sling from anywhere');

  const { battle: upright } = await player.save();
  const turnCard = page.locator('#turn');
  assert.equal(await turnCard.isVisible(), false);
  await page.setViewportSize({ width: 844, height: 390 });
  await turnCard.waitFor();
  await page.setViewportSize(player.screen);
  await turnCard.waitFor({ state: 'hidden' });
  await player.fireAt({ x: 150, y: 520 });
  await page.waitForFunction((t) => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === t, upright.turn + 1);
  await player.ready();
  pass('asked to turn a phone that was on its side, and went on after');
  assert.deepEqual(player.errors, [], 'the page had errors with the options');

  // How finely the field is drawn, changed in the middle of a chamber.
  const sharp = await open({ scale: 3, save: saves.begin(start), options: { quality: 'high' } });
  const across = () => sharp.page.evaluate(() => document.getElementById('game').width / innerWidth);
  await sharp.tap('continue');
  await sharp.on('chamber');
  await sharp.ready();
  assert.equal(await across(), 3);
  await sharp.tap('pause');
  await sharp.tap('options');
  await sharp.tap('quality-low');
  await sharp.tap('close');
  await sharp.tap('resume');
  await sharp.page.waitForFunction(() => document.getElementById('game').width === innerWidth * 1.5);
  assert.equal((await sharp.options()).quality, 'low');
  await sharp.shoot();
  await sharp.ready();
  assert.deepEqual(sharp.errors, [], 'the page had errors with the field drawn light');
  await sharp.page.context().close();
  pass('the field drawn lighter from the next frame on');

  // Not there, and nothing is lost by it.
  await page.route('**/assets/options-*.js', (route) => route.abort());
  await page.reload();
  await player.on('title');
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.tap('pause');
  await player.tap('options');
  await page.locator('.panel', { hasText: 'The light does not reach' }).waitFor();
  await player.tap('no');
  await player.tap('resume');
  await page.context().close();
  pass('options that could not be fetched led back to the pause');

  // Everything as large as it goes on the smallest phone.
  const small = await open({ screen: { width: 360, height: 640 }, scale: 1, save: laden(saves), options: { largeText: true, boldOrbs: true, bigSigils: true } });
  await checkTargets(small, 'title with larger text');
  await small.tap('options');
  await small.page.locator('.options').waitFor();
  await checkTargets(small, 'options with larger text');
  await small.tap('backup');
  await checkTargets(small, 'backup with larger text');
  await small.page.fill('[data-id=paste]', old);
  await small.tap('take');
  await checkTargets(small, 'asking about an import with larger text');
  await small.tap('no');
  await small.tap('close');
  await small.tap('close');
  await small.tap('continue');
  await small.on('map');
  await checkTargets(small, 'map with larger text');
  await small.tap('menu');
  await checkTargets(small, 'menu with larger text');
  await small.tap('close');
  await small.tap('choir-lantern');
  await small.tap('go');
  await small.on('lantern');
  await checkTargets(small, 'lantern with larger text');
  for (const screen of ['levelup', 'equipment']) {
    await small.tap(screen);
    await small.on(screen);
    await checkTargets(small, `${screen} with larger text`);
    await small.tap('back');
    await small.on('lantern');
  }
  for (const [node, screen] of [['poor-box', 'merchant'], ['cold-forge', 'smith'], ['unclaimed-stalls', 'oaths']]) {
    await small.tap('leave');
    await small.on('map');
    await small.tap(node);
    await small.tap('go');
    await small.on(screen);
    await checkTargets(small, `${screen} with larger text`);
  }
  await small.replaceSave(saves.nearlyWon(saves.at('narthex', 'door-lantern')));
  await small.tap('continue');
  await small.on('chamber');
  await small.ready();
  await small.tap('pause');
  await checkTargets(small, 'pause with larger text');
  await small.tap('resume');
  assert.equal(await playToEnd(small), 'won');
  await small.page.locator('[data-id=onward]').waitFor();
  await checkTargets(small, 'victory with larger text');
  assert.deepEqual(small.errors, [], 'the page had errors with larger text');
  await small.page.context().close();
  pass('every control fits at 360x640 with larger text');
}

/** With a mouse and keys and no touch, at a desk. */
async function desk({ open, game }) {
  const saves = makeSaves(game);
  const start = saves.begin(saves.at('narthex', 'door-lantern', { hints: { on: false, seen: [] } }));
  start.battle.player.health = 40;
  const player = await open({ screen: { width: 1280, height: 800 }, scale: 1, touch: false, save: start });
  const { page } = player;
  const turn = async (n) => {
    await page.waitForFunction((t) => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === t, n);
    await player.ready();
  };
  // How many locks on the screen are held.
  await page.evaluate(() => {
    window.locks = 0;
    const request = async () => (window.locks++, { released: false, release: async () => void window.locks-- });
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  });
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await page.waitForFunction(() => window.locks === 1);
  await page.locator('.chamber .keys').waitFor();

  const { field, unit } = player.layout(start.battle);
  await page.mouse.move(700, 300);
  const expected = structuredClone(start.battle);
  game.battle.act(expected, { kind: 'fire', angle: game.aimAt({ x: (700 - field.x) / unit, y: (300 - field.y) / unit }) });
  await page.mouse.click(700, 300);
  await turn(1);
  assert.deepEqual((await player.save()).battle, expected, 'a click did not fire where the mouse was');
  await page.mouse.move(1200, 780);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(150);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await turn(2);
  await page.keyboard.press('ArrowUp');
  await turn(3);
  const { loaded, player: hurt } = (await player.save()).battle;
  await page.keyboard.press('q');
  await player.ready();
  assert.equal((await player.save()).battle.player.phials, hurt.phials - 1, 'Q drank nothing');
  await page.keyboard.press('s');
  await player.ready();
  const swapped = (await player.save()).battle;
  assert.deepEqual(swapped.queue[0], loaded, 'S did not swap');
  await page.keyboard.press('Escape');
  await page.locator('.panel').waitFor();
  await page.waitForFunction(() => window.locks === 0);
  await checkTargets(player, 'pause at a desk');
  const panel = await page.locator('.panel').boundingBox();
  assert.ok(panel.x >= field.x + unit * game.COLS, 'the pause panel is over the field');
  await player.tap('options');
  await page.locator('.options .keys').waitFor();
  await checkTargets(player, 'options at a desk');
  await page.keyboard.press('Escape');
  await page.locator('[data-id=resume]').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.panel').count(), 0);
  await page.waitForFunction(() => window.locks === 1);
  assert.deepEqual((await player.save()).battle, swapped);
  pass('a chamber played with a mouse, and with keys');

  await player.replaceSave(start);
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  assert.equal(await page.locator('.chamber .keys').isVisible(), false, 'the keys were shown twice');
  await player.replaceSave(laden(saves));
  await player.tap('continue');
  await player.on('map');
  await checkTargets(player, 'map at a desk');
  await player.tap('choir-lantern');
  await player.tap('go');
  await player.on('lantern');
  await checkTargets(player, 'lantern at a desk');
  await player.tap('equipment');
  await player.on('equipment');
  await player.tap('charm-0');
  await player.on('pick');
  await checkTargets(player, 'pick at a desk');
  assert.deepEqual(player.errors, [], 'the page had errors at a desk');
  pass('every control is on the screen at 1280x800');
}

async function run({ open, game }) {
  const saves = makeSaves(game);
  const player = await open({ query: '?seed=11', scale: 1 });
  const { page } = player;

  // A new game, and the first Lantern.
  assert.equal(await page.locator('[data-id=continue]').count(), 0, 'Continue is offered with no save');
  await checkTargets(player, 'title');
  await player.tap('new');
  await player.on('origins');
  await checkTargets(player, 'origins');
  await player.tap('back');
  await player.on('title');
  assert.equal(await player.save(), null, 'a Vigil began without an origin');
  await player.tap('new');
  await player.on('origins');
  await player.tap('begin');
  await player.on('map');
  await checkTargets(player, 'map');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('rest');
  await page.locator('.banner', { hasText: 'Lantern Kindled' }).waitFor();
  assert.deepEqual((await player.save()).progress.chapel.kindled, ['door-lantern']);
  await checkTargets(player, 'lantern');
  await player.tap('leave');
  await player.on('map');
  pass('new game, Lantern kindled');

  // Into the first chamber, and out of the tab in the middle of it.
  await player.tap('narthex');
  await player.tap('go');
  await player.on('chamber');
  await checkTargets(player, 'chamber');
  assert.equal(await player.ready(), 'playing');
  // The first hint, which must not be in the way of the first shot.
  await player.hint('Drag to aim');
  assert.deepEqual((await player.save()).hints.seen, ['aim']);
  const expected = await player.shoot();
  // Reloaded with the shot still in the air: the turn has been taken all the same.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ashen-vigil:save')).battle.turn === 1);
  assert.deepEqual((await player.save()).battle, expected, 'the shot fired is not the one that was aimed');
  await page.reload();
  await player.on('title');
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  assert.deepEqual((await player.save()).battle, expected, 'the battle changed over a reload');
  pass('reloaded mid-chamber, resumed on the same turn');

  // Pause, and a sound level that is still there later.
  await player.tap('pause');
  await checkTargets(player, 'pause');
  await player.tap('options');
  await page.locator('[data-id=music]').fill('25');
  await page.locator('[data-id=music]').dispatchEvent('change');
  // Hints off, and on again from the first.
  await player.tap('hints');
  assert.equal((await player.save()).hints.on, false);
  await player.tap('hints');
  assert.deepEqual((await player.save()).hints, { on: true, seen: [] });
  await player.tap('close');
  await player.tap('resume');
  const options = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen-vigil:options')));
  assert.equal(options.levels.music, 0.25);
  await player.hint('Three of one humour');
  pass('paused, sound level saved, hints given and given again');

  // Won by playing it.
  assert.equal(await playToEnd(player), 'won');
  await player.on('victory');
  const won = await player.save();
  assert.deepEqual(won.progress.chapel.cleared, ['narthex']);
  assert.ok(won.character.motes > 0 && won.battle === null);
  await page.locator('[data-id=onward]').waitFor();
  await checkTargets(player, 'victory');
  await player.tap('onward');
  await player.on('map');
  pass(`the Narthex won, ${won.character.motes} motes`);

  // Back to the Lantern with motes for one level but not two, seeded.
  const purse = game.levelCost(1) + game.levelCost(2) - 1;
  await player.replaceSave({ ...won, character: { ...won.character, motes: purse } });
  await player.tap('continue');
  await player.on('map');
  await player.tap('door-lantern');
  await player.tap('go');
  await page.getByRole('button', { name: 'Sit by the Lantern' }).tap();
  await player.on('lantern');
  await player.tap('levelup');
  await player.on('levelup');
  await checkTargets(player, 'levelup');
  await player.tap('might');
  await player.tap('confirm');
  const levelled = await player.save();
  assert.equal(levelled.character.level, 2);
  assert.equal(levelled.character.stats.might, won.character.stats.might + 1);
  assert.equal(levelled.character.motes, purse - game.levelCost(1));
  // Not enough for a second: the button says so and does nothing.
  await page.locator('[data-id=confirm]').tap({ force: true });
  const spent = await player.save();
  assert.deepEqual(spent.character, levelled.character, 'a level was bought without the motes');
  await player.tap('back');
  await player.on('lantern');
  await player.tap('rest');
  assert.deepEqual((await player.save()).progress.chapel.cleared, [], 'resting did not fill the chambers');
  pass(`levelled to ${spent.character.level}, rested`);

  // Abandoned, which is a death: the motes stay in the chamber.
  await player.tap('leave');
  await player.on('map');
  await player.tap('narthex');
  await player.tap('go');
  await player.on('chamber');
  await player.ready();
  await player.tap('pause');
  await player.tap('abandon');
  await player.tap('no');
  await player.tap('abandon');
  assert.ok((await player.save()).battle, 'abandoned without a yes');
  await player.tap('yes');
  await player.on('death');
  const dead = await player.save();
  assert.deepEqual(dead.remnant, { area: 'chapel', node: 'narthex', motes: spent.character.motes });
  assert.equal(dead.tally.deaths, 1);
  await page.locator('.lesson', { hasText: 'Your motes hang where you fell' }).waitFor();
  assert.equal(dead.character.motes, 0);
  await page.locator('[data-id=onward]').waitFor();
  await checkTargets(player, 'death');
  await player.tap('onward');
  await player.on('lantern');
  pass('abandoned: a death, a remnant, awake at the Lantern');

  // Gone back for.
  await player.tap('leave');
  await player.on('map');
  assert.equal(await page.locator('[data-id=narthex] .remnant').count(), 1, 'the remnant is not on the map');
  await player.tap('narthex');
  await player.tap('go');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('.banner', { hasText: 'Motes Reclaimed' }).waitFor();
  const reclaimed = await player.save();
  assert.equal(reclaimed.remnant, null);
  assert.ok(reclaimed.character.motes > spent.character.motes);
  await player.tap('onward');
  await player.on('map');
  pass('motes reclaimed');

  // The Gloam: they act, the turn they act on survives a reload, and they can be killed.
  await player.replaceSave(saves.at('narthex', 'door-lantern', { cleared: ['narthex'] }));
  await player.tap('continue');
  await player.on('map');
  let acted = false;
  let tries = 0;
  for (let result = ''; result !== 'won'; tries++) {
    assert.ok(tries < TRIES, `the nave was lost ${TRIES} times`);
    if (result === 'lost') {
      await player.tap('onward');
      await player.on('lantern');
      await player.replaceSave(saves.progressed(await player.save(), { cleared: ['narthex'] }));
      await player.tap('continue');
      await player.on('map');
    }
    await player.tap('nave');
    await player.tap('go');
    await player.on('chamber');
    for (let turn = 0; turn < 3 && !acted && (await player.ready()) === 'playing' && (await player.save()).battle; turn++) {
      // Miss on purpose until something has struck.
      await player.shoot((after) => (after.phase === 'playing' ? -after.player.health : -1e6));
      const { battle } = await player.save();
      acted = battle !== null && battle.player.health < battle.player.maxHealth;
      if (!acted) continue;
      await page.reload();
      await player.on('title');
      await player.tap('continue');
      await player.on('chamber');
      await player.ready();
      assert.deepEqual((await player.save()).battle, battle, 'a battle with the Gloam in it changed over a reload');
    }
    result = await playToEnd(player);
  }
  assert.ok(acted, 'no Gloam ever struck');
  assert.ok((await player.save()).progress.chapel.cleared.includes('nave'));
  await player.tap('onward');
  await player.on('map');
  pass(`the nave won against the Gloam${tries > 1 ? `, at try ${tries}` : ''}`);

  // The boss door, by the last path, and the Chandler with one blow left in it.
  const all = game.AREAS.chapel.nodes.filter((n) => game.hasChamber(n) && n.kind !== 'boss').map((n) => n.id);
  await player.replaceSave(saves.at('sextons-walk', 'font', { cleared: all, kindled: ['door-lantern', 'choir-lantern'] }));
  await player.tap('continue');
  await player.on('map');
  await player.tap('chandlers-door');
  await page.locator('.card', { hasText: 'Slay the Chandler' }).waitFor();
  await player.tap('go');
  await player.on('chamber');
  assert.equal(await player.ready(), 'playing');
  const atDoor = await player.save();
  assert.equal(atDoor.at, 'chandlers-door');
  assert.equal(atDoor.from, 'bell-rope', 'the walk skipped a chamber');
  for (let turn = 0; turn < 3; turn++) {
    await player.shoot();
    assert.equal(await player.ready(), 'playing');
  }
  await player.replaceSave(saves.nearlySlain(saves.at('chandlers-door', 'bell-rope', { cleared: all })));
  await player.tap('continue');
  await player.on('chamber');
  assert.equal(await playToEnd(player), 'won');
  await page.locator('.banner', { hasText: 'Vigil Kept' }).waitFor();
  const kept = await player.save();
  assert.deepEqual(kept.progress.chapel.slain, ['chandler']);
  // Which card follows depends on whether there is anywhere to go down to.
  const [closing, line] = game.areaBelow('chapel') ? ['descent', 'down'] : ['closing', 'shut'];
  await player.tap('onward');
  await player.on(closing);
  await page.getByText(game.WORDS.chapel.descent[line]).waitFor();
  await page.waitForTimeout(1000);
  await checkTargets(player, 'closing');
  await player.tap('onward');
  await player.on('map');
  pass('reached the boss door, and the Chandler fell');

  // Lost at the vigil line, not by asking.
  await player.replaceSave(saves.nearlyLost(saves.withMotes(saves.at('narthex', 'door-lantern'), 50)));
  await player.tap('continue');
  await player.on('chamber');
  await player.ready();
  await player.shoot((after) => (after.phase === 'lost' ? 1 : 0));
  await player.on('death');
  assert.equal((await player.save()).remnant.motes, 50);
  await player.tap('onward');
  await player.on('lantern');
  pass('killed by the vigil line');

  // A battle this version cannot read costs the battle, not the game.
  await player.replaceSave({ ...saves.begin(saves.at('narthex', 'door-lantern')), battle: { phase: 'playing' } });
  await player.tap('continue');
  await player.on('map');
  assert.equal(await page.getByRole('button', { name: 'Enter' }).count(), 1);
  pass('an unreadable battle can be entered afresh');

  // A new version is offered where it can do no harm.
  const offer = page.locator('.offer');
  await page.evaluate(() => dispatchEvent(new CustomEvent('vigil:update-ready')));
  await offer.waitFor();
  await player.tap('go');
  await player.on('chamber');
  assert.equal(await offer.isVisible(), false, 'the update is offered mid-chamber');
  await page.reload();
  await player.on('title');
  pass('update offered on the map and not in a chamber');

  // Beginning again asks first.
  await player.tap('new');
  await player.tap('no');
  assert.ok((await player.save()).battle, 'the save was overwritten without a yes');
  await player.tap('new');
  await player.tap('yes');
  await player.on('origins');
  assert.ok((await player.save()).battle, 'the save was overwritten before an origin was chosen');
  await player.tap('begin');
  await player.on('map');
  assert.deepEqual((await player.save()).progress, {});
  pass('a new Vigil asks before it overwrites');
  await gear(player, game, saves);
  await useGear(player, game, saves);
  await met(player, game, saves);
  await sworn(player, game, saves);
  await oldSave(player, game);
  await given(player, game, saves);
  assert.deepEqual(player.errors, [], 'the page had errors');
  await page.context().close();

  // The smallest phone, with everything on show.
  const small = await open({ screen: { width: 360, height: 640 }, scale: 1, save: saves.withMotes(saves.at('door-lantern', null), 900) });
  await checkTargets(small, 'title at 360x640');
  await small.tap('continue');
  await small.on('map');
  await checkTargets(small, 'map at 360x640');
  await small.tap('door-lantern');
  await small.tap('go');
  await small.on('lantern');
  await checkTargets(small, 'lantern at 360x640');
  await small.tap('levelup');
  await small.on('levelup');
  await checkTargets(small, 'levelup at 360x640');
  await small.tap('back');
  await small.on('lantern');
  await small.tap('equipment');
  await small.on('equipment');
  await checkTargets(small, 'equipment at 360x640');
  await small.replaceSave(laden(saves));
  for (const [node, screen] of [['poor-box', 'merchant'], ['cold-forge', 'smith'], ['unclaimed-stalls', 'oaths'], ['last-pew', 'wanderer']]) {
    await small.tap(node === 'poor-box' ? 'continue' : 'leave');
    await small.on('map');
    await small.tap(node);
    await small.tap('go');
    await small.on(screen);
    await checkTargets(small, `${screen} at 360x640`);
    if (screen !== 'oaths') continue;
    await small.tap('oath-abstainers');
    await small.on('oath');
    await checkTargets(small, 'oath at 360x640');
    await small.tap('back');
    await small.on('oaths');
  }
  await small.replaceSave(saves.nearlySlain(saves.kitted(saves.at('chandlers-door', 'bell-rope'), { oath: 'gilders', oaths: { gilders: { rank: 1, counts: {} } } })));
  await small.tap('continue');
  await small.on('chamber');
  await small.ready();
  await small.tap('pause');
  await checkTargets(small, 'pause at 360x640');
  await small.tap('oath');
  await checkTargets(small, 'the oath at 360x640');
  await small.tap('close');
  await small.tap('resume');
  assert.equal(await playToEnd(small), 'won');
  await small.page.locator('[data-id=onward]').waitFor();
  await checkTargets(small, 'victory at 360x640');
  await small.tap('onward');
  await small.on(closing);
  await small.page.waitForTimeout(1000);
  await checkTargets(small, 'closing at 360x640');
  assert.deepEqual(small.errors, [], 'the page had errors at 360x640');
  pass('every control fits at 360x640');
}

const started = Date.now();
try {
  const plays = { run, turned, far, unreachable, deepwell, options, desk, below };
  const [only] = process.argv.slice(2).filter((a) => a !== '--');
  for (const [name, play] of Object.entries(plays)) if (!only || only === name) await withGame(play, { proving: play === below });
  console.log(`e2e passed in ${Math.round((Date.now() - started) / 1000)} s`);
} catch (error) {
  console.error('e2e FAILED\n', error);
  process.exitCode = 1;
}
