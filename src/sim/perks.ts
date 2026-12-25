// The perks that go off: what sets each one off, and what it gives. The ones that only change a number are in ./modifiers.
import { harm } from './combat';
import { isGuarded, living } from './enemies';
import { harmFactor } from './modifiers';
import { pushBack } from './press';
import { WARD_FACTOR } from './tuning';
import { addCharge, dropLoose, gainMotes, heal, liftCurse, payOut, setBoon, type Turn } from './turn';
import type { PerkGift, PerkTrigger } from './types';

type Due = Turn['due'][number];

/** Sees to everything that has happened since the last time, and to what comes of that. */
export function settlePerks(turn: Turn): void {
  const { state, events } = turn;
  for (let due = turn.due.shift(); due; due = turn.due.shift()) {
    for (const [index, perk] of state.loadout.perks.entries()) {
      if (perk.kind !== 'trigger' || !goesOff(turn, perk.when, due)) continue;
      const from = events.length;
      // A gift that comes to nothing is not worth showing.
      if (give(turn, perk.gift, due)) events.splice(from, 0, { kind: 'perk', index, from: perk.from });
    }
  }
}

function goesOff(turn: Turn, when: PerkTrigger, due: Due): boolean {
  if (when.on !== due.on) return false;
  if (when.on === 'pop') return turn.popped >= when.least;
  if (when.on === 'drop') return turn.dropped >= when.least;
  return true;
}

function give(turn: Turn, gift: PerkGift, due: Due): boolean {
  const { state, events } = turn;
  switch (gift.give) {
    case 'motes': {
      const amount = Math.round(gift.amount * state.loadout.moteGain);
      gainMotes(turn, amount);
      return amount > 0;
    }
    case 'heal':
      return heal(turn, gift.amount, 'perk');
    case 'mend':
      return heal(turn, Math.max(1, Math.round(state.player.maxHealth * gift.share)), 'perk');
    case 'charge':
      return addCharge(turn, gift.amount);
    case 'ward':
      if (state.boons.ward > 0) return false;
      setBoon(turn, 'ward', 1);
      return true;
    case 'shot':
      turn.gifted = { kind: gift.shot };
      return true;
    case 'pushback':
      return pushBack(state, gift.rows, events);
    case 'cleanse':
      return liftCurse(turn, gift.amount);
    case 'hurt': {
      const it = due.enemy !== undefined && due.on !== 'slay' ? [state.enemies[due.enemy]] : living(state);
      const hurt = it.filter((e) => e.health > 0 && !isGuarded(e));
      const amount = state.loadout.power * gift.power * harmFactor(state);
      for (const enemy of hurt) harm(turn, enemy, [{ source: 'perk', amount, crit: false, weak: false }], false);
      dropLoose(turn);
      payOut(turn);
      return hurt.length > 0;
    }
  }
}

/** An enemy's strike lands. A ward halves it, and a last light can hold at 1 what would have killed. */
export function wound(turn: Turn, strike: number, from: number): void {
  const { state, events } = turn;
  const { player, boons, loadout, spent } = state;
  const warded = boons.ward > 0;
  if (warded) setBoon(turn, 'ward', boons.ward - 1);
  const amount = warded ? Math.ceil(strike * WARD_FACTOR) : strike;
  player.health = Math.max(0, player.health - amount);
  const saved = player.health > 0 ? -1 : loadout.perks.findIndex((p, i) => p.kind === 'lastLight' && !spent.includes(i));
  if (saved >= 0) {
    player.health = 1;
    state.spent = [...spent, saved];
  }
  events.push({ kind: 'wound', amount, health: player.health, from });
  if (saved >= 0) events.push({ kind: 'perk', index: saved, from: loadout.perks[saved].from });
  if (player.health > 0) turn.due.push({ on: 'wound', enemy: from });
}
