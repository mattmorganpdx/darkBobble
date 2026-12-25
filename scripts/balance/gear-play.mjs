// How the bots use what they hold: rites, pitch, and what they know of their sling. `./bots.mjs` picks the shots.
//
// A thing that changes the shot (an ember, a wild, pitch) is tried first and used if the best turn after it beats the
// best turn without it by more than the thing is worth keeping for. What answers a blow waits for one that the turn it
// has picked will not parry.

import { HIDDEN } from './honest.mjs';

/** What a turn has to be better by, for each point of charge spent on it. Nothing, once the bar is nearly full. */
const PER_CHARGE = 0.15;
const PITCH_WORTH = 9;
/** A strike not worth answering. */
const LIGHT_BLOW = 12;
/** A row of the view this low is close enough to the vigil line to spend on. */
const LOW_ROW = 9;
const NEARLY_FULL = 0.9;

export const worthOfCharge = (state, cost) => (state.charge >= state.chargeMax * NEARLY_FULL ? 0 : cost * PER_CHARGE);

/** The guide shows a needle where it will crit, so its thrower knows. No one else does. */
export const foreseen = (loadout) => (loadout.sling.shot === 'needle' ? loadout : { ...loadout, critChance: 0 });

/** One target for each thing an aimed rite could do: a humour, an enemy, or a cell. */
export function aimsOf(state, slot, sim) {
  const { kind } = state.loadout.rites[slot].effect;
  const what = ({ row, col }) => (kind === 'unbind' ? state.rows[row][col].humour : kind === 'bolt' ? state.rows[row][col].id : `${row},${col}`);
  return [...new Map(sim.riteTargets(state, slot).map((at) => [what(at), at])).entries()].filter(([it]) => it !== HIDDEN).map(([, at]) => at);
}

export function ritesInPlaceOfAShot(state, sim) {
  return state.loadout.rites.flatMap(({ effect, cost }, slot) =>
    sim.RITE_RULES[effect.kind].takesTurn && sim.canCast(state, slot) ? aimsOf(state, slot, sim).map((target) => ({ command: { kind: 'rite', slot, target }, price: worthOfCharge(state, cost) })) : [],
  );
}

const isBlighted = (cell) => cell?.kind === 'stone' || cell?.mod === 'cursed';
const lowestRow = ({ rows, scroll }) => rows.findLastIndex((row) => row.some(Boolean)) - scroll;

/**
 * Does everything worth doing before the turn, and returns the turn to take. `think(state)` gives the best turn there is
 * and its `score` and `events`; `copy(state)` a state safe to play on; `seen(state)` what the player can see of it.
 */
export function prepare(state, sim, thinkOf, copy, seen) {
  const { act } = sim.battle;
  const think = (s) => thinkOf(seen(s));
  let turn = think(state);
  const slots = state.loadout.rites.map((rite, slot) => ({ ...rite, slot }));
  const cast = (slot, target) => act(state, { kind: 'rite', slot, target }).length > 0;
  /** Uses something if the best turn that follows is better by more than `price`. */
  const tryOut = (command, price) => {
    const trial = copy(seen(state));
    if (act(trial, command).length === 0) return;
    const after = think(trial);
    if (after.score <= turn.score + price) return;
    act(state, command);
    turn = after;
  };

  for (const { slot, effect, cost } of slots) {
    if (!sim.canCast(state, slot)) continue;
    const { health, maxHealth } = state.player;
    switch (effect.kind) {
      case 'lamplight':
        if (cast(slot)) turn = think(state);
        break;
      case 'absolve': {
        const blight = (at) => [at, ...sim.neighbours(at)].filter(({ row, col }) => isBlighted(state.rows[row]?.[col])).length;
        const [best] = aimsOf(state, slot, sim).sort((a, b) => blight(b) - blight(a) || b.row - a.row);
        if ((blight(best) > 1 || worthOfCharge(state, cost) === 0) && cast(slot, best)) turn = think(state);
        break;
      }
      case 'reprieve':
        if ((state.pressed >= effect.rows || lowestRow(state) >= LOW_ROW) && cast(slot)) turn = think(state);
        break;
      case 'mend':
        if (health <= maxHealth * (1 - effect.share)) cast(slot);
        break;
      case 'load':
        tryOut({ kind: 'rite', slot }, worthOfCharge(state, cost));
        break;
    }
  }
  // Only once it is all lost: until then a Lantern does as much for nothing.
  if (state.player.hollowed && state.items.cure > 0 && act(state, { kind: 'item', item: 'cure' }).length > 0) turn = think(state);
  if (state.items.pitch > 0 && state.boons.pitch === 0) tryOut({ kind: 'item', item: 'pitch' }, PITCH_WORTH);

  const isAnswered = (enemy) => turn.events.some((e) => (e.kind === 'stagger' || e.kind === 'slain') && e.enemy === enemy.id);
  const due = state.enemies.filter((e) => e.health > 0 && e.countdown === 1 && !isAnswered(e));
  const blows = due.filter((e) => e.intent.kind === 'strike').map((e) => e.intent.amount);
  const pain = blows.reduce((sum, amount) => sum + amount, 0);
  const isPressed = lowestRow(state) >= LOW_ROW && due.some((e) => e.intent.kind === 'press');
  if (state.boons.still === 0 && (pain > LIGHT_BLOW || isPressed)) {
    // Half of the first blow is enough to live through, or it is not.
    const warded = pain - Math.floor((blows[0] ?? 0) * sim.WARD_FACTOR);
    const order = isPressed || warded >= state.player.health ? ['still', 'ward'] : ['ward', 'still'];
    for (const kind of order) {
      if (kind === 'ward' && blows.length === 0) continue;
      const rite = slots.find(({ slot, effect }) => effect.kind === kind && sim.canCast(state, slot));
      if (rite && cast(rite.slot)) break;
    }
  }
  return turn;
}
