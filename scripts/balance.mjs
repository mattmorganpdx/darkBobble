// Plays an area many times with two bots and prints how it went.
//   pnpm balance [--area chapel] [--games 200] [--node nave,font] [--levels 5] [--cycle 1] [--aim 0.02] [--build bellfounder]
//   pnpm balance --whole [--games 200] [--aim 0.02] [--build bellfounder]
// By itself it plays every chamber alone, entered at full health, and says what a pass of the area is worth in levels.
// `--whole` plays whole runs of the Chapel, from a new game to the Chandler's death (scripts/balance/whole.mjs).
// `--aim` is the standard deviation of a shot from where it was meant, in radians; 0 never misses.
// `--build` is one of the presets in ./balance/builds.mjs, to compare origins and gear. Without it, a Lampwright.
// `--levels` spends that many level-ups on Vigor and Might in turn. Without it, as many as the area is made to be entered
// with (`DEPTHS` in src/data/tuning-world.ts), which is none for the Chapel. The chamber is the one a player meets in that
// cycle; only the queue and the Gloam's choices differ from game to game.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { play } from './balance/bots.mjs';
import { BUILDS, characterOf } from './balance/builds.mjs';
import { playRun } from './balance/whole.mjs';

const load = async () => (await runnerImport(fileURLToPath(new URL('./balance/sim.ts', import.meta.url)), { configFile: false, logLevel: 'error' })).module;
const BOTS = ['greedy', 'parry'];
/** Whole runs given to a worker at a time. */
const BATCH = 5;

if (isMainThread) await main();
else await work();

async function main() {
  const { values } = parseArgs({
    options: {
      whole: { type: 'boolean', default: false },
      games: { type: 'string', default: '200' },
      node: { type: 'string' },
      levels: { type: 'string' },
      cycle: { type: 'string', default: '1' },
      aim: { type: 'string', default: '0.02' },
      area: { type: 'string', default: 'chapel' },
      build: { type: 'string', default: 'lampwright' },
    },
  });
  if (!Object.hasOwn(BUILDS, values.build)) throw new Error(`No build called ${values.build}. There are: ${Object.keys(BUILDS).join(', ')}`);
  const options = { area: values.area, games: Number(values.games), levels: values.levels === undefined ? await levelsFor(values.area) : Number(values.levels), cycle: Number(values.cycle), aim: Number(values.aim), build: values.build };
  if (values.whole) await wholeRuns(options);
  else await chambers(options, values.node?.split(','));
}

async function levelsFor(id) {
  const { AREAS, levelsAt } = await load();
  if (!Object.hasOwn(AREAS, id)) throw new Error(`No area called ${id}. There are: ${Object.keys(AREAS).join(', ')}`);
  return levelsAt(AREAS[id]).enter - 1;
}

async function chambers(options, only) {
  const sim = await load();
  const nodes = sim.AREAS[options.area].nodes.filter((n) => n.chamber && (!only || only.includes(n.id)));
  const jobs = nodes.flatMap((n) => BOTS.map((bot) => ({ node: n.id, goal: n.chamber.goal.kind, bot })));
  const results = await runJobs(jobs, options);

  console.log(`${options.build}: ${options.games} games a row, ${options.levels} levels bought, cycle ${options.cycle}, aim error ${options.aim} rad. Turns, hurt and motes are medians.\n`);
  console.log('| Node | Goal | Bot | Won | Turns | Hurt | Phials | Staggers | Motes | Lost to |');
  console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---|');
  jobs.forEach(({ node, goal, bot }, i) => {
    const games = results[i];
    const share = (test) => `${Math.floor((100 * games.filter(test).length) / games.length)}%`;
    const mid = (key) => median(games.map((g) => g[key]));
    const lost = games.filter((g) => !g.won);
    const causes = ['health', 'vigil', ''].flatMap((cause) => {
      const n = lost.filter((g) => g.cause === cause).length;
      return n ? [`${cause || 'time'} ${n}`] : [];
    });
    const left = goal === 'boss' && lost.length ? `, ${median(lost.map((g) => Math.round(100 * g.bossLeft)))}% boss left` : '';
    console.log(`| ${node} | ${goal} | ${bot} | ${share((g) => g.won)} | ${mid('turns')} | ${mid('hurt')} | ${mid('phials')} | ${mid('staggers')} | ${mid('motes')} | ${causes.join(', ') || '-'}${left} |`);
  });
  if (only) return;

  // Each chamber won once, by whichever bot.
  const once = nodes.reduce((sum, { id }) => {
    const won = results.flatMap((games, i) => (jobs[i].node === id ? games.filter((g) => g.won).map((g) => g.motes) : []));
    if (won.length === 0) console.log(`\nNobody ever won ${id}: what follows leaves it out.`);
    return sum + (won.length > 0 ? median(won) : 0);
  }, 0);
  const area = sim.AREAS[options.area];
  const { enter, leave } = sim.levelsAt(area);
  console.log(`\nWon once each, its chambers give ${once} motes. With what is played again on a first pass, that takes level ${enter} to ${sim.levelAfter(enter, once).toFixed(1)}. It should come to about ${leave}.`);
}

