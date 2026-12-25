import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { TURNS } from '../data/deepwell';
import { ENEMIES } from '../data/enemies';
import { FLOOR_EASE, LEAST_MISSES, MIX, STRETCH, TURNS_AT } from '../data/tuning-deepwell';
import { MOST_SUNK } from '../data/tuning-world';
import { DEPTHS } from '../data/tuning-world';
import { battle } from '../sim/battle';
import { DEFAULT_LOADOUT } from '../sim/tuning';
import { chamberProblems } from './chamber';
import { drawsOn } from './draws';
import { depthOfLevel, floorAt, floorChamber, floorScale, shardsOn, turnsAt, underTurns } from './floors';
import { hasLantern } from './place';

const SEEDS = [1, -77, 123_456_789, 2 ** 31 - 1];
const LEVEL = 22;
const FAR = [1000, 1001, 1004, 1005, 2000, 9_995, 1_000_000];
const floorsOf = (seed: number, count: number) => Array.from({ length: count }, (_, i) => floorAt(seed, i + 1, LEVEL));

describe('every floor', { timeout: 120_000 }, () => {
  it.each(SEEDS)('down to 500 of well %i builds, and has in it all it takes to win', (seed) => {
    for (const number of [...Array.from({ length: 500 }, (_, i) => i + 1), ...FAR]) {
      const floor = floorAt(seed, number, LEVEL);
      const chamber = floorChamber(seed, floor);
      expect(chamberProblems(chamber), chamber.id).toEqual([]);
      expect(chamber.missLimit, chamber.id).toBeGreaterThanOrEqual(LEAST_MISSES);
      expect(chamber.sunk ?? 0, chamber.id).toBeLessThanOrEqual(MOST_SUNK);
      // Whoever is said to be there is.
      const wanted = floor.params.enemies.map((e) => e.def);
      expect([...new Set(chamber.enemies.map((e) => e.def))].sort(), chamber.id).toEqual([...new Set(wanted)].sort());
      if (floor.warden) expect(ENEMIES[floor.warden].rooted, chamber.id).toBe(true);
      const start = battle.start(chamber, DEFAULT_LOADOUT, { health: 100, phials: 3, curse: 0 }, 5);
      expect(start.phase).toBe('playing');
      expect(JSON.parse(JSON.stringify(start))).toEqual(start);
      for (const { health, intent } of start.enemies) expect(Number.isSafeInteger(health) && health > 0 && Number.isSafeInteger(intent.amount), chamber.id).toBe(true);
    }
  });

  it('is the same every time it is asked for, and another in another well', () => {
    for (const number of [1, 5, 37, 200]) {
      const again = () => floorChamber(9, floorAt(9, number, LEVEL));
      expect(again()).toEqual(again());
      expect(floorChamber(10, floorAt(10, number, LEVEL)).rows).not.toEqual(again().rows);
    }
  });

  it('has the same clot for a stronger character, and changes nothing for a remnant but one orb', () => {
    for (const number of [3, 5, 48, 150]) {
      const floor = floorAt(4, number, LEVEL);
      const plain = floorChamber(4, floor);
      const shape = (rows: typeof plain.rows) => rows.map((row) => row.map((c) => c?.kind));
      expect(shape(floorChamber(4, floorAt(4, number, 50)).rows)).toEqual(shape(plain.rows));
      const marked = floorChamber(4, floor, 321);
      expect(chamberProblems(marked)).toEqual([]);
      const changed = marked.rows.flat().filter((cell, i) => JSON.stringify(cell) !== JSON.stringify(plain.rows.flat()[i]));
      expect(changed).toEqual([{ kind: 'relic', relic: 'remnant', value: 321 }]);
    }
  });
});

describe('what a floor draws on', () => {
  it('is one area for five floors at a time to begin with, and two after that', () => {
    for (const seed of SEEDS) {
      for (let floor = 1; floor <= 200; floor++) {
        const areas = drawsOn(seed, floor);
        expect(areas[0]).toBe(drawsOn(seed, Math.ceil(floor / STRETCH) * STRETCH)[0]);
        expect(areas).toHaveLength(floor <= MIX.after ? 1 : 2);
        expect(new Set(areas).size).toBe(areas.length);
      }
      // No deeper at first than somebody fresh from the Chapel would find strange.
      expect(AREAS[drawsOn(seed, 1)[0]].depth).toBeLessThanOrEqual(2);
      const first = [1, 6, 11, 16].map((floor) => drawsOn(seed, floor)[0]);
      expect(new Set(first).size).toBe(first.length);
    }
  });

  it('is, in the end, everything there is', () => {
    const floors = floorsOf(1, 500);
    const own = Object.values(AREAS);
    expect(new Set(floors.map((f) => f.host))).toEqual(new Set(own.map((a) => a.id)));
    const met = new Set(floors.flatMap((f) => f.params.enemies.map((e) => e.def)));
    const all = own.flatMap((area) => area.nodes.flatMap((n) => ('chamber' in n ? n.chamber.enemies.map((e) => e.def) : [])));
    expect([...new Set(all)].filter((def) => !met.has(def))).toEqual([]);
    expect(new Set(floors.map((f) => f.params.outline ?? 'masses')).size).toBe(5);
    expect(new Set(floors.flatMap((f) => (f.params.features ?? []).map((x) => x.kind))).size).toBe(5);
    expect(new Set(floors.map((f) => f.params.goal.kind))).toEqual(new Set(['slay', 'clear', 'reach', 'boss']));
  });

  it('has a warden before every Lantern and nowhere else', () => {
    for (const floor of floorsOf(3, 100)) {
      expect(floor.kind === 'warden').toBe(hasLantern(floor.number));
      expect(floor.isBoss).toBe(floor.params.goal.kind === 'boss');
    }
  });
});

