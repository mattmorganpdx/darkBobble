// Plays the game many times with two bots and prints how it went.
//   pnpm balance [--area chapel] [--games 200] [--node nave,font] [--levels 5] [--plus 2] [--cycle 1] [--aim 0.02] [--build bellfounder]
//   pnpm balance --all [--games 200] [--only chapel,archive] [--cycle 1] [--aim 0.02] [--build bellfounder]
//   pnpm balance --deepwell [--games 40] [--levels 8,22,36,60] [--plus 3,8,9,10] [--began 0] [--build a,b] [--aim 0.02]
//   pnpm balance --whole [--games 50] [--areas 6] [--cycle 1] [--aim 0.02] [--build bellfounder]
//   pnpm balance --deals [--cycle 5] [--only foundry]
// By itself it plays every chamber of an area alone, entered at full health, and says what a pass of it is worth in levels.
// `--all` does that for every area and prints a line for each, with its boss again five levels on.
// `--whole` plays whole games, from a new one to the last boss's death (scripts/balance/whole.mjs). `--areas 8` goes on
// into the first two of the next cycle, and `--areas 1` stops with the Chandler. `--cycle 3` begins in the third, as
// somebody who has finished the second (`carriedOver`), and says of each chamber how often it was won when it was tried. With
// `--bare` nothing found is worn and nothing is bought or mended: levels only.
// `--deepwell` plays runs of the Deepwell from its first floor, or from the Lantern under floor `--began`, until they die:
// each origin at each level, with a sling reinforced as many times as `--plus` has in the same place (scripts/balance/deepwell.mjs).
// `--deals` finds a fair clot for every chamber of the later cycles, or of one, and prints the table for src/data/cycle-changes.ts
// (scripts/balance/deals.mjs). To be run again whenever anything it depends on has moved.
// `--aim` is the standard deviation of a shot from where it was meant, in radians; 0 never misses. That is for a shot the
// aim guide shows the whole way of. Bots know no more than a player would: see scripts/balance/honest.mjs.
// `--bot greedy` plays only the one that does not read intents, four times as fast.
// `--build` is one of the presets in ./balance/builds.mjs, or a Lampwright with one thing: sling:ID, charm:ID or rite:ID.
// Without it, a plain Lampwright. `pnpm balance:gear` compares them all.
// `--oath` swears to one, at a rank: rope-cutters:5. Only for chambers played alone.
// `--levels` spends that many level-ups as the build would, and `--plus` reinforces its sling that many times. Without
// them, as many as the area is made to be entered with (`DEPTHS` in src/data/tuning-world.ts), which is none for the
// Chapel. The chamber is the one a player meets in that cycle; only the queue and the Gloam's choices differ from game to game.
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { play } from './balance/bots.mjs';
import { buildNamed, characterOf, comeBy, levelOf } from './balance/builds.mjs';
import { CYCLES, dealFor } from './balance/deals.mjs';
import { playWell } from './balance/deepwell.mjs';
import { bundleSim } from './balance/load.mjs';
import { playRun } from './balance/whole.mjs';

/** Those that play. `--bot` leaves the other out. */
let BOTS = ['greedy', 'parry'];
/** Games given to a worker at a time, and whole games, and runs of the Deepwell. */
const BATCH = 20;
const WHOLE_BATCH = 1;
const WELL_BATCH = 5;
/** Levels past its entry at which a boss should have become likely. */
const FURTHER = 5;
/** The first floor in each line of the Deepwell's table. */
const BANDS = [1, 2, 3, 4, 5, 6, 11, 16, 21, 31, 41, 61, 81, 121, 161, 241];

