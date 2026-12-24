// The ear against what the sim really sends, in the order it sends it.
import { expect, it } from 'vitest';
import { battle } from '../sim/battle';
import { begin, orb, rowsOf } from '../sim/test-kit';
import { CHARGE_MAX } from '../sim/tuning';
import { SHOT_KINDS, type BattleEvent, type BattleState, type EquippedRite, type Loadout, type Shot, type ShotKind } from '../sim/types';
import { BattleEar } from './battle-ear';

const sling = (shot: ShotKind): Partial<Loadout> => ({ sling: { id: shot, shot, pressWeight: 1 } });

function keys(state: BattleState, events: BattleEvent[]): string[] {
  const ear = new BattleEar();
  ear.sling = state.loadout.sling.shot;
  return events.flatMap((event) => ear.hear(event, { shotSpeed: 30, boss: false })?.key ?? []);
}
function fire(rows: string, shot: ShotKind, loaded: Shot): string[] {
  const state = begin(rowsOf(rows), { loadout: sling(shot) });
  state.loaded = loaded;
  return keys(state, battle.act(state, { kind: 'fire', angle: 0 }));
}

it('hears a shatter break an orb, and break only the chain of a chained one', () => {
  expect(fire('tmtmtmtm', 'shatter', orb('gilt')).slice(0, 3)).toEqual(['shot', 'shatter', 'attach']);
  expect(fire('LLLLLLLL', 'shatter', orb('gilt')).slice(0, 3)).toEqual(['shot', 'chain', 'attach']);
});

it('hears no other sling break anything', () => {
  for (const kind of SHOT_KINDS.filter((k) => k !== 'shatter')) {
    for (const rows of ['eeeeeeee', 'FFFFFFFF', 'LLLLLLLL']) {
      const heard = fire(rows, kind, orb('ember'));
      expect(heard).not.toContain('shatter');
      expect(heard).not.toContain('chain');
      expect(heard.includes('shot-second')).toBe(kind === 'twin');
    }
  }
});

it('hears a mending rite once as it is said, and then once a turn', () => {
  const mend: EquippedRite = { id: 'mend', cost: 10, effect: { kind: 'mend', share: 0.3, turns: 2 } };
  const state = begin(rowsOf('tmtmtmtm'), { loadout: { rites: [mend] }, health: 20 });
  state.charge = CHARGE_MAX;
  const events = battle.act(state, { kind: 'rite', slot: 0 });
  for (let turn = 0; turn < 2; turn++) {
    state.loaded = orb('gilt');
    events.push(...battle.act(state, { kind: 'fire', angle: 0 }));
  }
  expect(keys(state, events).filter((key) => /mend|heal/.test(key))).toEqual(['rite-mend', 'boon-mend', 'boon-mend']);
});
