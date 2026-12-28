// Serves the built game to headless Chrome and drives it as a player would. Software rendering only, never the GPU.
// Node gets the game's own modules too, to prepare saves and to choose shots: the page needs no back door.
import { chromium } from 'playwright-core';
import { build, createServer, preview } from 'vite';

export const PHONE = { width: 390, height: 844 };
const SAVE_KEY = 'ashen-vigil:save';
const OPTIONS_KEY = 'ashen-vigil:options';

/** The game's modules, loaded from source. */
export async function loadModules() {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const load = (path) => vite.ssrLoadModule(path);
  await load('/src/areas/every.ts');
  const [sim, ...rest] = await Promise.all(
    ['sim/battle', 'data/slings', 'data/rites', 'data/charms', 'data/oaths', 'data/enemies', 'ui/oath-words', 'world/oaths', 'world/run', 'world/area', 'world/gear', 'world/types', 'world/progress', 'world/gains', 'world/travel', 'world/wanderers', 'world/messages', 'world/scale', 'world/deepwell', 'world/spoils', 'world/place', 'world/floors', 'world/draws', 'world/records', 'data/deepwell', 'data/wanderers/index', 'data/origins', 'ui/gear-words', 'data/areas/index', 'world/character', 'sim/types', 'sim/grid', 'render/layout', 'input/aim'].map((m) => load(`/src/${m}.ts`)),
  );
  return { modules: { ...Object.assign({}, ...rest), battle: sim.battle }, close: () => vite.close() };
}

/** Where the game with the proving ground in it is built (src/testing/proving.ts). */
const PROVING_DIR = 'node_modules/.proving';

/**
 * Runs `play` with a page factory, and closes everything after it. With `proving`, the game is built again with a second
 * area under the Chapel, which is not in `src/areas`, and both the page and Node have that one.
 * @param {(tools: { open: (options?: object) => Promise<Player>, game: Record<string, any> }) => Promise<void>} play
 */
