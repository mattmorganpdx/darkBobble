import { afterAll, describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { CHAPEL } from '../data/areas/chapel';
import { ARCHIVE_LOOT, ARCHIVE_PRIZES, ARCHIVE_STOCK } from '../data/areas/archive/gear';
import { CATACOMBS_LOOT, CATACOMBS_PRIZES, CATACOMBS_STOCK } from '../data/areas/catacombs/gear';
import { FOUNDRY_LOOT, FOUNDRY_PRIZES, FOUNDRY_STOCK } from '../data/areas/foundry/gear';
import { GARDENS_LOOT, GARDENS_PRIZES, GARDENS_STOCK } from '../data/areas/gardens/gear';
import { THRONE_LOOT, THRONE_PRIZES, THRONE_STOCK } from '../data/areas/throne/gear';
import { CHARMS } from '../data/charms';
import { CYCLES, LATER } from '../data/cycles';
import { BANDS } from '../data/tuning-spoils';
import { OATHS } from '../data/oaths';
import { ORIGINS } from '../data/origins';
import { RITES } from '../data/rites';
import { SLINGS } from '../data/slings';
import { DUPLICATE_SHARDS, GOODS_PRICE, MAX_PLUS, PLUS_WORTH, RITE_SLOTS_AT, SELL_SHARE } from '../data/tuning-gear';
import { battle } from '../sim/battle';
import { CHARGE_MAX } from '../sim/tuning';
import { SHOT_KINDS, type LootRoll } from '../sim/types';
import { RITE_RULES } from '../sim/rites';
import { loadoutOf, luckOf, newCharacter, riteSlots } from './character';
import { buy, canSell, equipCharm, equipRite, equipSling, offers, priceOf, reinforce, reinforceCost, removeCharm, removeRite, sell, sellPrice, unlock } from './gear';
import { resolve } from './loot';
import { die, enterChamber, finishChamber, newGame, rest, retreat, travel } from './run';
import { scaleFor } from './scale';
import { done } from './test-kit';
import { ORIGIN_IDS, STATS, type AreaDef, type AreaLoot, type Character, type GameState, type Item, type Ware } from './types';

const freeze = <T>(v: T): T => {
  if (typeof v === 'object' && v !== null) Object.values(Object.freeze(v)).forEach(freeze);
  return v;
};
/** A game somewhere, frozen, so that any function that changes what it is given throws. */
const game = (at: string, character: Partial<Character> = {}, over: Partial<GameState> = {}): GameState => {
  const state = newGame('lampwright', 42);
  return freeze({ ...state, at, ...over, character: { ...state.character, ...character } });
};
const pockets = (over: Partial<Character['inventory']>): Character['inventory'] => ({ shards: 0, keys: 0, pitch: 0, cure: 0, wick: 0, lees: 0, ...over });
const LANTERN = 'door-lantern';
const MERCHANT = 'poor-box';
const SMITH = 'cold-forge';

describe('origins', () => {
  it.each(ORIGIN_IDS)('%s starts with its spread and its kit, ready to use', (origin) => {
    const { character, carried } = newGame(origin, 1);
    const { stats, phials, kit } = ORIGINS[origin];
    const loadout = loadoutOf(character);
    expect(character).toMatchObject({ origin, stats, level: 1, sling: { id: kit.sling, plus: 0 }, slings: [] });
    expect(carried).toEqual({ health: loadout.maxHealth, phials, curse: 0 });
    expect(loadout.sling.id).toBe(kit.sling);
    expect(loadout.rites.map((r) => r.id)).toEqual(kit.rites ?? []);
    expect(loadout.rites.length).toBeLessThanOrEqual(riteSlots(character));
    for (const { id } of loadout.rites) expect(stats.attunement).toBeGreaterThanOrEqual(RITES[id].attunement);
    expect(character.equippedCharms).toEqual(kit.charms ?? []);
  });

  it('are as the design has them', () => {
    const phials = ORIGIN_IDS.map((o) => ORIGINS[o].phials);
    expect(phials).toEqual([4, 3, 3, 3, 3, 3]);
    expect(newCharacter('votary').rites).not.toEqual([]);
    expect(newCharacter('gleaner').charms).not.toEqual([]);
    const { stats } = ORIGINS.wretch;
    for (const origin of ORIGIN_IDS) expect(Object.values(ORIGINS[origin].stats).reduce((a, b) => a + b)).toBeGreaterThanOrEqual(Object.values(stats).reduce((a, b) => a + b));
  });
});

describe('the gear tables', () => {
  const things = [...Object.entries(SLINGS), ...Object.entries(RITES), ...Object.entries(CHARMS)];
  it.each(things)('%s has a name, a description and a price', (id, def) => {
    expect(def.id).toBe(id);
    expect(def.name && def.description).toBeTruthy();
    expect(def.price).toBeGreaterThan(0);
  });
  it('can be used: rites within the bar, slings with every step of reinforcement', () => {
    for (const rite of Object.values(RITES)) expect(rite.cost).toBeLessThanOrEqual(CHARGE_MAX);
    for (const sling of Object.values(SLINGS)) expect(sling.reinforce).toHaveLength(MAX_PLUS);
  });
});

describe('the roster', () => {
  const { chest, slain, named = {} } = CHAPEL.loot;
  const inChapel = [
    ...[chest, slain, ...Object.values(named)].flat().map((e) => e.item),
    ...CHAPEL.nodes.flatMap((n) => (n.kind === 'merchant' ? n.stock.map((w) => w.item) : [])),
  ];
  const ids = (items: Array<Item | null>): string[] => items.flatMap((item) => (item && 'id' in item ? [item.id] : []));

  it('is 9 slings, 12 rites and 24 charms, each found in one area, and the rest each from one order, one depth of the well or one cycle', () => {
    const again = Object.values(LATER).flat();
    // One for each change, and no two in the same cycle.
    expect(again.map((w) => w.cycle)).toEqual(CYCLES.map((_, i) => i + 2));
    const given = [...Object.values(OATHS).flatMap(({ rewards }) => rewards.map(({ item }) => item)), ...BANDS.flatMap((band) => band.gear), ...again.map((w) => w.item)];
    expect([SLINGS, RITES, CHARMS].map((table) => Object.keys(table).filter((id) => !ids(given).includes(id)).length)).toEqual([9, 12, 24]);
    const later = (loot: AreaLoot, stock: Ware[], prizes: { elite: Item; boss: Item }): string[] => ids([...loot.chest.map((e) => e.item), ...stock.map((w) => w.item), prizes.elite, prizes.boss]);
    const placed = [
      ...new Set(ids(inChapel)),
      ...later(CATACOMBS_LOOT, CATACOMBS_STOCK, CATACOMBS_PRIZES),
      ...later(ARCHIVE_LOOT, ARCHIVE_STOCK, ARCHIVE_PRIZES),
      ...later(GARDENS_LOOT, GARDENS_STOCK, GARDENS_PRIZES),
      ...later(FOUNDRY_LOOT, FOUNDRY_STOCK, FOUNDRY_PRIZES),
      ...later(THRONE_LOOT, THRONE_STOCK, THRONE_PRIZES),
      ...ids(given),
    ];
    expect(placed.sort()).toEqual([...Object.keys(SLINGS), ...Object.keys(RITES), ...Object.keys(CHARMS)].sort());
  });

  it('gives a first clear of the Chapel about a third of it', () => {
    const sure = new Set([...ids(CHAPEL.nodes.flatMap((n) => (n.kind === 'merchant' ? n.stock.map((w) => w.item) : []))), ...ids(Object.values(named).flat().map((e) => e.item))]);
    // And one from the chest.
    expect((sure.size + 1) / 45).toBeGreaterThan(0.25);
    expect(new Set(ids(inChapel)).size / 45).toBeLessThan(0.4);
  });

  it('has a sling for every way of throwing and every stat, a rite for every effect and a charm for every perk', () => {
    const slings = Object.values(SLINGS);
    for (const shot of SHOT_KINDS) expect(slings.some((s) => s.shot === shot), shot).toBe(true);
    for (const stat of STATS) expect(slings.some((s) => ['C', 'B', 'A', 'S'].includes(s.scaling.power[stat] ?? s.scaling.strike[stat] ?? '')), stat).toBe(true);
    expect(new Set(Object.values(RITES).map((r) => r.effect.kind))).toEqual(new Set(Object.keys(RITE_RULES)));
    const kinds = new Set(Object.values(CHARMS).flatMap((c) => c.perks.map((p) => p.kind)));
    for (const kind of ['stat', 'trigger', 'lastLight', 'humourPower', 'bankStrike', 'desperate', 'hollowPower', 'dropMotes', 'wholeMotes', 'missLimit', 'pushbackAt', 'curseResist', 'easyParry', 'riposte'] as const) expect(kinds, kind).toContain(kind);
  });
});

describe('the loadout', () => {
  const of = (over: Partial<Character>) => loadoutOf({ ...newCharacter('lampwright'), ...over });
  const stats = (over: Partial<Character['stats']>) => ({ ...newCharacter('lampwright').stats, ...over });

  it('takes the shot from the sling, and its harm from the stats the sling is graded for', () => {
    const hammer = { id: 'bell-hammer', plus: 0 };
    expect(of({ sling: hammer }).sling).toEqual({ id: 'bell-hammer', shot: 'shatter', pressWeight: 2 });
    const strong = stats({ might: 20 });
    // B in Might against the Censer-sling's C.
    expect(of({ sling: hammer, stats: strong }).power - of({ sling: hammer }).power).toBeGreaterThan(of({ stats: strong }).power - of({}).power);
    expect(of({ sling: hammer, stats: stats({ finesse: 20 }) }).strike).toBe(of({ sling: hammer }).strike);
  });

  it('gains harm with every reinforcement', () => {
    const power = Array.from({ length: MAX_PLUS + 1 }, (_, plus) => of({ sling: { id: 'censer-sling', plus }, stats: stats({ might: 30 }) }).power);
    for (let i = 1; i < power.length; i++) expect(power[i]).toBeGreaterThan(power[i - 1]);
    expect(power[MAX_PLUS]).toBeCloseTo((1 + MAX_PLUS * PLUS_WORTH) * power[0], -1);
  });

  it('works stat perks in, and leaves the sim the rest, each with where it came from', () => {
    const plain = of({});
    const hooded = of({ equippedCharms: ['mourners-hood', 'last-wick'] });
    expect(hooded.maxHealth).toBe(Math.round(1.2 * plain.maxHealth));
    expect(hooded.phialHeal).toBe(Math.round(1.2 * plain.phialHeal));
    expect(hooded.guideLength).toBe(plain.guideLength - 2.5);
    expect(hooded.perks).toEqual([{ kind: 'lastLight', from: 'last-wick' }]);
  });

  it('opens a rite slot at each threshold, and charges faster with Attunement', () => {
    expect(RITE_SLOTS_AT.map((a) => [a - 1, a].map((attunement) => riteSlots({ ...newCharacter('lampwright'), stats: stats({ attunement }) })))).toEqual([[0, 1], [1, 2], [2, 3], [3, 4]]);
    expect(of({}).chargeRate).toBe(1);
    expect(of({ stats: stats({ attunement: 20 }) }).chargeRate).toBeGreaterThan(1.3);
  });
});

describe('equipping, at a Lantern', () => {
  const owned: Partial<Character> = {
    slings: [{ id: 'bell-hammer', plus: 3 }],
    rites: ['kindle', 'unbind', 'stillness'],
    charms: ['mourners-hood', 'tithe-bell', 'last-wick'],
    stats: { ...newCharacter('lampwright').stats, attunement: 16 },
  };
  const here = game(LANTERN, owned);

  it('changes the sling in hand for one put away, plus and all', () => {
    const { character } = equipSling(here, 'bell-hammer')!.state;
    expect(character).toMatchObject({ sling: { id: 'bell-hammer', plus: 3 }, slings: [{ id: 'censer-sling', plus: 0 }] });
    expect(equipSling(here, 'censer-sling')).toBeNull();
    expect(equipSling(here, 'shroud-needle')).toBeNull();
  });

  it('puts rites in slots, moves them, and takes them out', () => {
    let state = equipRite(here, 'kindle', 0)!.state;
    state = equipRite(state, 'unbind', 1)!.state;
    expect(state.character.equippedRites).toEqual(['kindle', 'unbind']);
    expect(equipRite(state, 'stillness', 2)).toBeNull();
    expect(equipRite(state, 'kindle', 0)).toBeNull();
    expect(equipRite(state, 'unbind', 0)!.state.character.equippedRites).toEqual(['unbind', 'kindle']);
    expect(equipRite(state, 'stillness', 0)!.state.character.equippedRites).toEqual(['stillness', 'unbind']);
    expect(removeRite(state, 'kindle')!.state.character.equippedRites).toEqual(['unbind']);
    expect(removeRite(state, 'stillness')).toBeNull();
    // A slot past the end is the next free one.
    expect(equipRite(here, 'kindle', 1)!.state.character.equippedRites).toEqual(['kindle']);
  });

  it('asks for Attunement', () => {
    const dull = game(LANTERN, { ...owned, stats: { ...owned.stats!, attunement: 13 } });
    expect(equipRite(dull, 'unbind', 0)).toBeNull();
    expect(equipRite(dull, 'stillness', 0)).not.toBeNull();
    expect(equipRite(dull, 'stillness', 1)).toBeNull();
  });

  it('wears charms, as many as there are slots, and does not leave health above its maximum', () => {
    const hooded = equipCharm(here, 'mourners-hood', 0)!.state;
    expect(equipCharm(hooded, 'tithe-bell', 1)).not.toBeNull();
    expect(equipCharm(hooded, 'tithe-bell', 2)).toBeNull();
    expect(equipCharm(here, 'drowned-bead', 0)).toBeNull();
    expect(hooded.carried.health).toBe(100);
    const full = { ...hooded, carried: { ...hooded.carried, health: 125 } };
    expect(removeCharm(full, 'mourners-hood')!.state.carried.health).toBe(100);
  });

  it('is refused anywhere else', () => {
    for (const at of [MERCHANT, SMITH, 'narthex']) {
      const away = game(at, { ...owned, equippedRites: ['kindle'], equippedCharms: ['last-wick'] });
      expect([equipSling(away, 'bell-hammer'), equipRite(away, 'unbind', 0), removeRite(away, 'kindle'), equipCharm(away, 'tithe-bell', 0), removeCharm(away, 'last-wick')]).toEqual([null, null, null, null, null]);
    }
  });
});

describe('the smith', () => {
  it('reinforces for shards, in hand or put away, up to the last', () => {
    const state = game(SMITH, { slings: [{ id: 'bell-hammer', plus: 2 }], inventory: pockets({ shards: 4 }) });
    const first = reinforce(state)!;
    expect(first).toMatchObject({ sling: { id: 'censer-sling', plus: 1 }, cost: 1 });
    expect(first.state.character).toMatchObject({ sling: { plus: 1 }, inventory: { shards: 3 } });
    const other = reinforce(first.state, 'bell-hammer')!;
    expect(other.state.character).toMatchObject({ sling: { plus: 1 }, slings: [{ plus: 3 }], inventory: { shards: 1 } });
    expect(reinforce(other.state, 'bell-hammer')).toBeNull();
    expect(reinforce(state, 'shroud-needle')).toBeNull();
    expect(reinforceCost({ id: 'censer-sling', plus: MAX_PLUS })).toBeNull();
    expect(reinforce(game(SMITH, { sling: { id: 'censer-sling', plus: MAX_PLUS }, inventory: pockets({ shards: 99 }) }))).toBeNull();
    expect(reinforce(game(LANTERN, { inventory: pockets({ shards: 99 }) }))).toBeNull();
  });
});

describe('the merchant', () => {
  const rich = game(MERCHANT, { motes: 5000 });

  it('sells what is in stock, for motes', () => {
    const bought = buy(rich, 'pitch')!;
    expect(bought).toMatchObject({ item: { kind: 'pitch', count: 1 }, cost: priceOf({ kind: 'pitch', count: 1 }) });
    expect(bought.state.character).toMatchObject({ motes: 5000 - bought.cost, inventory: { pitch: 1 } });
    expect(buy(rich, 'nothing')).toBeNull();
    expect(buy(game(MERCHANT, { motes: 10 }), 'pitch')).toBeNull();
    expect(buy(game(LANTERN, { motes: 5000 }), 'pitch')).toBeNull();
    expect(offers(game(LANTERN))).toEqual([]);
  });

  it('has one thing more each time the Vigil has turned', () => {
    const forSale = (cycle: number) => offers(game(MERCHANT, {}, { cycle })).map((o) => o.ware.id);
    const first = forSale(1);
    expect(first).not.toContain('door-wedge');
    expect(buy(game(MERCHANT, { motes: 1e6 }), 'door-wedge')).toBeNull();
    for (const cycle of [2, 3, 4, 5, 6, 7]) expect(forSale(cycle).length, String(cycle)).toBe(first.length + cycle - 1);
    expect(forSale(8)).toEqual(forSale(7));
    expect(buy(game(MERCHANT, { motes: 1e6 }, { cycle: 2 }), 'door-wedge')!.state.character.charms).toContain('door-wedge');
  });

  it('runs out of what is limited, and sells gear once', () => {
    let state = rich;
    for (let i = 0; i < 5; i++) state = buy(state, 'shards')!.state;
    expect(offers(state).find((o) => o.ware.id === 'shards')).toMatchObject({ left: 0, buyable: false });
    expect(buy(state, 'shards')).toBeNull();
    const bead = buy(rich, 'drowned-bead')!.state;
    expect(bead.character.charms).toEqual(['drowned-bead']);
    expect(offers(bead).find((o) => o.ware.id === 'drowned-bead')).toMatchObject({ owned: true, buyable: false });
    expect(buy(bead, 'drowned-bead')).toBeNull();
  });

  it('buys what is not in use, for less', () => {
    const state = game(MERCHANT, { slings: [{ id: 'bell-hammer', plus: 1 }], rites: ['kindle'], charms: ['last-wick', 'tithe-bell'], equippedCharms: ['last-wick'], inventory: pockets({ cure: 2 }) });
    const cures: Item = { kind: 'cure', count: 2 };
    expect(sell(state, cures)).toMatchObject({ gained: Math.floor(SELL_SHARE * priceOf(cures)), state: { character: { inventory: { cure: 0 } } } });
    expect(sell(state, { kind: 'charm', id: 'tithe-bell' })!.state.character.charms).toEqual(['last-wick']);
    expect(sell(state, { kind: 'sling', id: 'bell-hammer' })!.state.character.slings).toEqual([]);
    const refused: Item[] = [{ kind: 'cure', count: 3 }, { kind: 'cure', count: -1 }, { kind: 'charm', id: 'last-wick' }, { kind: 'sling', id: 'censer-sling' }, { kind: 'rite', id: 'kindle' }];
    for (const item of refused) expect([canSell(state.character, item), sell(state, item)]).toEqual([false, null]);
    expect(sell(game(LANTERN, { inventory: pockets({ cure: 2 }) }), cures)).toBeNull();
  });

  it('pays for the shards a smith has put into a sling, at the same share', () => {
    const hammer: Item = { kind: 'sling', id: 'bell-hammer' };
    const paid = (plus: number) => sell(game(MERCHANT, { slings: [{ id: 'bell-hammer', plus }] }), hammer)!.gained;
    const spent = SLINGS['bell-hammer'].reinforce.slice(0, 4).reduce((sum, shards) => sum + shards, 0);
    expect(paid(0)).toBe(sellPrice(hammer));
    expect(paid(4)).toBe(Math.floor(SELL_SHARE * (priceOf(hammer) + spent * GOODS_PRICE.shards)));
    // What the screen says before is what is paid.
    expect(sellPrice({ ...hammer, plus: 4 })).toBe(paid(4));
  });

  it('asks more of someone who has been further down, wherever they buy', () => {
    const price = (over: Partial<GameState>) => offers(game(MERCHANT, {}, over)).find((o) => o.ware.id === 'pitch')!.price;
    const plain = priceOf({ kind: 'pitch', count: 1 });
    const been = (area: string) => ({ progress: { ...done({ kindled: [LANTERN] }), ...done({ kindled: [AREAS[area].start] }, area) } });
    expect(price({})).toBe(plain);
    expect(Math.abs(price(been('archive')) - plain * scaleFor(AREAS.archive, 1).motes)).toBeLessThanOrEqual(5);
    expect(price(been('throne'))).toBeGreaterThan(price(been('archive')));
    // The next cycle's Chapel pays more than this one's Throne, and so asks more.
    expect(price({ cycle: 2 })).toBeGreaterThan(price(been('throne')));
  });
});

describe('loot', () => {
  /** Wins the chamber stood at with this much found in it. */
  const winWith = (state: GameState, loot: LootRoll[], items = {}) => {
    const entered = enterChamber(state)!;
    const fight = battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed);
    return finishChamber(entered.state, { ...fight, phase: 'won', loot, items: { ...fight.items, ...items } })!;
  };

  it('comes out of the area tables, the same for the same save and roll', () => {
    const state = game('almonry');
    const chest: LootRoll = { source: 'chest', roll: 17 };
    const won = winWith(state, [chest]);
    expect(won.found).toHaveLength(1);
    expect(CHAPEL.loot.chest.map((e) => e.item)).toContainEqual(won.found[0].item);
    expect(winWith(state, [chest]).found).toEqual(won.found);
    const others = Array.from({ length: 40 }, (_, seed) => JSON.stringify(winWith({ ...state, seed }, [chest]).found[0].item));
    expect(new Set(others).size).toBeGreaterThan(3);
  });

  it('gives a chest and a key once a cycle, but the slain every time', () => {
    const rolls: LootRoll[] = [{ source: 'chest', roll: 3 }, { source: 'key', roll: 1 }, { source: 'slain', enemy: 'chandler', roll: 5 }];
    const won = winWith(game('almonry'), rolls);
    expect(won.found.map((f) => f.source)).toEqual(['chest', 'key', 'slain']);
    expect(won.state.character.inventory.keys).toBe(1);
    const { progress } = rest({ ...won.state, at: LANTERN })!.state;
    const again = winWith({ ...won.state, progress }, rolls);
    expect(again.found.map((f) => f.source)).toEqual(['slain']);
  });

  it('turns gear already owned into shards', () => {
    const state = game('chandlers-door', { charms: ['last-wick'] });
    const { found, state: after } = winWith(state, [{ source: 'slain', enemy: 'chandler', roll: 5 }]);
    expect(found).toEqual([{ source: 'slain', enemy: 'chandler', item: { kind: 'charm', id: 'last-wick' }, instead: { kind: 'shards', count: DUPLICATE_SHARDS } }]);
    expect(after.character).toMatchObject({ charms: ['last-wick'], inventory: { shards: DUPLICATE_SHARDS } });
  });

  it('finds nothing less often with Fortune', () => {
    const nothing = (fortune: number): number => {
      const character = { ...newCharacter('lampwright'), stats: { ...newCharacter('lampwright').stats, fortune } };
      return Array.from({ length: 3000 }, (_, roll) => resolve({ character, seed: 1 }, 'chapel', { source: 'slain', enemy: 'guttering', roll })).filter((r) => !r.found).length / 3000;
    };
    expect(luckOf(newCharacter('lampwright'))).toBe(1);
    expect(nothing(10)).toBeGreaterThan(0.72);
    expect(nothing(10)).toBeLessThan(0.8);
    expect(nothing(40)).toBeLessThan(nothing(10) - 0.05);
  });

  it('finds more with a lucky sling in hand', () => {
    const { sling } = newCharacter('lampwright');
    const plain = newCharacter('lampwright');
    expect(luckOf({ ...plain, sling: { ...sling, id: 'paupers-cradle' } })).toBeGreaterThan(luckOf(plain));
    expect(loadoutOf({ ...plain, sling: { ...sling, id: 'paupers-cradle' } }).perks).toEqual([]);
  });

  it('never drops from what the Chandler calls', () => {
    for (let roll = 0; roll < 200; roll++) expect(resolve(game('chandlers-door'), 'chapel', { source: 'slain', enemy: 'spill', roll }).found).toBeNull();
  });

  describe('behind a lock', () => {
    const vault: AreaDef = { ...CHAPEL, id: 'test-vault', nodes: CHAPEL.nodes.map((n) => (n.kind === 'treasure' ? { ...n, locked: true } : n)) };
    AREAS[vault.id] = vault;
    afterAll(() => void delete AREAS[vault.id]);
    const won = winWith(game('almonry', {}, { area: vault.id }), [{ source: 'chest', roll: 17 }]);

    it('waits for a key, through leaving and coming back', () => {
      expect(won).toMatchObject({ found: [], locked: true });
      expect(won.state.lockedChests).toEqual([{ area: vault.id, node: 'almonry', roll: 17 }]);
      expect(unlock(won.state)).toBeNull();
      const keyed: GameState = { ...won.state, character: { ...won.state.character, inventory: pockets({ keys: 2 }) } };
      expect(unlock(travel(keyed, 'nave')?.state ?? { ...keyed, at: 'nave' })).toBeNull();
      const { state, found } = unlock(keyed)!;
      expect(found).toHaveLength(1);
      expect(state).toMatchObject({ lockedChests: [], character: { inventory: { keys: 1 } } });
      expect(unlock(state)).toBeNull();
    });
  });
});

