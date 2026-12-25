// Plays an area many times with two bots and prints how it went.
//   pnpm balance [--area chapel] [--games 200] [--node nave,font] [--levels 5] [--cycle 1] [--aim 0.02] [--build bellfounder]
//   pnpm balance --whole [--games 200] [--aim 0.02] [--build bellfounder]
//   pnpm balance --deepwell [--games 40] [--levels 8,22,36,60] [--plus 0,3,6,10] [--began 0] [--build a,b] [--aim 0.02]
// By itself it plays every chamber alone, entered at full health, and says what a pass of the area is worth in levels.
// `--whole` plays whole runs of the Chapel, from a new game to the Chandler's death (scripts/balance/whole.mjs).
// `--deepwell` plays runs of the Deepwell from its first floor, or from the Lantern under floor `--began`, until they die:
// each origin at each level, with a sling reinforced as many times as `--plus` has in the same place (scripts/balance/deepwell.mjs).
// `--aim` is the standard deviation of a shot from where it was meant, in radians; 0 never misses.
// `--build` is one of the presets in ./balance/builds.mjs, or a Lampwright with one thing: sling:ID, charm:ID or rite:ID.
// Without it, a plain Lampwright. `pnpm balance:gear` compares them all.
// `--levels` spends that many level-ups as the build would. Without it, as many as the area is made to be entered
// with (`DEPTHS` in src/data/tuning-world.ts), which is none for the Chapel. The chamber is the one a player meets in that
// cycle; only the queue and the Gloam's choices differ from game to game.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { play } from './balance/bots.mjs';
import { buildNamed, characterOf, levelOf } from './balance/builds.mjs';
import { playWell } from './balance/deepwell.mjs';
import { playRun } from './balance/whole.mjs';

const load = async () => (await runnerImport(fileURLToPath(new URL('./balance/sim.ts', import.meta.url)), { configFile: false, logLevel: 'error' })).module;
const BOTS = ['greedy', 'parry'];
/** Whole runs given to a worker at a time. */
const BATCH = 5;
/** The first floor in each line of the Deepwell's table. */
const BANDS = [1, 2, 3, 4, 5, 6, 11, 16, 21, 31, 41, 61, 81, 121, 161, 241];

if (isMainThread) await main();
else await work();