async function main() {
  const { values } = parseArgs({
    options: {
      all: { type: 'boolean', default: false },
      whole: { type: 'boolean', default: false },
      deepwell: { type: 'boolean', default: false },
      deals: { type: 'boolean', default: false },
      began: { type: 'string', default: '0' },
      games: { type: 'string' },
      areas: { type: 'string', default: '6' },
      only: { type: 'string' },
      node: { type: 'string' },
      levels: { type: 'string' },
      plus: { type: 'string' },
      cycle: { type: 'string' },
      aim: { type: 'string', default: '0.02' },
      area: { type: 'string', default: 'chapel' },
      build: { type: 'string' },
      oath: { type: 'string' },
      bot: { type: 'string' },
      bare: { type: 'boolean', default: false },
    },
  });
  const build = values.deepwell ? 'lampwright' : (values.build ?? 'lampwright');
  buildNamed(build);
  if (values.oath && (values.whole || values.deepwell)) throw new Error('--oath is for chambers played alone');
  if (values.bot) BOTS = BOTS.filter((bot) => bot === values.bot);
  const bundle = await bundleSim();
  const sim = await import(bundle);
  const number = (text) => (text === undefined ? undefined : Number(text));
  const options = { bundle, games: Number(values.games ?? (values.whole ? 50 : values.deepwell ? 40 : 200)), cycle: Number(values.cycle ?? 1), aim: Number(values.aim), build, bare: values.bare, oath: values.oath };
  const areaNamed = (id) => {
    if (!Object.hasOwn(sim.AREAS, id)) throw new Error(`No area called ${id}. There are: ${Object.keys(sim.AREAS).join(', ')}`);
    return sim.AREAS[id];
  };
  if (values.deals) await deals(sim, options, values.cycle ? [Number(values.cycle)] : CYCLES, values.only?.split(','));
  else if (values.deepwell) await deepwell(sim, options, values);
  else if (values.whole) await wholeRuns(sim, options, Number(values.areas));
  else if (values.all) await everyArea(sim, options, values.only ? values.only.split(',').map(areaNamed) : sim.areasInOrder().map(({ id }) => sim.AREAS[id]));
  else await chambers(sim, options, areaNamed(values.area), { levels: number(values.levels), plus: number(values.plus) }, values.node?.split(','));
}

const percent = (part, whole) => `${Math.round((100 * part) / whole)}%`;
const wonBy = (games) => games.filter((g) => g.won).length;

/** Every chamber of an area played by each bot, with so many levels and reinforcements. */
const jobsOf = ({ id: area, nodes }, { levels, plus }, only) =>
  nodes.filter((n) => n.chamber && (!only || only.includes(n.id))).flatMap((n) => BOTS.map((bot) => ({ area, node: n.id, kind: n.kind, goal: n.chamber.goal.kind, bot, levels, plus })));

/** What the area is made to be entered with. */
const readyFor = (sim, area) => {
  const { enter, plus } = sim.levelsAt(area);
  return { levels: enter - 1, plus };
};

/** Motes for each chamber won once, by whichever bot, and the chambers that never were. */
function worthOnce(jobs, results) {
  const nodes = [...new Set(jobs.map((j) => j.node))];
  const won = nodes.map((id) => results.flatMap((games, i) => (jobs[i].node === id ? games.filter((g) => g.won).map((g) => g.motes) : [])));
  return { once: won.reduce((sum, motes) => sum + (motes.length > 0 ? median(motes) : 0), 0), never: nodes.filter((_, i) => won[i].length === 0) };
}