export async function withGame(play, { proving = false } = {}) {
  const opened = [];
  try {
    if (proving) {
      process.env.VITE_PROVING = '1';
      opened.push(() => delete process.env.VITE_PROVING);
      await build({ logLevel: 'error', build: { outDir: PROVING_DIR, emptyOutDir: true } });
    }
    const { modules, close } = await loadModules();
    opened.push(close);
    const server = await preview({ ...(proving && { build: { outDir: PROVING_DIR } }), preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
    opened.push(() => server.close());
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    opened.push(() => browser.close());
    const open = async ({ screen = PHONE, scale = 2, save = null, query = '', insets = null, options = null, touch = true } = {}) => {
      // The worker is tested by offline-check. Here it would only serve a page behind the test's back.
      const context = await browser.newContext({ viewport: screen, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch && Math.min(screen.width, screen.height) < 700, serviceWorkers: 'block' });
      const page = await context.newPage();
      const player = new Player(page, modules, screen);
      player.touch = touch;
      if (insets) {
        await page.addInitScript(({ top, bottom }) => {
          addEventListener('DOMContentLoaded', () => {
            document.documentElement.style.setProperty('--safe-top', `${top}px`);
            document.documentElement.style.setProperty('--safe-bottom', `${bottom}px`);
          });
        }, insets);
      }
      await page.goto(`${server.resolvedUrls.local[0]}${query}`);
      player.mirrored = !!options?.leftHanded;
      // How fast this machine draws is not to change what is drawn, nor hold a play up while everything is painted again.
      await page.evaluate(([key, text]) => localStorage.setItem(key, text), [OPTIONS_KEY, JSON.stringify({ quality: 'high', ...options })]);
      if (!save) await page.reload();
      if (save) await player.replaceSave(save);
      await player.on('title');
      return player;
    };
    await play({ open, game: modules });
  } finally {
    for (const close of opened.reverse()) await close();
  }
}

export class Player {
  errors = [];
  /** Whether the left-handed layout is on, for finding things on the canvas. */
  mirrored = false;
  touch = true;

  constructor(page, game, screen) {
    this.page = page;
    this.game = game;
    this.screen = screen;
    page.on('pageerror', (e) => this.errors.push(`page error: ${e.stack ?? e}`));
    page.on('console', (m) => m.type() === 'error' && this.errors.push(`console: ${m.text()}`));
  }

  /** Waits for a screen to be up with no fade over it. */
  async on(name) {
    await this.page.waitForSelector(`#ui[data-screen="${name}"][data-fading="false"]`, { state: 'attached', timeout: 20_000 });
  }

  /** Taps a control by its `data-id`, or clicks it where there is no touch. */
  async tap(id) {
    const control = this.page.locator(`#ui [data-id="${id}"]`);
    await (this.touch ? control.tap({ timeout: 15_000 }) : control.click({ timeout: 15_000 }));
  }

  options() {
    return this.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), OPTIONS_KEY);
  }

  save() {
    return this.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  }

  /** Waits for a first-time hint that begins like this. */
  async hint(text) {
    await this.page.locator('.hint.up', { hasText: text }).waitFor({ timeout: 15_000 });
  }

  /** Puts a save in place and loads the game from it. */
  async replaceSave(state) {
    await this.page.evaluate(([key, text]) => localStorage.setItem(key, text), [SAVE_KEY, JSON.stringify(state)]);
    await this.page.reload();
    await this.on('title');
  }

  /** Waits until the renderer has shown everything. Returns `playing`, `won` or `lost`. */
  async ready() {
    await this.page.waitForSelector('#ui[data-busy="false"]', { state: 'attached', timeout: 20_000 });
    return this.page.getAttribute('#ui', 'data-phase');
  }

  /** Drags to a point in the field and lets go. */
  async fireAt({ x, y }) {
    const { mouse } = this.page;
    await mouse.move(this.screen.width / 2, y + 40);
    await mouse.down();
    await mouse.move(x, y, { steps: 3 });
    await mouse.up();
  }

  /** Drinks a phial if one is wanted and left, by tapping them on the canvas. */
  async drinkIfHurt() {
    const { battle } = await this.save();
    const { player } = battle;
    if (player.phials === 0 || player.health >= player.maxHealth * 0.45) return false;
    const { x, y, h } = this.layout(battle).phials;
    await this.page.touchscreen.tap(x + 24, y + h / 2);
    await this.ready();
    return true;
  }

  /** Touches a rite, by slot, or an item, by name, where the chamber draws it. `held` is what was carried in. */
  async press(control, held) {
    const { battle } = await this.save();
    const { rites, items } = this.game.controlsFor(this.layout(battle), battle.loadout.rites.length, held);
    const { x, y, w, h } = typeof control === 'number' ? rites[control] : items.find((i) => i.item === control);
    await this.page.touchscreen.tap(x + w / 2, y + h / 2);
  }

  /** Touches the messages on the walls, one after another, and gives back what each says. */
  async readWalls() {
    const { area, at, cycle, battle } = await this.save();
    const { well } = await this.save();
    const marks = well.run ? this.game.marksOn(well.run.seed, well.run.cleared + 1) : this.game.marksIn(area, at, cycle);
    const said = [];
    for (const { x, y, w, h } of this.game.marksFor(this.layout(battle), marks)) {
      await this.page.touchscreen.tap(x + w / 2, y + h / 2);
      await this.page.locator('.scratched.up').waitFor();
      said.push(await this.page.locator('.scratched').innerText());
    }
    return said;
  }

  /** Where things are on the canvas, for the battle in this save. */
  layout({ goal }) {
    const { width, height } = this.screen;
    return this.game.layoutFor(width, height, { top: 0, right: 0, bottom: 0, left: 0 }, goal.kind === 'boss', this.mirrored);
  }

  /**
   * Fires the shot that comes out best by `worth`, tried on copies of the saved battle.
   * @param {(after: object, events: object[]) => number} worth
   */
  async shoot(worth = freed) {
    const best = await this.bestShot(worth);
    await this.fireAt(best.point);
    return best.after;
  }

  /** Where to let go for the shot that comes out best by `worth`, and the battle after it. */
  async bestShot(worth = freed) {
    const { battle, aimAt } = this.game;
    const { battle: state } = await this.save();
    const { width } = this.screen;
    const layout = this.layout(state);
    let best = null;
    // Along a line above the sling, then down both sides for the flat angles.
    const y = Math.round(layout.vigilY - layout.unit * 3);
    const points = [];
    for (let x = 8; x < width - 8; x += 5) points.push({ x, y });
    for (const x of [8, width - 9]) for (let down = y; down < layout.sling.y - 30; down += 8) points.push({ x, y: down });
    for (const point of points) {
      const angle = aimAt({ x: (point.x - layout.field.x) / layout.unit, y: (point.y - layout.field.y) / layout.unit });
      const after = structuredClone(state);
      const events = battle.act(after, { kind: 'fire', angle });
      if (events.length === 0) continue;
      const score = worth(after, events);
      if (!best || score > best.score) best = { point, score, after };
    }
    return best;
  }
}

