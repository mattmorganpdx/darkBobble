// What keeps the bots to what a player knows. They could read the whole state, so whatever the screen does not show has
// to be taken from them: the humours in fog, and the end of a shot that the aim guide does not reach.

/** The humour of an orb in fog, as far as anyone can tell. It matches nothing. */
export const HIDDEN = 'hidden';

/** The state as it looks from outside: every fogged orb is of no humour. Fog is all that is hidden, so without any it is the state itself. */
export function seen(state) {
  const isHidden = (cell) => cell?.kind === 'orb' && cell.mod === 'fog' && cell.humour !== HIDDEN;
  if (!state.rows.some((row) => row.some(isHidden))) return state;
  return { ...state, rows: state.rows.map((row) => (row.some(isHidden) ? row.map((cell) => (isHidden(cell) ? { ...cell, humour: HIDDEN } : cell)) : row)) };
}

/** What a full bar of curse is worth, in orbs, short of what it does. It is worth little while there is little of it. */
const CURSED = 30;
/** And what it is to lose half of one's health for the rest of the way. */
const HOLLOWED = 30;

export function cursePrice(before, events) {
  let { curse } = before.player;
  let price = 0;
  for (const e of events) {
    if (e.kind !== 'curse') continue;
    price += CURSED * ((e.curse / 100) ** 2 - (curse / 100) ** 2) + (e.hollowed && !before.player.hollowed ? HOLLOWED : 0);
    curse = e.curse;
  }
  return price;
}

/**
 * How many times further than usual a shot at this angle goes from where it was meant. As far as the guide shows its way
 * the hand can be set to it. Beyond that the line has to be drawn on by eye, and it is out by as much more as there is
 * more of it. Mirrors `drawWay` in src/render/renderer.ts.
 */
export function strayOf(state, sim, angle) {
  const { points } = sim.battle.trace(state, angle);
  const legs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const long = (upTo) => legs.slice(0, upTo).reduce((sum, leg) => sum + leg, 0);
  const { guideLength, guideBounces } = state.loadout;
  const sight = Math.min(Infinity, ...state.enemies.map((e) => (e.health > 0 ? (sim.ENEMIES[e.def].shears ?? Infinity) : Infinity)));
  const guide = Math.min(state.snuffed ? sim.SNUFFED_GUIDE : Infinity, guideLength, sight);
  const shown = Math.min(guide, long(sight < Infinity ? 1 : guideBounces + 1));
  return Math.max(1, long() / shown);
}