async function chambers(sim, options, area, given, only) {
  const ready = readyFor(sim, area);
  const has = { levels: given.levels ?? ready.levels, plus: given.plus ?? ready.plus };
  const jobs = jobsOf(area, has, only);
  const results = await runJobs(jobs, options);

  console.log(`${options.build}${options.oath ? `, sworn to ${options.oath}` : ''}: ${options.games} games a row, ${has.levels} levels bought, sling +${has.plus}, cycle ${options.cycle}, aim error ${options.aim} rad. Turns, hurt and motes are medians.\n`);
  console.log('| Node | Goal | Bot | Won | Turns | Hurt | Phials | Staggers | Motes | Lost to |');
  console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---|');
  jobs.forEach(({ node, goal, bot }, i) => {
    const games = results[i];
    const mid = (key) => median(games.map((g) => g[key]));
    const lost = games.filter((g) => !g.won);
    const causes = ['health', 'vigil', ''].flatMap((cause) => {
      const n = lost.filter((g) => g.cause === cause).length;
      return n ? [`${cause || 'time'} ${n}`] : [];
    });
    const left = goal === 'boss' && lost.length ? `, ${median(lost.map((g) => Math.round(100 * g.bossLeft)))}% boss left` : '';
    console.log(`| ${node} | ${goal} | ${bot} | ${percent(wonBy(games), games.length)} | ${mid('turns')} | ${mid('hurt')} | ${mid('phials')} | ${mid('staggers')} | ${mid('motes')} | ${causes.join(', ') || '-'}${left} |`);
  });
  if (only) return;

  const { once, never } = worthOnce(jobs, results);
  if (never.length > 0) console.log(`\nNobody ever won ${never.join(', ')}: what follows leaves it out.`);
  const { enter, leave } = sim.levelsAt(area);
  console.log(`\nWon once each, its chambers give ${once} motes. With what is played again on a first pass, that takes level ${enter} to ${sim.levelAfter(enter, once).toFixed(1)}. It should come to about ${leave}.`);
}

async function everyArea(sim, options, areas) {
  const jobs = areas.flatMap((area) => {
    const has = readyFor(sim, area);
    const doors = area.nodes.filter((n) => n.kind === 'boss').map((n) => n.id);
    return [...jobsOf(area, has), ...jobsOf(area, { ...has, levels: has.levels + FURTHER }, doors).map((job) => ({ ...job, isFurther: true }))];
  });
  const results = await runJobs(jobs, options);

  console.log(`${options.build}: ${options.games} games a chamber, cycle ${options.cycle}, aim error ${options.aim} rad, with the levels and the sling each area is made for. Shares won.\n`);
  console.log(`| Area | Enters | Bot | First | Ordinary | Lowest, highest | Chests | Elite | Boss | Boss, ${FURTHER} levels on | Boss turns | Worth |`);
  console.log('|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|');
  for (const area of areas) {
    const { enter, plus } = sim.levelsAt(area);
    const here = jobs.map((job, i) => ({ ...job, games: results[i] })).filter((job) => job.area === area.id);
    const { once } = worthOnce(here.filter((job) => !job.isFurther), here.filter((job) => !job.isFurther).map((job) => job.games));
    for (const bot of BOTS) {
      const of = (test) => here.filter((job) => job.bot === bot && test(job)).map((job) => ({ node: job.node, turns: median(job.games.map((g) => g.turns)), won: percent(wonBy(job.games), job.games.length) }));
      const shares = (jobs) => jobs.map((job) => job.won).join(', ') || '-';
      const [first, ...rest] = of((job) => job.kind === 'chamber');
      const byWon = rest.toSorted((a, b) => parseInt(a.won) - parseInt(b.won));
      const [boss] = of((job) => job.kind === 'boss' && !job.isFurther);
      const [further] = of((job) => job.isFurther);
      const cells = [area.id, `${enter}, +${plus}`, bot, first.won, `${byWon[0].won} to ${byWon.at(-1).won}`, `${byWon[0].node}, ${byWon.at(-1).node}`, shares(of((job) => job.kind === 'treasure')), shares(of((job) => job.kind === 'elite')), boss.won, further.won, boss.turns, `${(sim.levelAfter(enter, once) - enter).toFixed(1)} levels`];
      console.log(`| ${cells.join(' | ')} |`);
    }
  }
}

