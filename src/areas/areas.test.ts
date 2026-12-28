// The other tests have every area loaded (`setupFiles`). These begin with a world as a player's is: the Chapel, and sketches.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AreaDef, AreaSketch, GameState } from '../world/types';
import V7 from '../world/fixtures/save-v7.json';
import { PARCELS } from './every';

const IDS = PARCELS.map(({ pack }) => pack.area.id);

const sketch = ({ id, name, depth, theme, start, last, nodes }: AreaDef): AreaSketch => ({ id, name, depth, theme, start, ...(last && { last }), nodes: nodes.map((node) => ({ id: node.id, kind: node.kind, name: node.name, ...('phial' in node && { phial: node.phial }), ...('slot' in node && { slot: node.slot }) })) });
/** A place to a line. */
const written = (): string =>
  `{\n${PARCELS.map(({ pack }) => {
    const { nodes, ...rest } = sketch(pack.area);
    return `  ${JSON.stringify(rest.id)}: {\n    ${JSON.stringify(rest).slice(1, -1)},\n    "nodes": [\n${nodes.map((n) => `      ${JSON.stringify(n)}`).join(',\n')}\n    ]\n  }`;
  }).join(',\n')}\n}\n`;

it('sketches.json says what the areas do. If one has changed, `pnpm test -u` writes it again', async () => {
  expect(Object.keys(JSON.parse(written()))).toEqual(IDS);
  await expect(written()).toMatchFileSnapshot('../data/areas/sketches.json');
});

/** The modules as they are when the page opens. */
async function fresh() {
  vi.resetModules();
  const [areas, data, looks, tracks, traits, { ENEMIES }, travel, run, save, scale, book, art, gains] = await Promise.all([
    import('./index'),
    import('../data/areas'),
    import('../render/areas'),
    import('../audio/tracks'),
    import('../sim/traits'),
    import('../data/enemies'),
    import('../world/travel'),
    import('../world/run'),
    import('../world/save'),
    import('../world/scale'),
    import('../ui/oath-book'),
    import('../ui/gear-art'),
    import('../world/gains'),
  ]);
  return { ...areas, ...data, ...looks, ...tracks, ...traits, ENEMIES, ...travel, ...run, ...save, ...scale, ...book, ...art, ...gains };
}
type World = Awaited<ReturnType<typeof fresh>>;
let world: World;
beforeEach(async () => void (world = await fresh()));

/** At the Chapel's last door, with the Chandler dead. */
const atTheDoor = (): GameState => ({
  ...world.newGame('lampwright', 7),
  at: 'chandlers-door',
  progress: { chapel: { kindled: ['door-lantern'], cleared: ['chandlers-door'], shortcuts: [], slain: ['chandler'], opened: [] } },
});
const stored = (state: unknown) => {
  const kept = new Map([[world.SAVE_KEY, JSON.stringify(state)]]);
  return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
};

describe('before anything is loaded', () => {
  it('has the Chapel, and knows of the rest', () => {
    expect(Object.keys(world.AREAS)).toEqual(['chapel']);
    expect(world.areasInOrder().map((a) => a.id)).toEqual(['chapel', ...IDS]);
    expect(world.wayDown(atTheDoor(), world.AREAS.chapel.nodes.find((n) => n.kind === 'boss')!)?.name).toBe(PARCELS[0].pack.area.name);
    expect(world.sketchOf('toString')).toBeUndefined();
  });

  it.each(PARCELS.map(({ pack }) => [pack.area.id, pack.area] as const))('reads a save in %s, and sets it aside only if it is broken', (id, area) => {
    const state: GameState = { ...world.newGame('lampwright', 7), area: id, at: area.nodes[1].id, lastLantern: area.start, progress: { [id]: { kindled: [area.start], cleared: [area.nodes[1].id], shortcuts: [], slain: [], opened: [] } }, lockedChests: [{ area: id, node: area.nodes[1].id, roll: 1 }] };
    const good = stored(state);
    expect(world.load(good)).toEqual(state);
    expect([...good.kept.keys()]).toEqual([world.SAVE_KEY]);
    expect(world.load(stored({ ...state, at: 'nowhere' }))).toBeNull();
  });

  it('gives an older save what it has earned in areas that are not there, and says where the rest is', () => {
    const old = world.load(stored(V7))!;
    expect(Object.keys(world.AREAS)).toEqual(['chapel']);
    expect(old.character).toMatchObject({ charmSlots: 3, phialsMax: 5, once: ['catacombs/bearers-turning', 'archive/readers-door'] });
    expect(world.shutSlots(old.character)).toHaveLength(1);
    expect(world.shutSlots(world.newGame('wretch', 1).character)).toHaveLength(2);
  });

  it('asks as much in the Chapel of someone who has been to the bottom', () => {
    const { progress } = atTheDoor();
    expect(world.priceScale({ area: 'chapel', cycle: 1, progress })).toBe(1);
    expect(world.priceScale({ area: 'chapel', cycle: 1, progress: { ...progress, throne: progress.chapel } })).toBe(world.priceScale({ area: 'throne', cycle: 1, progress }));
    expect(world.priceScale({ area: 'throne', cycle: 1, progress })).toBeGreaterThan(1);
  });

  it('says so rather than go to an area that is not there', async () => {
    const state = atTheDoor();
    expect(() => world.descend(state)).toThrow(/catacombs is not loaded/);
    await world.loadAreas(['catacombs']);
    expect(world.descend(state)?.state).toMatchObject({ area: 'catacombs', at: world.AREAS.catacombs.start });
  });
});

