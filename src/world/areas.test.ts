// What must be true of every area, registered or yet to come. docs/AREAS.md points here.
import { describe, expect, it } from 'vitest';
import { PARCELS } from '../areas/every';
import { WORDS } from '../data/areas';
import { chapel } from '../data/areas/chapel';
import { DEPTHS } from '../data/tuning-world';
import { ENEMIES } from '../data/enemies';
import { WANDERERS } from '../data/wanderers';
import { isTrait } from '../sim/traits';
import { chambersOf, EVERY_AREA, REGISTERED } from '../testing/areas';
import { chamberFor, hasChamber, nodeOf, openEdges } from './area';
import { rulesIn } from './later';
import { chamberProblems } from './chamber';
import { priceOf } from './gear';
import { floating, neighbours } from './grid';
import type { ChamberDef } from '../sim/types';
import type { Item } from './types';

const SEEDS = 250;
/** Characters that fit beside a mark at 360 pixels, in three lines. */
const LONGEST_MESSAGE = 60;

describe('the registry', () => {
  it('has one area at each depth, no two with the same id, and no enemy twice', () => {
    expect(new Set(REGISTERED.map((a) => a.depth)).size).toBe(REGISTERED.length);
    for (const { depth } of REGISTERED) expect(depth >= 1 && depth <= DEPTHS.length && Number.isInteger(depth)).toBe(true);
    const packs = [chapel, ...PARCELS.map((parcel) => parcel.pack)];
    const enemies = packs.flatMap((pack) => pack.enemies.map((e) => e.id));
    expect(new Set(enemies).size).toBe(enemies.length);
    expect(packs.map((pack) => pack.area.id)).toEqual(expect.arrayContaining(REGISTERED.map((a) => a.id)));
  });
});

describe.each(EVERY_AREA.map((area) => [area.id, area] as const))('%s', (id, area) => {
  const { nodes, edges, shortcuts } = area;
  const chambers = nodes.filter(hasChamber);

  it('has a Lantern to begin at, and one boss, who is in its chamber', () => {
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
    expect(nodeOf(area, area.start).kind).toBe('lantern');
    const bosses = nodes.flatMap((n) => (n.kind === 'boss' ? [n] : []));
    expect(bosses).toHaveLength(1);
    const [{ boss, chamber }] = bosses;
    expect(ENEMIES[boss]?.boss).toBe(true);
    expect(chamber.enemies.map((e) => e.def)).toContain(boss);
    expect(chamber.goal.kind).toBe('boss');
  });

  it('joins every node to the start, and only names nodes that exist', () => {
    for (const node of openEdges(area, shortcuts.map((s) => s.id)).flat()) nodeOf(area, node);
    const seen = new Set([area.start]);
    for (let i = 0; i < nodes.length; i++) for (const [a, b] of edges) if (seen.has(a) || seen.has(b)) seen.add(a).add(b);
    expect(seen.size).toBe(nodes.length);
    for (const { lever } of shortcuts) expect(chambers.find((n) => n.id === lever)?.chamber.relics.map((r) => r.relic), lever).toContain('lever');
  });

  it('keeps nodes a thumb apart on a 390 by 700 map', () => {
    for (const a of nodes) for (const b of nodes) {
      if (a !== b) expect(Math.hypot((a.x - b.x) * 390, (a.y - b.y) * 700), `${a.id} and ${b.id}`).toBeGreaterThan(48);
    }
    for (const { x, y } of nodes) expect(x >= 0 && x <= 1 && y >= 0 && y <= 1).toBe(true);
  });

  it('gives and sells only what there is', () => {
    const { chest, slain, named = {} } = area.loot;
    const stalls = nodes.flatMap((n) => (n.kind === 'merchant' ? [n.stock] : []));
    const items = [...[chest, slain, ...Object.values(named)].flat().map((e) => e.item), ...stalls.flat().map((w) => w.item)];
    for (const item of items) if (item) expect(priceOf(item)).toBeGreaterThan(0);
    for (const enemy of Object.keys(named)) expect(ENEMIES).toHaveProperty([enemy]);
    for (const stock of stalls) expect(new Set(stock.map((w) => w.id)).size).toBe(stock.length);
  });

  it('has words for everyone and everything in it', () => {
    const { keepers, messages, door, epitaph, descent, arrival } = WORDS[id];
    for (const node of nodes) {
      if (node.kind === 'merchant' || node.kind === 'smith' || node.kind === 'oaths') expect(node.who.startsWith(keepers[node.who]?.short), node.who).toBe(true);
      if (node.kind === 'wanderer') expect(WANDERERS[node.who]?.stages.map((s) => `${s.at.area}/${s.at.node}`), node.who).toContain(`${id}/${node.id}`);
    }
    for (const { first, again, after } of Object.values(keepers)) expect([first, ...again, ...after].every((lines) => lines.length > 0) && again.length > 0 && after.length > 0).toBe(true);
    for (const line of [...Object.values(door), epitaph.title, ...epitaph.lines, ...Object.values(descent)]) expect(line.length).toBeGreaterThan(0);
    if (area.depth > 1) expect(arrival?.length).toBeGreaterThan(0);

    expect(new Set(messages.map((m) => m.id)).size).toBe(messages.length);
    for (const { text, at = [] } of messages) {
      expect(text.length, text).toBeLessThanOrEqual(LONGEST_MESSAGE);
      for (const node of at) expect(hasChamber(nodeOf(area, node)), node).toBe(true);
    }
    // One that never lies is not worth doubting.
    expect(messages.some((m) => m.lie) && messages.some((m) => !m.lie)).toBe(true);
  });
});

