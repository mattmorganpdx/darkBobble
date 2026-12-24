import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { WANDERERS } from '../data/wanderers';
import { onlyTheChapelAndProving, PROVING } from '../testing/areas';
import { buy, offers } from './gear';
import { newGame, travel } from './run';
import { done } from './test-kit';
import type { AreaDef, GameState, WandererDef } from './types';
import { askedFor, callOn, giveTo, leftBehind, meet, stageOf, wandererAt } from './wanderers';

onlyTheChapelAndProving();

const PEW = 'last-pew';
const { ibbot } = WANDERERS;
const [first, second, third] = ibbot.stages;
const freeze = <T>(v: T): T => {
  if (typeof v === 'object' && v !== null) Object.values(Object.freeze(v)).forEach(freeze);
  return v;
};
/** At the pew, with so many shards. */
const atPew = (shards = 0, over: Partial<GameState> = {}): GameState => {
  const state = newGame('lampwright', 7);
  return freeze({ ...state, at: PEW, from: 'nave', progress: done({ cleared: ['narthex', 'nave'] }), character: { ...state.character, inventory: { ...state.character.inventory, shards } }, ...over });
};
const slain = { progress: done({ cleared: ['narthex', 'nave', 'chandlers-door'], slain: ['chandler'] }) };

/** An area that is not there yet, with the wanderer's place in it. */
const later = (id: string, depth: number): AreaDef => ({ ...PROVING, id, depth, nodes: [...PROVING.nodes, { id: 'ibbot', kind: 'wanderer', name: 'A Place', who: 'ibbot', x: 0.9, y: 0.1 }] });

describe('in the Chapel', () => {
  it('sits off the Nave, and is met there with a gift, once', () => {
    expect(travel(atPew(0, { at: 'nave', from: 'narthex' }), PEW)).not.toBeNull();
    const met = meet(atPew())!;
    expect(met).toMatchObject({ isFirst: true, lines: first.first, found: [{ source: 'gift', item: first.gives![0] }] });
    expect(met.state.character.inventory.cure).toBe(1);
    expect(met.state.met).toEqual({ ibbot: { visits: 1, stage: 0, here: 1, given: false } });
    const again = meet(met.state)!;
    expect(again).toMatchObject({ isFirst: false, lines: first.again[0], found: [] });
    expect(meet(again.state)!.lines).toBe(first.again[1]);
    expect(again.state.character.inventory.cure).toBe(1);
  });

  it('takes what is asked for, once, and only from someone who has it', () => {
    expect(giveTo(atPew(5))).toBeNull();
    const poor = meet(atPew(0))!.state;
    expect(askedFor(poor)).toMatchObject({ canGive: false });
    expect(giveTo(poor)).toBeNull();
    const met = meet(atPew(3))!.state;
    const given = giveTo(met)!;
    expect(given.lines).toBe(first.asks!.thanks);
    expect(given.state.character.inventory).toMatchObject({ shards: 2, pitch: 2, cure: 1 });
    expect(askedFor(given.state)).toBeNull();
    expect(giveTo(given.state)).toBeNull();
    expect(meet(given.state)!.state.met.ibbot).toMatchObject({ given: true, here: 2 });
  });

  it('can still be given to by someone who comes when the Chandler is already dead, for as long as they stay', () => {
    const met = meet(atPew(1, slain))!.state;
    expect(askedFor(met)).toMatchObject({ canGive: true });
    const given = giveTo(met)!.state;
    expect(meet(given)).toMatchObject({ isFirst: false, lines: first.again[0] });
    expect(wandererAt(travel(given, 'nave')!.state, PEW)).toBeNull();
  });

  it('is nobody anywhere else, nor in a battle', () => {
    expect(wandererAt(atPew(0, { at: 'nave' }))).toBeNull();
    expect(meet(atPew(0, { at: 'poor-box' }))).toBeNull();
    expect(meet(atPew(0, { battle: {} as GameState['battle'] }))).toBeNull();
  });
});