describe('loadAreas', () => {
  it.each(IDS)('brings all that is needed to play %s with only the Chapel beside it', async (id) => {
    await world.loadAreas([id]);
    expect(Object.keys(world.AREAS)).toEqual(['chapel', id]);
    expect(world.areasInOrder().map((a) => a.id)).toEqual(['chapel', ...IDS]);
    const { nodes, theme } = world.AREAS[id];
    expect(world.WORDS[id]).toBeDefined();
    expect(world.themeOf(theme)).not.toBe(world.themeOf('chapel'));
    expect(world.trackOf(theme, 'boss')).toBe(`${theme}-boss`);
    const met = new Set(nodes.flatMap((n) => ('chamber' in n ? n.chamber.enemies.map((e) => e.def) : [])));
    for (const def of met) {
      expect(world.ENEMIES, `${def} is of an area that may not be loaded`).toHaveProperty([def]);
      const { pattern, phases = [], traits = [] } = world.ENEMIES[def];
      for (const { summons } of [pattern, ...phases.map((p) => p.pattern)].flat()) if (summons) met.add(summons);
      for (const trait of traits) expect(world.isTrait(trait), `${trait} is not in src/areas/${id}.ts`).toBe(true);
      expect(world.artOf(def), def).toBeDefined();
    }
  });

  it('loads an area once, however often it is asked for', async () => {
    await Promise.all([world.loadAreas(['archive', 'archive']), world.loadAreas(['archive'])]);
    const { archive } = world.AREAS;
    await world.loadAreas(['archive', 'chapel']);
    expect(world.AREAS.archive).toBe(archive);
    expect(world.TRACKS.filter((t) => t === 'archive')).toHaveLength(1);
  });

  it('leaves the world as it was when an area cannot be had, and can be asked again', async () => {
    let isUp = false;
    vi.doMock('./foundry', async (original) => {
      if (!isUp) throw new Error('offline');
      return original();
    });
    try {
      world = await fresh();
      await expect(world.loadAreas(['gardens', 'foundry'])).rejects.toThrow();
      await vi.waitFor(() => expect(world.isLoaded('gardens')).toBe(true));
      expect([world.isLoaded('foundry'), world.sketchOf('foundry')?.name]).toEqual([false, 'The Foundry of Bells']);
      isUp = true;
      // Vitest keeps a mock that threw. A browser asks again.
      vi.resetModules();
      await world.loadAreas(['foundry']);
      expect(world.isLoaded('foundry')).toBe(true);
    } finally {
      vi.doUnmock('./foundry');
    }
  });

  it('brings the book of oaths, for whoever has ever sworn to one', async () => {
    const state = world.newGame('lampwright', 7);
    expect(world.areasOf(state)).toEqual(['chapel']);
    const sworn = { ...state, character: { ...state.character, oath: 'gilders', oaths: { gilders: { rank: 3, counts: {} } } } };
    expect(world.load(stored(sworn))).toEqual(sworn);
    expect(world.areasOf(sworn)).toEqual(['chapel', world.OATH_BOOK]);
    const tip = { kind: 'charm', id: 'gilders-tip' } as const;
    const unknown = world.itemArt({ kind: 'charm', id: 'unheard-of' });
    expect([world.isLoaded(world.OATH_BOOK), world.itemArt(tip), world.figureOf('Averil, Who Witnesses')]).toEqual([false, unknown, undefined]);
    expect(world.oathBook).toThrow(/not loaded/);
    await world.loadAreas(world.areasOf(sworn));
    expect(world.isLoaded(world.OATH_BOOK)).toBe(true);
    expect(world.itemArt(tip)).not.toBe(unknown);
    expect(world.figureOf('Averil, Who Witnesses')).toBeDefined();
    expect(world.oathBook().aboutOf('gilders')).toContain('Leaf');
  });

  it('asks for the field only where there is a chamber to go on with, so that the title need not wait for it', () => {
    const state = world.newGame('lampwright', 7);
    expect(world.areasOf(state)).not.toContain(world.FIELD);
    expect(world.areasOf({ ...state, battle: {} as GameState['battle'] })).toContain(world.FIELD);
    expect(world.isLoaded(world.FIELD)).toBe(false);
    expect(world.theField).toThrow(/not loaded/);
  });

  it('rejects for an area there is not', async () => {
    await expect(world.loadAreas(['nowhere'])).rejects.toThrow(/no area nowhere/);
  });
});