async function wholeRuns(sim, options, areas) {
  const jobs = BOTS.map((bot) => ({ whole: true, areas, bot }));
  const runs = await runJobs(jobs, options, WHOLE_BATCH);
  const name = ({ area, cycle }) => (cycle > 1 ? `${area}, cycle ${cycle}` : area);
  const spread = (all) => (all.length ? `${median(all)} (${quantile(all, 0.25)} to ${quantile(all, 0.75)})` : '-');

  console.log(`${options.build}: ${options.games} whole games a bot, aim error ${options.aim} rad. Medians, with the middle half in brackets.\n`);
  chambersTried(runs.flat(), areas);
  runs.forEach((games, i) => {
    console.log(`**${BOTS[i]}**\n`);
    console.log('| Area | Boss slain | Level on entry | Level at the kill | Sling on entry | Deaths | Chambers | Turns | Motes on levels | Motes lost | Phials, charms worn at the kill |');
    console.log('|---|---:|---|---|---|---|---|---|---:|---:|---|');
    const places = games.reduce((longest, legs) => (legs.length > longest.length ? legs : longest), []);
    places.forEach((place, n) => {
      const legs = games.flatMap((all) => (all[n] ? [all[n]] : []));
      const of = (key) => legs.map((leg) => leg[key]);
      const kills = of('kill').filter((level) => level !== null);
      console.log(`| ${name(place)} | ${kills.length} of ${legs.length} | ${spread(of('enter'))} | ${spread(kills)} | +${spread(of('plus'))} | ${spread(of('deaths').map((d) => d.length))} | ${spread(of('chambers'))} | ${spread(of('turns'))} | ${median(of('banked'))} | ${median(of('lost'))} | ${mean(of('phials'))}, ${mean(of('slots'))} |`);
    });
    console.log('\n| Where they died, a game | | Slings in hand at the end |');
    console.log('|---|---|---|');
    places.forEach((place, n) => {
      const legs = games.flatMap((all) => (all[n] ? [all[n]] : []));
      const deaths = legs.flatMap((leg) => leg.deaths);
      const tally = (all) => Object.entries(Object.groupBy(all, (x) => x)).map(([id, some]) => [id, some.length]).sort((a, b) => b[1] - a[1]);
      const where = tally(deaths.map((d) => d.node)).map(([id, count]) => `${id} ${(count / legs.length).toFixed(1)}`);
      const vigil = deaths.filter((d) => d.cause === 'vigil').length;
      console.log(`| ${name(place)} | ${where.join(', ')}${deaths.length ? ` (${percent(vigil, deaths.length)} by the vigil line)` : ''} | ${tally(legs.map((leg) => leg.sling)).map(([id, count]) => `${id} ${count}`).join(', ')} |`);
    });
    console.log('');
  });
}

/** How often each chamber was won for each time it was tried, by both bots, the hardest first. A game that goes badly is in it more often. */
function chambersTried(games, areas) {
  console.log('| Area | Tries | Won | The three hardest | Under 15% |');
  console.log('|---|---:|---:|---|---|');
  for (let n = 0; n < areas; n++) {
    const legs = games.flatMap((legs) => (legs[n] ? [legs[n]] : []));
    const tries = legs.flatMap((leg) => leg.tries);
    if (tries.length === 0) continue;
    const share = (all) => (100 * wonBy(all)) / all.length;
    const nodes = Object.entries(Object.groupBy(tries, (t) => t.node)).map(([node, all]) => ({ node, won: share(all), of: all.length })).sort((a, b) => a.won - b.won);
    const told = ({ node, won, of }) => `${node} ${Math.round(won)}% of ${of}`;
    console.log(`| ${legs[0].area}, cycle ${legs[0].cycle} | ${tries.length} | ${Math.round(share(tries))}% | ${nodes.slice(0, 3).map(told).join(', ')} | ${nodes.filter((x) => x.won < 15).map((x) => x.node).join(', ') || '-'} |`);
  }
  console.log('');
}

