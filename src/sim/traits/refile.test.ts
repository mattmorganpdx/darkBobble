import { expect, it } from 'vitest';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from '../test-kit';
import { HUMOURS, type EnemyAction, type Shot } from '../types';

const files: EnemyAction = { kind: 'recolour', amount: 0, windup: 1 };
/** One that files every turn, at the end of a ceiling with every humour the queue may need. */
const filing = (depth: number, seed = 1, pattern = [files]) =>
  begin(rowsOf('tmgemgt0', '.....mt'), { enemies: [{ def: foe({ traits: ['refile'], pattern }), at: { row: 0, col: 7 } }], loadout: { queueDepth: depth }, seed, missLimit: 99 });
const place = (shot: Shot) => (shot.kind === 'orb' ? HUMOURS.indexOf(shot.humour) : -1);
const idle = (state: ReturnType<typeof filing>) => shoot(state, orb('gilt'), { row: 1, col: 0 });

it('puts what is waiting in order, keeps the last of it, and leaves the queue as long as it was', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const state = filing(4, seed);
    state.queue = [orb('gilt'), orb('tide'), orb('moss'), orb('ember')];
    const events = idle(state);
    expect(kinds(events)).toContain('trait');
    const order = [state.loaded, ...state.queue].map(place);
    // The last is drawn after the filing.
    expect(order.slice(0, 4)).toEqual(order.slice(0, 4).sort((a, b) => a - b));
    expect(state.queue).toHaveLength(4);
    expect(order[0]).toBe(HUMOURS.indexOf('ember'));
    expect(eventOf(events, 'queue')?.loaded).toEqual(state.loaded);
  }
});

it('takes Bone out of the queue when it can, even when only one is waiting', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const state = filing(1, seed);
    state.rows[0][3] = { kind: 'orb', humour: 'bone' };
    state.queue = [{ kind: 'orb', humour: 'bone' }];
    const kept = structuredClone(state);
    idle(state);
    // It stays only if what was drawn to go with it was Bone too.
    if (state.loaded.kind === 'orb' && state.loaded.humour === 'bone') continue;
    expect(kept.queue[0]).not.toEqual(state.loaded);
    return;
  }
  throw new Error('it never took one');
});

it('leaves a wild at the front, and does nothing when it does something else', () => {
  const state = filing(3);
  state.queue = [orb('moss'), { kind: 'wild' }, orb('tide')];
  idle(state);
  expect(state.loaded).toEqual({ kind: 'wild' });

  const other = filing(2, 1, [{ kind: 'strike', amount: 1, windup: 1 }]);
  other.queue = [orb('moss'), orb('tide')];
  expect(kinds(idle(other))).not.toContain('trait');
  expect(other.loaded).toEqual(orb('moss'));
});
