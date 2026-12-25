// Finds the clots of the later cycles (`FAIR_DEALS` in src/data/cycle-changes.ts). What hangs in a chamber is the same in every cycle, but
// how it hangs is dealt afresh, and by that alone it may be won once in ten times or nine. The first cycle's were looked at
// one by one. For the others the bot plays each, and where one is a wall it is dealt again until one is fair.
import { play } from './bots.mjs';
import { comeTo, LEVELS } from './carried.mjs';

/**
 * Shares won, by somebody just come to the area and whole, that are fair. Several are gone through on one rest, so a row of
 * ordinary chambers that are each won half the time is a wall, though none of them is one.
 */
const FAIR = { chamber: [0.68, 0.97], treasure: [0.6, 0.97], elite: [0.42, 0.9], boss: [0.3, 0.8] };
const MOST_DEALS = 30;
/** Games to see whether a clot is worth a longer look, and then in all. */
const GLANCE = 12;
const LOOK = 60;

export const CYCLES = Object.keys(LEVELS).map(Number);

/** Whether freeing a few touching orbs of one humour cuts ten or more loose, as `src/world/areas.test.ts` asks of every chamber but those under a low ceiling. */
function hasDrop(sim, rows) {
  if (rows.length <= LOW) return true;
  const key = ({ row, col }) => `${row},${col}`;
  const like = (from) => {
    const { humour } = rows[from.row][from.col];
    const group = [from];
    for (const at of group) for (const n of sim.neighbours(at)) if (rows[n.row]?.[n.col]?.humour === humour && !group.some((g) => key(g) === key(n))) group.push(n);
    return group;
  };
  return rows.some((cells, row) => cells.some((cell, col) => {
    if (cell?.kind !== 'orb') return false;
    const group = like({ row, col });
    if (group.length < 2 || group.length > 6) return false;
    const cut = rows.map((c, r) => c.map((x, i) => (group.some((g) => g.row === r && g.col === i) ? null : x)));
    return sim.floating(cut).length >= DROP;
  }));
}
/** Rows of the tallest clot under a low ceiling, and what makes a drop. */
const LOW = 12;
const DROP = 10;

/** The first fair deal of one chamber in one cycle, or the nearest to it there was, and how often it was won. */
export function dealFor(sim, build, { area: id, node, kind, cycle }, aim) {
  const area = sim.AREAS[id];
  const loadout = sim.loadoutOf(comeTo(sim, build, cycle, area));
  const carried = { health: loadout.maxHealth, phials: 4, curse: 0 };
  const [least, most] = FAIR[kind];
  let best = null;
  for (let deal = 0; deal < MOST_DEALS; deal++) {
    const chamber = sim.chamberFor(area, node, cycle, { deal });
    if (!hasDrop(sim, chamber.rows)) continue;
    const won = (from, to) => Array.from({ length: to - from }, (_, i) => play(sim, chamber, loadout, carried, 7919 * (from + i + 1), aim, false).won).filter(Boolean).length;
    let wins = won(0, GLANCE);
    let games = GLANCE;
    if (wins / GLANCE > least - 0.2) {
      wins += won(GLANCE, LOOK);
      games = LOOK;
    }
    const share = wins / games;
    const off = Math.max(least - share, share - most, 0) + (games < LOOK ? 1 : 0);
    if (!best || off < best.off) best = { deal, share, off };
    if (off === 0) break;
  }
  return best;
}