async function main() {
  const { values } = parseArgs({
    options: {
      whole: { type: 'boolean', default: false },
      deepwell: { type: 'boolean', default: false },
      plus: { type: 'string', default: '0,3,6,10' },
      began: { type: 'string', default: '0' },
      games: { type: 'string' },
      node: { type: 'string' },
      levels: { type: 'string' },
      cycle: { type: 'string', default: '1' },
      aim: { type: 'string', default: '0.02' },
      area: { type: 'string', default: 'chapel' },
      build: { type: 'string' },
    },
  });
  if (values.deepwell) return deepwell(values);
  values.games ??= '200';
  values.build ??= 'lampwright';
  buildNamed(values.build);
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


async function deepwell({ games, levels = '8,22,36,60', plus, began, build, aim }) {
  const sim = await load();
  const options = { games: Number(games ?? 40), aim: Number(aim), build: 'lampwright' };
  const pluses = plus.split(',').map(Number);
  const strengths = levels.split(',').map((level, i) => ({ level: Number(level), plus: pluses[i] ?? pluses.at(-1), began: Number(began) }));
  const builds = build?.split(',') ?? sim.ORIGIN_IDS;
  const jobs = strengths.flatMap((who) => builds.flatMap((of) => BOTS.flatMap((bot) => Array.from({ length: Math.ceil(options.games / BATCH) }, (_, i) => ({ well: who, of, bot, from: i * BATCH, to: Math.min(options.games, (i + 1) * BATCH) })))));
  const results = await runJobs(jobs, options);
  const runsOf = (test) => results.flatMap((runs, i) => (test(jobs[i]) ? runs : []));
  const died = (run) => run.floors.at(-1).number;

  console.log(`${options.games} runs a bot from ${Number(began) ? `the Lantern under floor ${began}` : 'the first floor'}, aim error ${options.aim} rad. The floor they died on: median, middle half in brackets, and the deepest.\n`);
  const heads = strengths.map(({ level, plus: n }) => `level ${level}, +${n}`);
  console.log(`| Origin | Bot | ${heads.join(' | ')} |`);
  console.log(`|---|---|${heads.map(() => '---').join('|')}|`);
  for (const of of builds) {
    for (const bot of BOTS) {
      const cells = strengths.map((who) => {
        const all = runsOf((job) => job.well === who && job.of === of && job.bot === bot).map(died);
        return `${median(all)} (${quantile(all, 0.25)} to ${quantile(all, 0.75)}), ${Math.max(...all)}`;
      });
      console.log(`| ${of} | ${bot} | ${cells.join(' | ')} |`);
    }
  }

  console.log(`\n| Floors | ${strengths.map(({ level }) => `Level ${level}: health, harm, motes; won; motes a floor; turns`).join(' | ')} |`);
  console.log(`|---|${heads.map(() => '---').join('|')}|`);
  BANDS.forEach((from, i) => {
    const to = (BANDS[i + 1] ?? Infinity) - 1;
    const cells = strengths.map((who) => {
      const floors = runsOf((job) => job.well === who).flatMap((run) => run.floors).filter((f) => f.number >= from && f.number <= to);
      const won = floors.filter((f) => f.won);
      const { health, harm, motes } = sim.floorScale(from, who.level);
      const scale = `x${health.toFixed(1)}, x${harm.toFixed(2)}, x${motes.toFixed(1)}`;
      return floors.length < 20 ? `${scale}; -` : `${scale}; ${Math.round((100 * won.length) / floors.length)}% of ${floors.length}; ${won.length ? median(won.map((f) => f.motes)) : '-'}; ${median(floors.map((f) => f.length))}`;
    });
    console.log(`| ${from}${to === Infinity ? ' on' : ` to ${to}`} | ${cells.join(' | ')} |`);
  });

  const floors = results.flat().flatMap((run) => run.floors);
  const share = (all) => `${Math.round((100 * all.filter((f) => f.won).length) / all.length)}% of ${all.length}`;
  const by = (title, keysOf) => {
    const names = [...new Set(floors.flatMap(keysOf))].sort();
    console.log(`\n| ${title} | Won |\n|---|---:|`);
    for (const name of names) console.log(`| ${name} | ${share(floors.filter((f) => keysOf(f).includes(name)))} |`);
  };
  by('Kind', (f) => [f.kind]);
  by('Kept by', (f) => (f.warden ? [f.warden] : []));
  by('Most of it from, wardens left out', (f) => (f.warden ? [] : [f.host]));
  by('Turn of the well, wardens left out', (f) => (f.warden ? [] : f.turns.length ? f.turns : ['none']));
  const lost = floors.filter((f) => !f.won);
  console.log(`\nLost to: ${['health', 'vigil', ''].map((cause) => `${cause || 'time'} ${lost.filter((f) => f.cause === cause).length}`).join(', ')}.`);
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
  const character = characterOf(sim, buildNamed(build));
  for (let i = 0; i < levels; i++) character.stats[levelOf(buildNamed(build), i)]++;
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
  const playWhole = ({ from, to, bot }) => Array.from({ length: to - from }, (_, i) => playRun(sim, buildNamed(build), seedOf(from + i), aim, bot === 'parry'));

  const playDown = ({ from, to, bot, well, of }) => Array.from({ length: to - from }, (_, i) => playWell(sim, buildNamed(of), seedOf(from + i), well, aim, bot === 'parry'));

  parentPort.on('message', ({ index, job }) => parentPort.postMessage({ index, games: job.well ? playDown(job) : job.whole ? playWhole(job) : playChamber(job) }));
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