describe('a story', () => {
  const metOnce = meet(atPew(9))!.state;

  it('waits where it is until its next part is due, and for as long as there is nowhere for it to go on', () => {
    expect(stageOf(metOnce, ibbot)?.index).toBe(0);
    const over = { ...metOnce, ...slain, at: 'nave' };
    expect(stageOf(over, ibbot)).toBeNull();
    expect([wandererAt(over, PEW), meet({ ...over, at: 'nave' })]).toEqual([null, null]);
    expect(leftBehind(over, PEW)).toBe(first.gone);
    // Never met: still there, whoever is dead.
    expect(stageOf(atPew(0, slain), ibbot)?.index).toBe(0);
    expect(leftBehind(atPew(), PEW)).toBeNull();
  });

  describe('with somewhere to go on to', () => {
    beforeEach(() => void (AREAS.archive = later('archive', 3)));
    afterEach(() => {
      delete AREAS.archive;
      delete AREAS.catacombs;
    });

    it('passes over a part whose place does not exist yet', () => {
      const over = { ...metOnce, ...slain, area: 'archive', at: 'ibbot' };
      expect(stageOf(over, ibbot)?.index).toBe(2);
      const met = meet(over)!;
      expect(met).toMatchObject({ isFirst: true, lines: third.first });
      expect(met.state.met.ibbot).toEqual({ visits: 2, stage: 2, here: 1, given: false });
      // And ends there, even once the part it missed is to be had.
      AREAS.catacombs = later('catacombs', 2);
      expect(stageOf(met.state, ibbot)?.index).toBe(2);
      expect(meet(met.state)!.lines).toBe(third.again[0]);
    });

    it('goes through every part in turn, each waiting for its own', () => {
      AREAS.catacombs = later('catacombs', 2);
      const below = { ...metOnce, ...slain, area: 'catacombs', at: 'ibbot' };
      expect(leftBehind({ ...below, area: 'archive' }, 'ibbot')).toBeNull();
      const met = meet(below)!;
      expect(met.lines).toBe(second.first);
      expect(stageOf(met.state, ibbot)?.index).toBe(1);
      const given = giveTo(met.state)!;
      expect(given.lines).toBe(second.asks!.thanks);
      // Not while they are being spoken to.
      expect(wandererAt(given.state)?.index).toBe(1);
      const left = { ...given.state, at: PROVING.start };
      expect(wandererAt(left, 'ibbot')).toBeNull();
      expect(leftBehind(left, 'ibbot')).toBe(second.gone);
      expect(stageOf(left, ibbot)?.index).toBe(2);
    });
  });
});

describe('the other things one may want', () => {
  const place = { area: 'chapel', node: PEW };
  const trial = (until: NonNullable<WandererDef['stages'][number]['until']>): WandererDef => ({ ...ibbot, stages: [{ ...first, until }, { ...first, first: ['Next.'], sells: [{ id: 'pitch', item: { kind: 'pitch', count: 1 }, price: 5, limit: 1 }] }] });
  afterEach(() => void (WANDERERS.ibbot = ibbot));

  it.each([
    [{ kind: 'level', least: 4 } as const, { character: { ...atPew().character, level: 4 } }],
    [{ kind: 'deaths', least: 2 } as const, { tally: { deaths: 2, turns: 0 } }],
    [{ kind: 'kindled', area: 'chapel', node: 'choir-lantern' } as const, { progress: done({ kindled: ['choir-lantern'] }) }],
  ])('%o', (condition, so) => {
    const def = (WANDERERS.ibbot = trial([condition]));
    const met = { ...meet(atPew())!.state, at: 'nave' };
    expect(stageOf(met, def)?.index).toBe(0);
    expect(stageOf({ ...met, ...so }, def)?.index).toBe(1);
  });

  it('sells, if that is what they do, as a merchant would', () => {
    WANDERERS.ibbot = trial([]);
    const once = meet(atPew())!.state;
    expect([wandererAt(once)?.index, offers(once)]).toEqual([0, []]);
    expect(wandererAt(travel(once, 'nave')!.state, PEW)).toMatchObject({ index: 1, stage: { at: place } });
    const again = meet(once)!;
    expect(again).toMatchObject({ isFirst: true, lines: ['Next.'] });
    const met = again.state;
    const rich = { ...met, character: { ...met.character, motes: 12 } };
    expect(offers(rich).map((o) => [o.ware.id, o.price, o.left])).toEqual([['pitch', 5, 1]]);
    const bought = buy(rich, 'pitch')!.state;
    expect(bought.character).toMatchObject({ motes: 7, inventory: { pitch: 1 } });
    expect(buy(bought, 'pitch')).toBeNull();
    expect(offers(atPew())).toEqual([]);
  });
});

it('keepers are counted by name', () => {
  const once = callOn(atPew(), 'Osk the Pew-Opener');
  expect(once.visits).toBe(1);
  const twice = callOn(once.state, 'Osk the Pew-Opener');
  expect([twice.visits, callOn(twice.state, 'Marl, Who Mends').visits, callOn(twice.state, 'toString').visits]).toEqual([2, 1, 1]);
});