async function deepwell(sim, options, { levels = '8,22,36,60', plus = '3,8,9,10', began, build }) {
  const pluses = plus.split(',').map(Number);
  const strengths = levels.split(',').map((level, i) => ({ level: Number(level), plus: pluses[i] ?? pluses.at(-1), began: Number(began) }));
  const builds = build?.split(',') ?? sim.ORIGIN_IDS;
  const jobs = strengths.flatMap((who) => builds.flatMap((of) => BOTS.map((bot) => ({ well: who, of, bot }))));
  const results = await runJobs(jobs, options, WELL_BATCH);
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

async function deals(sim, options, cycles, only) {
  const areas = sim.areasInOrder().filter(({ id }) => !only || only.includes(id));
  const jobs = cycles.flatMap((cycle) => areas.flatMap(({ id }) => sim.AREAS[id].nodes.filter((n) => n.chamber).map((n) => ({ dealt: true, area: id, node: n.id, kind: n.kind, cycle }))));
  const results = (await runJobs(jobs, { ...options, games: 1 }, 1)).map(([best]) => best);
  // Only what has been asked for: the numbers for the other cycles are to be kept.
  for (const [place, found] of Object.entries(Object.groupBy(jobs.map((job, i) => ({ ...job, ...results[i] })), ({ area, node }) => `${area}/${node}`)).sort()) {
    if (found.some(({ deal }) => deal > 0)) console.log(`  '${place}': [${found.map(({ deal }) => deal).join(', ')}],`);
  }
  const unfair = jobs.flatMap(({ area, node, cycle }, i) => (results[i].off > 0 ? [`${area}/${node}/${cycle} ${Math.round(100 * results[i].share)}%`] : []));
  console.log(`\n${jobs.length} chambers, ${results.filter((r) => r.deal > 0).length} dealt again. None was fair, and this was the nearest: ${unfair.join(', ') || 'nowhere'}.`);
}

/** What each job came to, in order: its games shared out and played on every core, with the same seeds for all. */
async function runJobs(jobs, options, batch = BATCH) {
  const { games } = options;
  const parts = jobs.flatMap((job, of) => Array.from({ length: Math.ceil(games / batch) }, (_, i) => ({ job, of, from: i * batch, to: Math.min(games, (i + 1) * batch) })));
  const results = jobs.map(() => []);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(parts.length, availableParallelism()) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      return new Promise((resolve, reject) => {
        worker.on('message', (done) => {
          done?.played.forEach((game, i) => (results[done.of][done.from + i] = game));
          if (next < parts.length) worker.postMessage(parts[next++]);
          else worker.terminate().then(resolve);
        });
        worker.on('error', reject);
      });
    }),
  );
  return results;
}

async function work() {
  const { bundle, cycle, aim, bare, build: name, oath } = workerData;
  const sim = await import(bundle);
  const build = buildNamed(name);
  const seedOf = (i) => 7919 * (i + 1);

  const chamberPlayer = ({ area, node, bot, levels, plus }) => {
    const { depth } = sim.AREAS[area];
    // At the boss's door with the phial that hangs on the way to it, and anywhere else with what is given above.
    const isDoor = sim.nodeOf(sim.AREAS[area], node).kind === 'boss';
    const character = comeBy(sim, characterOf(sim, build, oath), build, { areas: isDoor ? depth : depth - 1, slain: !isDoor, cycle });
    for (let i = 0; i < levels; i++) character.stats[levelOf(build, i)]++;
    character.level += levels;
    character.sling = { ...character.sling, plus: character.sling.plus + plus };
    const loadout = sim.loadoutOf(character);
    const chamber = sim.chamberFor(sim.AREAS[area], node, cycle);
    const carried = { health: loadout.maxHealth, phials: character.phialsMax, curse: 0 };
    return (seed) => {
      const { state, ...told } = play(sim, chamber, loadout, carried, seed, aim, bot === 'parry');
      return told;
    };
  };
  const wholePlayer = ({ areas, bot }) => (seed) => playRun(sim, build, seed, aim, bot === 'parry', areas, bare, cycle);

  const wellPlayer = ({ of, bot, well }) => (seed) => playWell(sim, buildNamed(of), seed, well, aim, bot === 'parry');

  parentPort.on('message', ({ job, of, from, to }) => {
    const playOne = job.dealt ? () => dealFor(sim, build, job, aim) : job.well ? wellPlayer(job) : job.whole ? wholePlayer(job) : chamberPlayer(job);
    parentPort.postMessage({ of, from, played: Array.from({ length: to - from }, (_, i) => playOne(seedOf(from + i))) });
  });
  parentPort.postMessage(null);
}

function quantile(numbers, share) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.round(share * (sorted.length - 1))];
}

const mean = (numbers) => (numbers.reduce((sum, n) => sum + n, 0) / numbers.length).toFixed(1);

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

if (isMainThread) await main();
else await work();