describe('items', () => {
  const fightWith = (inventory: Partial<Character['inventory']>, over: Partial<GameState> = {}) => {
    const entered = enterChamber(game('narthex', { motes: 200, inventory: pockets(inventory) }, { from: LANTERN, ...over }))!;
    return { entered, fight: battle.start(entered.chamber, entered.loadout, entered.carried, entered.seed) };
  };

  it('go into battle, and only what is left comes out', () => {
    const { entered, fight } = fightWith({ pitch: 2, wick: 1, shards: 5 });
    expect(fight.items).toEqual({ pitch: 2, cure: 0, wick: 1 });
    battle.act(fight, { kind: 'item', item: 'pitch' });
    expect(finishChamber(entered.state, { ...fight, phase: 'won' })!.state.character.inventory).toEqual(pockets({ pitch: 1, wick: 1, shards: 5 }));
    expect(die(entered.state, { ...fight, phase: 'lost' })!.state.character.inventory).toEqual(pockets({ pitch: 1, wick: 1, shards: 5 }));
  });

  it('wick: back to the last Lantern with every mote, the chamber as it was', () => {
    const { entered, fight } = fightWith({ wick: 1 });
    Object.assign(fight.player, { health: 40, motes: 60, phials: 1 });
    fight.loot = [{ source: 'slain', enemy: 'chandler', roll: 1 }];
    expect(retreat(entered.state, fight)).toBeNull();
    battle.act(fight, { kind: 'item', item: 'wick' });
    expect(finishChamber(entered.state, fight)).toBeNull();
    const back = retreat(entered.state, fight)!;
    expect(back).toMatchObject({ motes: 60, reclaimed: 0, wokeAt: LANTERN });
    expect(back.state).toMatchObject({ at: LANTERN, from: null, progress: entered.state.progress, battle: null, carried: { health: 40, phials: 1, curse: 0 } });
    expect(back.state.character).toMatchObject({ motes: 260, lifetimeMotes: 60, charms: [], inventory: pockets({}) });
  });

  it('wick: keeps a remnant cut loose, and leaves one still hanging', () => {
    const remnant = { area: 'chapel', node: 'narthex', motes: 90 };
    const { entered, fight } = fightWith({ wick: 1 }, { remnant });
    battle.act(fight, { kind: 'item', item: 'wick' });
    expect(retreat(entered.state, fight)!.state.remnant).toEqual(remnant);
    const taken = { ...fight, rows: [], player: { ...fight.player, motes: 90 } };
    expect(retreat(entered.state, taken)).toMatchObject({ motes: 90, reclaimed: 90, state: { remnant: null, character: { motes: 290, lifetimeMotes: 0 } } });
  });
});

describe('merchants and smiths on the map', () => {
  it('can be walked to and through, and hold no chamber', () => {
    const lantern = game('choir-lantern');
    for (const node of [MERCHANT, SMITH]) {
      const there = travel(lantern, node)!.state;
      expect(enterChamber(there)).toBeNull();
      expect(travel(there, 'choir-lantern')).not.toBeNull();
    }
  });
});