describe('the turns of the well', () => {
  it('are none at first, then more at once the further down', () => {
    expect(turnsAt(1, TURNS_AT[0].from - 1)).toEqual([]);
    for (const { from, count } of TURNS_AT) expect(turnsAt(1, from)).toHaveLength(count);
    for (let floor = 1; floor <= 400; floor++) {
      const turns = turnsAt(1, floor);
      expect(new Set(turns).size).toBe(turns.length);
      expect(turns).toEqual(turnsAt(1, Math.ceil(floor / STRETCH) * STRETCH));
    }
  });

  it('all come round before one comes back, and never the same twice running', () => {
    expect(TURNS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(TURNS.map((t) => t.id)).size).toBe(TURNS.length);
    for (const seed of SEEDS) {
      const first = Array.from({ length: 5 * TURNS.length }, (_, i) => turnsAt(seed, TURNS_AT[0].from + i * STRETCH)[0].id);
      expect(new Set(first.slice(0, TURNS.length)).size).toBe(TURNS.length);
      first.forEach((id, i) => i > 0 && expect(id).not.toBe(first[i - 1]));
    }
  });

  it.each(TURNS.map((turn) => [turn.id, turn] as const))('%s does something', (_, { rules }) => {
    const { loadout, ...chamber } = rules;
    expect(Object.keys(rules).length).toBeGreaterThan(0);
    if (loadout) expect(underTurns(DEFAULT_LOADOUT, [{ id: '', name: '', does: '', rules }])).not.toEqual(DEFAULT_LOADOUT);
    else expect(Object.keys(chamber).length).toBeGreaterThan(0);
  });

  it('change the floors they are in force on', () => {
    const [from] = TURNS_AT;
    for (const seed of SEEDS) {
      for (let floor = from.from; floor < 160; floor += STRETCH) {
        const { turns, params, scale } = floorAt(seed, floor, LEVEL);
        const has = (id: string) => turns.some((t) => t.id === id);
        for (const [id, kind] of [['standing-fog', 'fog'], ['bad-water', 'curse'], ['held-fast', 'chains'], ['dry-tinder', 'embers']] as const) if (has(id)) expect(params.features?.map((f) => f.kind)).toContain(kind);
        if (has('low-roof')) expect(params.sunk).toBeGreaterThanOrEqual(2);
        if (has('heavy-hands')) expect(scale.harm).toBeGreaterThan(floorScale(floor, LEVEL).harm * 1.3);
      }
    }
    expect(underTurns({ ...DEFAULT_LOADOUT, phialHeal: 41 }, [TURNS.find((t) => t.id === 'thin-oil')!]).phialHeal).toBe(21);
  });
});

describe('how hard a floor is', () => {
  it('pays as the middle of the area the character belongs to, and begins well short of it', () => {
    DEPTHS.forEach(({ enter, leave, health, harm, guard, motes }, i) => {
      const middle = (enter + leave) / 2;
      expect(depthOfLevel(middle)).toBeCloseTo(i + 1);
      const scale = floorScale(1, middle);
      expect(scale.motes).toBeCloseTo(motes);
      // In the first area there is nothing to be ahead of.
      const least = i === 0 ? 1 : 0.2;
      for (const [part, value] of Object.entries({ health: health * FLOOR_EASE.health, harm: harm * FLOOR_EASE.harm, guard })) {
        expect(scale[part as keyof typeof scale]).toBeLessThanOrEqual(value + 1e-9);
        expect(scale[part as keyof typeof scale]).toBeGreaterThan(value * least - 1e-9);
      }
    });
    expect(depthOfLevel(1)).toBe(1);
    expect(depthOfLevel(60)).toBeGreaterThan(DEPTHS.length);
  });

  it('never stops rising, for anyone, and stays a number', () => {
    for (const level of [1, 8, 22, 60, 500]) {
      let last = floorScale(1, level);
      for (const floor of [...Array.from({ length: 300 }, (_, i) => i + 2), ...FAR]) {
        const next = floorScale(floor, level);
        for (const part of ['health', 'harm', 'guard', 'motes'] as const) {
          expect(Number.isFinite(next[part])).toBe(true);
          expect(next[part], `${part} on floor ${floor} at level ${level}`).toBeGreaterThan(last[part]);
        }
        last = next;
      }
    }
  });

  it('matters less who you are, the deeper it is', () => {
    const gap = (floor: number) => floorScale(floor, 60).health / floorScale(floor, 8).health;
    expect(gap(1)).toBeGreaterThan(gap(50));
    expect(gap(50)).toBeGreaterThan(gap(200));
    expect(gap(2000)).toBeLessThan(1.05);
  });

  it('gives shards in lots no larger than the last area does', () => {
    expect(shardsOn(1, 8)).toBe(DEPTHS[0].shards);
    expect(shardsOn(5000, 8)).toBe(DEPTHS[DEPTHS.length - 1].shards);
  });
});
