// Plays every chamber of an area many times with two bots and prints how it went.
//   pnpm balance [--games 200] [--node nave,font] [--levels 5] [--cycle 1] [--aim 0.02] [--area chapel] [--build bellfounder]
// `--aim` is the standard deviation of a shot from where it was meant, in radians; 0 never misses.
// `--build` is one of the presets in ./balance/builds.mjs, to compare origins and gear. Without it, a Lampwright.
// `--levels` spends that many level-ups on Vigor and Might in turn. The chamber is the one a player meets in that
// cycle; only the queue and the Gloam's choices differ from game to game.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { play } from './balance/bots.mjs';
import { BUILDS, characterOf } from './balance/builds.mjs';

const load = async () => (await runnerImport(fileURLToPath(new URL('./balance/sim.ts', import.meta.url)), { configFile: false, logLevel: 'error' })).module;
const BOTS = ['greedy', 'parry'];

if (isMainThread) await main();
else await work();

async function main() {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '200' },
      node: { type: 'string' },
      levels: { type: 'string', default: '0' },
      cycle: { type: 'string', default: '1' },
      aim: { type: 'string', default: '0.02' },
      area: { type: 'string', default: 'chapel' },
      build: { type: 'string', default: 'lampwright' },
    },
  });
  if (!Object.hasOwn(BUILDS, values.build)) throw new Error(`No build called ${values.build}. There are: ${Object.keys(BUILDS).join(', ')}`);
  const sim = await load();
  const only = values.node?.split(',');
  const nodes = sim.AREAS[values.area].nodes.filter((n) => n.chamber && (!only || only.includes(n.id)));
  const jobs = nodes.flatMap((n) => BOTS.map((bot) => ({ node: n.id, kind: n.kind, goal: n.chamber.goal.kind, bot })));
  const options = { area: values.area, games: Number(values.games), levels: Number(values.levels), cycle: Number(values.cycle), aim: Number(values.aim), build: values.build };

  const waiting = [...jobs];
  await Promise.all(
    Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise((resolve, reject) => {
        const next = () => {
          const job = waiting.shift();
          if (job) worker.postMessage(job);
          else worker.terminate().then(resolve);
        };
        worker.on('message', (message) => {
          if (message.job) jobs.find((j) => j.node === message.job.node && j.bot === message.job.bot).games = message.games;
          next();
        });
        worker.on('error', reject);
      });
    }),
  );

  console.log(`${values.build}: ${options.games} games a row, ${options.levels} levels bought, cycle ${options.cycle}, aim error ${options.aim} rad. Turns, hurt and motes are medians.\n`);
  console.log('| Node | Goal | Bot | Won | Turns | Hurt | Phials | Staggers | Motes | Lost to |');
  console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---|');
  for (const { node, goal, bot, games } of jobs) {
    const share = (test) => `${Math.floor((100 * games.filter(test).length) / games.length)}%`;
    const mid = (key) => median(games.map((g) => g[key]));
    const lost = games.filter((g) => !g.won);
    const causes = ['health', 'vigil', ''].flatMap((cause) => {
      const n = lost.filter((g) => g.cause === cause).length;
      return n ? [`${cause || 'time'} ${n}`] : [];
    });
    const left = goal === 'boss' && lost.length ? `, ${median(lost.map((g) => Math.round(100 * g.bossLeft)))}% boss left` : '';
    console.log(`| ${node} | ${goal} | ${bot} | ${share((g) => g.won)} | ${mid('turns')} | ${mid('hurt')} | ${mid('phials')} | ${mid('staggers')} | ${mid('motes')} | ${causes.join(', ') || '-'}${left} |`);
  }
}

async function work() {
  const sim = await load();
  const { area, games, levels, cycle, aim, build } = workerData;
  const character = characterOf(sim, BUILDS[build]);
  for (let i = 0; i < levels; i++) character.stats[i % 2 === 0 ? 'vigor' : 'might']++;
  const loadout = sim.loadoutOf(character);
  parentPort.on('message', (job) => {
    const chamber = sim.chamberFor(sim.AREAS[area], job.node, cycle);
    const carried = { health: loadout.maxHealth, phials: character.phialsMax, curse: 0 };
    parentPort.postMessage({ job, games: Array.from({ length: games }, (_, i) => play(sim, chamber, loadout, carried, 7919 * (i + 1), aim, job.bot === 'parry')) });
  });
  parentPort.postMessage({});
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}