describe('every enemy', () => {
  it.each(Object.values(ENEMIES).map((def) => [def.id, def] as const))('%s can do what its data says', (_, def) => {
    for (const trait of def.traits ?? []) expect(isTrait(trait), trait).toBe(true);
    // One that hid at 1 could never be parried.
    if (def.hides !== undefined) expect(def.hides).toBeGreaterThanOrEqual(1);
    if (def.moves !== undefined) expect([def.moves > 0, def.shape.length, def.rooted]).toEqual([true, 0, false]);
    if (def.aura) expect(def.aura.harm !== undefined || def.aura.armour !== undefined).toBe(true);
  });
});

describe('every wanderer', () => {
  const real = (item: Item): boolean => priceOf(item) > 0;
  it.each(Object.values(WANDERERS).map((def) => [def.id, def] as const))('%s is where the story says, wherever there is such a place', (id, { stages, name, short }) => {
    expect(name.startsWith(short)).toBe(true);
    for (const { at, first, gives = [], asks, sells = [], until = [] } of stages) {
      const area = EVERY_AREA.find((a) => a.id === at.area);
      if (area) expect(nodeOf(area, at.node)).toMatchObject({ kind: 'wanderer', who: id });
      expect(first.length).toBeGreaterThan(0);
      expect([...gives, ...(asks ? [asks.item, ...(asks.gives ?? [])] : []), ...sells.map((w) => w.item)].every(real)).toBe(true);
      for (const condition of until) {
        if (condition.kind === 'given') expect(asks).toBeDefined();
        const there = 'area' in condition ? EVERY_AREA.find((a) => a.id === condition.area) : undefined;
        if (there && condition.kind === 'slain') expect(there.nodes).toContainEqual(expect.objectContaining({ boss: condition.boss }));
        if (there && condition.kind === 'kindled') expect(nodeOf(there, condition.node).kind).toBe('lantern');
      }
    }
  });
});

describe('every chamber', { timeout: 240_000 }, () => {
  it.each(chambersOf(EVERY_AREA))(`%s is sound for ${SEEDS} seeds, with a remnant in it and without`, (_, area, id) => {
    const node = nodeOf(area, id);
    if (!hasChamber(node)) throw new Error(id);
    for (let deal = 1; deal <= SEEDS; deal++) {
      const cycle = 1 + (deal % 8);
      const plain = chamberFor(area, id, cycle, { deal });
      expect(chamberProblems(plain), plain.id).toEqual([]);
      expect(plain.rows).toHaveLength(node.chamber.rows);
      expect(plain.humours).toEqual(node.chamber.humours);
      const enemies = node.chamber.enemies.flatMap((e) => (e.place === 'pair' ? [e.def, e.def] : [e.def]));
      expect(plain.enemies.map((e) => e.def).slice(0, enemies.length)).toEqual(enemies);
      // Nobody goes alone, once a cycle has said so.
      const strays = plain.enemies.length - enemies.length;
      expect(strays === 0 || (strays === 1 && rulesIn(cycle).company === 1 && (node.kind === 'chamber' || node.kind === 'treasure')), plain.id).toBe(true);

      const marked = chamberFor(area, id, cycle, { deal, remnant: 777 });
      expect(chamberProblems(marked), `${plain.id} with a remnant`).toEqual([]);
      const changed = marked.rows.flatMap((row, r) => row.flatMap((cell, c) => (JSON.stringify(cell) === JSON.stringify(plain.rows[r][c]) ? [] : [{ r, cell }])));
      expect(changed).toEqual([{ r: expect.any(Number), cell: { kind: 'relic', relic: 'remnant', value: 777 } }]);
      expect(changed[0].r / (plain.rows.length - 1)).toBeGreaterThan(0.1);
      expect(changed[0].r / (plain.rows.length - 1)).toBeLessThan(0.9);
    }
  });

  it.each(chambersOf(REGISTERED))('%s offers a big drop: freeing a few touching orbs of one humour cuts loose ten or more', (_, area, id) => {
    const node = nodeOf(area, id);
    // There is not that much to a low ceiling.
    if (hasChamber(node) && (node.chamber.outline ?? area.style?.outline) === 'lowCeiling') return;
    for (let cycle = 1; cycle <= 7; cycle++) expect(bestDrop(chamberFor(area, id, cycle)), `${id} ${cycle}`).toBeGreaterThanOrEqual(10);
    for (let deal = 1; deal <= 50; deal++) expect(bestDrop(chamberFor(area, id, 1, { deal })), `${id}, deal ${deal}`).toBeGreaterThanOrEqual(10);
  });
});

/** The most cells that fall from freeing any one group of two to six touching orbs. */
function bestDrop(def: ChamberDef): number {
  const { rows } = def;
  let best = 0;
  rows.forEach((row, r) => row.forEach((cell, col) => {
    if (cell?.kind !== 'orb') return;
    const group = [{ row: r, col }];
    for (const at of group) {
      for (const n of neighbours(at, rows.length)) {
        const other = rows[n.row][n.col];
        if (other?.kind === 'orb' && other.humour === cell.humour && !group.some((g) => g.row === n.row && g.col === n.col)) group.push(n);
      }
    }
    if (group.length < 2 || group.length > 6) return;
    const cut = rows.map((cells) => [...cells]);
    for (const g of group) cut[g.row][g.col] = null;
    best = Math.max(best, floating(cut).length);
  }));
  return best;
}
