// Compares gear one thing at a time, in the hands of a Lampwright, and prints the tables.
//   pnpm balance:gear [--slings] [--charms] [--rites] [--games 200] [--levels 5] [--only id,id] [--bot parry] [--aim 0.02]
// `--slings` plays the whole Chapel, a chamber at a time and entered at full health, with every sling and the level-ups
// its thrower would buy. `--charms` and `--rites` play the Chandler with each one worn alone, and say what it adds. Their
// games are shared out over a Lampwright with none to five levels, since one more point of harm can be what makes a parry.
// Without any of them, all three.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { play } from './balance/bots.mjs';
import { buildNamed, characterOf, levelOf } from './balance/builds.mjs';

const load = async () => (await runnerImport(fileURLToPath(new URL('./balance/sim.ts', import.meta.url)), { configFile: false, logLevel: 'error' })).module;
/** Games given to a worker at a time. */
const BATCH = 25;
const BOSS = 'chandlers-door';
const BOSS_LEVELS = [0, 1, 2, 3, 4, 5];

if (isMainThread) await main();
else await work();

async function main() {
  const { values } = parseArgs({
    options: {
      slings: { type: 'boolean', default: false },
      charms: { type: 'boolean', default: false },
      rites: { type: 'boolean', default: false },
      games: { type: 'string', default: '200' },
      levels: { type: 'string', default: '5' },
      only: { type: 'string' },
      bot: { type: 'string', default: 'parry' },
      aim: { type: 'string', default: '0.02' },
    },
  });
  const sim = await load();
  const options = { games: Number(values.games), levels: Number(values.levels), aim: Number(values.aim), readsIntents: values.bot === 'parry' };
  const wanted = (table) => Object.keys(table).filter((id) => !values.only || values.only.split(',').includes(id));
  const all = !values.slings && !values.charms && !values.rites;
  console.log(`${options.games} games each, ${values.bot} bot, aim error ${options.aim} rad. Shares won, in points.\n`);

  if (all || values.slings) {
    const nodes = sim.AREAS.chapel.nodes.filter((n) => n.chamber).map((n) => n.id);
    const ids = ['censer-sling', ...wanted(sim.SLINGS).filter((id) => id !== 'censer-sling')];
    const won = await shares(ids.flatMap((id) => nodes.map((node) => ({ build: `sling:${id}`, node, levels: [options.levels] }))), options);
    const rows = ids.map((id, i) => ({ id, by: won.slice(i * nodes.length, (i + 1) * nodes.length) }));
    const mean = (by) => by.reduce((sum, w) => sum + w.won, 0) / by.length;
    console.log(`With ${options.levels} levels bought:\n`);
    console.log(`| Sling | ${nodes.join(' | ')} | Chapel | Against the Censer-sling |`);
    console.log(`|---|${nodes.map(() => '---:').join('|')}|---:|---:|`);
    for (const { id, by } of rows) console.log(`| ${id} | ${by.map((w) => `${Math.round(w.won)} (${w.turns})`).join(' | ')} | ${mean(by).toFixed(1)} | ${signed(mean(by) - mean(rows[0].by))} |`);
    console.log('\nIn brackets, the median turns.\n');
  }
  for (const [kind, table] of [['charm', sim.CHARMS], ['rite', sim.RITES]]) {
    if (!all && !values[`${kind}s`]) continue;
    const ids = wanted(table);
    const [plain, ...with_] = await shares(['lampwright', ...ids.map((id) => `${kind}:${id}`)].map((build) => ({ build, node: BOSS, levels: BOSS_LEVELS })), options);
    console.log(`With ${BOSS_LEVELS[0]} to ${BOSS_LEVELS.at(-1)} levels bought:\n`);
    console.log(`| ${kind} | The Chandler | Adds | Turns | Motes |`);
    console.log('|---|---:|---:|---:|---:|');
    console.log(`| none | ${plain.won.toFixed(1)} | | ${plain.turns} | ${plain.motes} |`);
    const order = ids.map((id, i) => ({ id, ...with_[i] })).sort((a, b) => b.won - a.won);
    for (const { id, won, turns, motes } of order) console.log(`| ${id} | ${won.toFixed(1)} | ${signed(won - plain.won)} | ${turns} | ${motes} |`);
    console.log('');
  }
}

function signed(n) {
  return `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}`;
}

/** How each build does at each node, played on every core. The same seeds for all of them. */
async function shares(jobs, options) {
  const parts = jobs.flatMap((job, of) => Array.from({ length: Math.ceil(options.games / BATCH) }, (_, i) => ({ ...job, of, from: i * BATCH, to: Math.min(options.games, (i + 1) * BATCH) })));
  const games = jobs.map(() => []);
  await Promise.all(
    Array.from({ length: Math.min(parts.length, availableParallelism()) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise((resolve, reject) => {
        worker.on('message', (done) => {
          if (done) games[done.of].push(...done.played);
          const next = parts.shift();
          if (next) worker.postMessage(next);
          else worker.terminate().then(resolve);
        });
        worker.on('error', reject);
      });
    }),
  );
  const middle = (all, key) => all.map((g) => g[key]).sort((a, b) => a - b)[all.length >> 1];
  return games.map((all) => ({ won: (100 * all.filter((g) => g.won).length) / all.length, turns: middle(all, 'turns'), motes: middle(all, 'motes') }));
}

async function work() {
  const sim = await load();
  const { aim, readsIntents } = workerData;
  parentPort.on('message', ({ build, node, levels, of, from, to }) => {
    const kit = buildNamed(build);
    const chamber = sim.chamberFor(sim.AREAS.chapel, node, 1);
    const played = Array.from({ length: to - from }, (_, i) => {
      const character = characterOf(sim, kit);
      for (let n = 0; n < levels[(from + i) % levels.length]; n++) character.stats[levelOf(kit, n)]++;
      const loadout = sim.loadoutOf(character);
      const carried = { health: loadout.maxHealth, phials: character.phialsMax, curse: 0 };
      const { won, turns, motes } = play(sim, chamber, loadout, carried, 7919 * (from + i + 1), aim, readsIntents);
      return { won, turns, motes };
    });
    parentPort.postMessage({ of, played });
  });
  parentPort.postMessage(null);
}