/** Souls and stones out of the clot, harm to the Gloam and none to the player, and a win above all. */
export function freed(after, events) {
  if (after.phase !== 'playing') return after.phase === 'won' ? 1e6 : -1e6;
  // A shot can break something before it lands, or land twice: count the highest place it came to rest.
  const landed = events.filter((e) => e.kind === 'attach').map((e) => e.at.row - after.scroll);
  let total = after.player.health / 5 - (after.goal.kind === 'clear' || landed.length === 0 ? 0 : Math.min(...landed)) / 10;
  for (const e of events) {
    if (e.kind === 'pop') total += e.cells.length;
    if (e.kind === 'fall') total += e.cells.length * 2;
    if (e.kind === 'miss') total -= 1;
    if (e.kind === 'hurt') total += e.amount / 5;
    if (e.kind === 'slain') total += 15;
    if (e.kind === 'stagger') total += 10;
    if (e.kind === 'collect') total += 10;
  }
  return total;
}

/** Saves for reaching a screen or an ending without playing all the way to it. */
export function makeSaves(game) {
  const { newGame, travel, enterChamber, battle, rowLength, REST_ROW, VIGIL_ROW } = game;
  /** Changes how far an area has been come through: the one the save is in, unless told. */
  const progressed = (state, change, area = state.area) => ({ ...state, progress: game.withProgress(state, change, area) });
  /** In the Chapel, with the first Lantern lit. What an area keeps may be given with the rest. */
  const at = (node, from, { kindled = ['door-lantern'], cleared = [], shortcuts = [], slain = [], opened = [], ...over } = {}) =>
    progressed({ ...newGame('lampwright', 7), at: node, from, ...over }, { kindled, cleared, shortcuts, slain, opened });
  /** With what is given once in all the areas above this one: nobody comes to it without. */
  const comeBy = (character, area) => {
    const above = Object.values(game.AREAS).filter(({ depth }) => depth < game.AREAS[area].depth);
    const past = { kindled: [], cleared: [], shortcuts: [], slain: ['its boss'], opened: [] };
    return game.earned(1, Object.fromEntries(above.map(({ id }) => [id, past]))).reduce((c, { gain, from }) => game.give(c, gain, from), character);
  };
  /** Come to a place in any area by the shortest way, at the level and with the sling the area is made for, with nothing on and no hints. */
  const inArea = (area, node, { kindled = [], cleared = [], shortcuts = [], slain = [], opened = [], progress = {}, ...over } = {}) => {
    const { start, edges } = game.AREAS[area];
    const state = newGame('lampwright', 7);
    const character = comeBy(state.character, area);
    for (character.level = 1; character.level < game.levelsAt(game.AREAS[area]).enter; character.level++) character.stats[character.level % 2 ? 'vigor' : 'might']++;
    character.sling = { ...character.sling, plus: game.levelsAt(game.AREAS[area]).plus };
    const from = edges.flatMap(([a, b]) => (b === node ? [a] : a === node ? [b] : []))[0];
    const { maxHealth } = game.loadoutOf(character);
    return progressed(
      { ...state, character, area, at: node, from: node === start ? null : from, lastLantern: start, carried: { ...state.carried, health: maxHealth, phials: character.phialsMax }, hints: { on: false, seen: [] }, progress, ...over },
      { kindled: [...new Set([start, ...kindled])], cleared, shortcuts, slain, opened },
    );
  };
  /** The Chandler dead, and the boards off the well. `lit` is the floor over the deepest Lantern lit in it. */
  const pastTheChandler = ({ lit = 0, ...over } = {}) => {
    const all = game.AREAS.chapel.nodes.filter((n) => game.hasChamber(n)).map((n) => n.id);
    const state = inArea('chapel', 'well-head', { kindled: ['door-lantern', 'choir-lantern'], cleared: all, slain: ['chandler'], ...over });
    return { ...state, lastLantern: 'choir-lantern', well: { ...state.well, dug: lit > 0 ? 1 : 0, lit } };
  };
  /** In the Deepwell, with this many floors cleared, from a run begun under floor `began`. */
  const inWell = (state, cleared, began = 0) => {
    const next = game.enterWell({ ...state, well: { ...state.well, lit: Math.max(state.well.lit, began) } }, began);
    return { ...next, well: { ...next.well, lit: Math.max(next.well.lit, cleared - (cleared % 5)), run: { ...next.well.run, cleared, turns: 11 * (cleared - began) } } };
  };
  const withMotes = (state, motes, lifetimeMotes = motes) => ({ ...state, character: { ...state.character, motes, lifetimeMotes } });
  /** Changes to the character. `inventory` is added to what there is. */
  const kitted = (state, { inventory, ...over }) => ({ ...state, character: { ...state.character, ...over, inventory: { ...state.character.inventory, ...inventory } } });
  const begin = (state) => {
    const { state: next, chamber, loadout, carried, seed } = state.well.run ? game.enterFloor(state) : enterChamber(state);
    return { ...next, battle: battle.start(chamber, loadout, carried, seed) };
  };
  /** Two orbs left and the third in the sling: any shot between them wins, whatever the goal was. */
  const nearlyWon = (state) => {
    const row = new Array(rowLength(0)).fill(null);
    row[3] = row[4] = { kind: 'orb', humour: 'gilt' };
    const next = begin(state);
    // Every relic counts as cut loose already.
    for (const cell of next.battle.rows.flat()) if (cell?.relic === 'motes' || cell?.relic === 'remnant') next.battle.player.motes += cell.value;
    Object.assign(next.battle, { goal: { kind: 'clear' }, rows: [row], enemies: [], scroll: 0, pressed: 0, loaded: { kind: 'orb', humour: 'gilt' } });
    return next;
  };
  /** A chest hanging from the last two orbs, and the third in the sling: a shot beside them cuts it loose and wins. */
  const chestLoose = (state) => {
    const next = begin(state);
    const chest = next.battle.rows.flat().find((cell) => cell?.relic === 'chest');
    const [ceiling, under] = [0, 1].map((row) => new Array(rowLength(row)).fill(null));
    ceiling[3] = ceiling[4] = { kind: 'orb', humour: 'gilt' };
    under[3] = chest;
    Object.assign(next.battle, { rows: [ceiling, under], enemies: [], scroll: 0, pressed: 0, loaded: { kind: 'orb', humour: 'gilt' } });
    return next;
  };
  /** As `nearlyWon`, but it is won by a cache hung from those two, and the phial of the place still hangs in the corner. */
  const phialLeft = (state) => {
    const next = nearlyWon(state);
    next.battle.rows[0][0] = { kind: 'orb', humour: 'tide' };
    next.battle.rows[1] = new Array(rowLength(1)).fill(null);
    next.battle.rows[1][0] = { kind: 'relic', relic: 'phial', value: 0 };
    next.battle.rows[1][3] = { kind: 'relic', relic: 'motes', value: 50 };
    Object.assign(next.battle, { goal: { kind: 'reach', relic: 'motes' } });
    return next;
  };
  /** The clot one row off the vigil line, and a stone in the sling, which frees nothing. */
  const nearlyLost = (state) => {
    const next = begin(state);
    const by = VIGIL_ROW - 1 - REST_ROW;
    next.battle.scroll -= by;
    next.battle.pressed += by;
    next.battle.loaded = { kind: 'stone' };
    return next;
  };
  /** The first boss with one more blow in it. */
  const nearlySlain = (state) => {
    const next = begin(state);
    next.battle.enemies[0].health = 1;
    return next;
  };
  return { pastTheChandler, inWell, nearlySlain, progressed, inArea, kitted, chestLoose, phialLeft, fresh: () => newGame('lampwright', 7), at, withMotes, begin, nearlyWon, nearlyLost, travel };
}
