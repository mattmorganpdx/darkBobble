// Plays the built game from the title to the grave and back, by touch, in headless Chrome. Software rendering only.
// Usage: pnpm e2e
import assert from 'node:assert/strict';
import { makeSaves, withGame } from './lib/game.mjs';

/** Turns the bot may take over a chamber. It needs about ten. */
const TURNS = 60;
/** Goes the bot may have at a chamber that can be lost. It wins nine in ten. */
const TRIES = 4;

const pass = (message) => console.log(`  ok  ${message}`);

/** Every control that can be pressed is on the screen and large enough for a thumb. */
async function checkTargets(player, where) {
  const { width, height } = player.screen;
  const buttons = await player.page.evaluate(() =>
    [...document.querySelectorAll('#ui button')]
      .filter((b) => b.checkVisibility({ visibilityProperty: true }) && !b.closest('[inert]'))
      .map((b) => ({ id: b.dataset.id, ...b.getBoundingClientRect().toJSON() })),
  );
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

async function run({ open, game }) {
  const saves = makeSaves(game);
  const player = await open({ query: '?seed=11', scale: 1 });
  const { page } = player;

  // A new game, and the first Lantern.
  assert.equal(await page.locator('[data-id=continue]').count(), 0, 'Continue is offered with no save');
  await checkTargets(player, 'title');
  await player.tap('new');
  await player.on('map');
  await checkTargets(player, 'map');
  await player.tap('go');
  await player.on('lantern');
  await player.tap('rest');
  await page.locator('.banner', { hasText: 'Lantern Kindled' }).waitFor();
  assert.deepEqual((await player.save()).kindled, ['door-lantern']);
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
  await page.locator('[data-id=music]').fill('25');
  await page.locator('[data-id=music]').dispatchEvent('change');
  await player.tap('resume');
  const options = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen-vigil:options')));
  assert.equal(options.levels.music, 0.25);
  pass('paused, sound level saved');

  // Won by playing it.
  assert.equal(await playToEnd(player), 'won');
  await player.on('victory');
  const won = await player.save();
  assert.deepEqual(won.cleared, ['narthex']);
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
  assert.deepEqual((await player.save()).cleared, [], 'resting did not fill the chambers');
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
      await player.replaceSave({ ...(await player.save()), cleared: ['narthex'] });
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
  assert.ok((await player.save()).cleared.includes('nave'));
  await player.tap('onward');
  await player.on('map');
  pass(`the nave won against the Gloam${tries > 1 ? `, at try ${tries}` : ''}`);

  // The boss door, by the last path, and the Chandler with one blow left in it.
  const all = game.AREAS.chapel.nodes.filter((n) => n.kind !== 'lantern' && n.kind !== 'boss').map((n) => n.id);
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
  assert.deepEqual(kept.bossesSlain, ['chandler']);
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
  await player.on('map');
  assert.deepEqual((await player.save()).kindled, []);
  pass('a new Vigil asks before it overwrites');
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
  assert.deepEqual(small.errors, [], 'the page had errors at 360x640');
  pass('every control fits at 360x640');
}

const started = Date.now();
try {
  await withGame(run);
  console.log(`e2e passed in ${Math.round((Date.now() - started) / 1000)} s`);
} catch (error) {
  console.error('e2e FAILED\n', error);
  process.exitCode = 1;
}