async function wholeRuns(options) {
  const jobs = BOTS.flatMap((bot) => Array.from({ length: Math.ceil(options.games / BATCH) }, (_, i) => ({ whole: true, bot, from: i * BATCH, to: Math.min(options.games, (i + 1) * BATCH) })));
  const results = await runJobs(jobs, options);

  console.log(`${options.build}: ${options.games} whole runs a bot, aim error ${options.aim} rad. Medians, with the middle half and the extremes in brackets.\n`);
  console.log(`| | ${BOTS.join(' | ')} |`);
  console.log(`|---|${BOTS.map(() => '---').join('|')}|`);
  const runs = BOTS.map((bot) => results.flatMap((r, i) => (jobs[i].bot === bot ? r : [])));
  const row = (name, tell) => console.log(`| ${name} | ${runs.map(tell).join(' | ')} |`);
  const spread = (tell) => (games) => {
    const all = games.map(tell);
    return `${median(all)} (${quantile(all, 0.25)} to ${quantile(all, 0.75)}; ${Math.min(...all)} to ${Math.max(...all)})`;
  };
  row('Chandler slain', (games) => `${games.filter((g) => g.won).length} of ${games.length}`);
  row('Deaths before that', spread((g) => g.deaths.length));
  row('Level at the kill', spread((g) => g.level));
  row('Chambers played', spread((g) => g.chambers));
  row('Turns', spread((g) => g.turns));
  row('Motes spent on levels', spread((g) => g.banked));
  row('Motes dropped, and won back', (games) => `${median(games.map((g) => g.dropped))}, ${median(games.map((g) => g.reclaimed))}`);
  row('Motes lost for good', spread((g) => g.lost));

  const deaths = runs.map((games) => games.flatMap((g) => g.deaths));
  const nodes = [...new Set(deaths.flat().map((d) => d.node))];
  const order = (await load()).AREAS.chapel.nodes.map((n) => n.id);
  console.log(`\n| Where they died, a run | ${BOTS.join(' | ')} |`);
  console.log(`|---|${BOTS.map(() => '---').join('|')}|`);
  for (const node of nodes.sort((a, b) => order.indexOf(a) - order.indexOf(b))) {
    row(node, (games, i) => {
      const here = deaths[i].filter((d) => d.node === node);
      const by = (cause) => here.filter((d) => d.cause === cause).length;
      return `${(here.length / games.length).toFixed(2)} (health ${by('health')}, vigil ${by('vigil')})`;
    });
  }
}

/** What each job came to, in order, played on every core. */
async function runJobs(jobs, options) {
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise((resolve, reject) => {
        worker.on('message', ({ index, games }) => {
          if (index !== undefined) results[index] = games;
          if (next < jobs.length) worker.postMessage({ index: next, job: jobs[next++] });
          else worker.terminate().then(resolve);
        });
        worker.on('error', reject);
      });
    }),
  );
  return results;
}

async function work() {
  const sim = await load();
  const { area, games, levels, cycle, aim, build } = workerData;
  const character = characterOf(sim, BUILDS[build]);
  for (let i = 0; i < levels; i++) character.stats[i % 2 === 0 ? 'vigor' : 'might']++;
  const loadout = sim.loadoutOf(character);
  const seedOf = (i) => 7919 * (i + 1);

  const playChamber = ({ node, bot }) => {
    const chamber = sim.chamberFor(sim.AREAS[area], node, cycle);
    const carried = { health: loadout.maxHealth, phials: character.phialsMax, curse: 0 };
    return Array.from({ length: games }, (_, i) => {
      const { state, ...told } = play(sim, chamber, loadout, carried, seedOf(i), aim, bot === 'parry');
      return told;
    });
  };
  const playWhole = ({ from, to, bot }) => Array.from({ length: to - from }, (_, i) => playRun(sim, BUILDS[build], seedOf(from + i), aim, bot === 'parry'));

  parentPort.on('message', ({ index, job }) => parentPort.postMessage({ index, games: job.whole ? playWhole(job) : playChamber(job) }));
  parentPort.postMessage({});
}

function quantile(numbers, share) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.round(share * (sorted.length - 1))];
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}
