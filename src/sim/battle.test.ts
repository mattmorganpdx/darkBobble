import { describe, expect, it } from 'vitest';
import { rngOf } from '../core/rng';
import { demoChamber } from '../data/demo';
import { battle } from './battle';
import { floating, inField, lowestRow, neighbours, type Rows } from './grid';
import { DEFAULT_LOADOUT, DEFAULT_PHIALS, MOTES_PER_DROP, MOTES_PER_POP, TOUCH_DISTANCE } from './tuning';
import {
  cellCentre,
  COLS,
  MAX_ANGLE,
  REST_ROW,
  ROW_PITCH,
  rowLength,
  SLING,
  VIGIL_ROW,
  type BattleEvent,
  type BattleState,
  type Cell,
  type CellRef,
  type ChamberDef,
  type Goal,
  type Loadout,
  type Shot,
} from './types';

const LEGEND: Record<string, Cell | null> = {
  '.': null,
  e: { kind: 'orb', humour: 'ember' },
  t: { kind: 'orb', humour: 'tide' },
  m: { kind: 'orb', humour: 'moss' },
  g: { kind: 'orb', humour: 'gilt' },
  '*': { kind: 'wild' },
  '#': { kind: 'stone' },
  $: { kind: 'relic', relic: 'motes', value: 50 },
  K: { kind: 'relic', relic: 'key', value: 0 },
  X: { kind: 'enemy', id: 0 },
};

/** Rows as text, row 0 first. Odd rows are 7 long. */
function rowsOf(...text: string[]): Rows {
  return text.map((line, row) => {
    const cells = [...line.replace(/ /g, '')].map((ch) => (LEGEND[ch] ? { ...LEGEND[ch] } : null));
    expect(cells).toHaveLength(rowLength(row));
    return cells;
  });
}

function begin(rows: Rows, options: { goal?: Goal; loadout?: Partial<Loadout>; seed?: number; health?: number; missLimit?: number } = {}): BattleState {
  const chamber: ChamberDef = {
    id: 'test',
    name: 'Test',
    goal: options.goal ?? { kind: 'clear' },
    rows,
    enemies: [],
    humours: ['ember', 'tide', 'moss'],
    missLimit: options.missLimit ?? 5,
  };
  return battle.start(chamber, { ...DEFAULT_LOADOUT, ...options.loadout }, { health: options.health ?? 100, phials: DEFAULT_PHIALS, curse: 0 }, options.seed ?? 1);
}

const orb = (humour: 'ember' | 'tide' | 'moss' | 'gilt'): Shot => ({ kind: 'orb', humour });
const kinds = (events: BattleEvent[]) => events.map((e) => e.kind);
const eventOf = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) =>
  events.find((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);

/** An angle whose shot lands in this cell. */
function angleTo(state: BattleState, at: CellRef): number {
  for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.002) {
    const { lands } = battle.trace(state, a);
    if (lands?.row === at.row && lands.col === at.col) return a;
  }
  throw new Error(`no shot reaches ${at.row},${at.col}`);
}
function shoot(state: BattleState, shot: Shot, at: CellRef): BattleEvent[] {
  state.loaded = shot;
  return battle.act(state, { kind: 'fire', angle: angleTo(state, at) });
}

describe('grid', () => {
  it('has neighbours exactly one diameter away, and no others', () => {
    const all = Array.from({ length: 6 }, (_, row) => Array.from({ length: rowLength(row) }, (_, col) => ({ row, col }))).flat();
    for (const a of all.filter((c) => c.row > 0 && c.row < 5)) {
      const near = all.filter((b) => {
        const p = cellCentre(a.row, a.col);
        const q = cellCentre(b.row, b.col);
        return Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - 1) < 1e-9;
      });
      const byPlace = (x: CellRef, y: CellRef) => x.row - y.row || x.col - y.col;
      expect(neighbours(a).sort(byPlace)).toEqual(near.sort(byPlace));
    }
  });

  it('finds cells that hang from nothing', () => {
    expect(floating(rowsOf('ee......', 'e...t..', '....t...'))).toEqual([
      { row: 1, col: 4 },
      { row: 2, col: 4 },
    ]);
  });
});

describe('trace', () => {
  it('flies straight up to the ceiling', () => {
    const { points, lands } = battle.trace(begin(rowsOf('........')), 0);
    expect(points).toHaveLength(2);
    expect(points[0]).toEqual(SLING);
    expect(points[1].x).toBeCloseTo(SLING.x);
    expect(points[1].y).toBeCloseTo(0.5);
    expect(lands?.row).toBe(0);
  });

  it('reflects off the walls at the orb centre, symmetrically', () => {
    const state = begin(rowsOf('........'));
    const right = battle.trace(state, 1);
    const left = battle.trace(state, -1);
    expect(right.points.length).toBeGreaterThan(2);
    expect(right.points[1].x).toBe(COLS - 0.5);
    expect(left.points[1].x).toBe(0.5);
    right.points.forEach((p, i) => {
      expect(p.x + left.points[i].x).toBeCloseTo(COLS);
      expect(p.y).toBeCloseTo(left.points[i].y);
    });
    const slope = (i: number) => (right.points[i + 1].x - right.points[i].x) / (right.points[i + 1].y - right.points[i].y);
    expect(slope(0)).toBeCloseTo(-slope(1));
  });

  it('banks around a blocker to a cell no straight shot can reach', () => {
    const state = begin(rowsOf('eeeeeeee', 'e......', 'e.......', '...##..', '...###..'));
    const target = { row: 1, col: 3 };
    const { points } = battle.trace(state, angleTo(state, target));
    expect(points.length).toBeGreaterThan(2);
  });

  it('stops just short of an orb and takes the empty cell beside it', () => {
    const state = begin(rowsOf('eeeeeeee', '...t...'));
    const { points, lands } = battle.trace(state, 0);
    const hit = cellCentre(1, 3);
    expect(hit.x).toBe(SLING.x);
    expect(points[1].y - hit.y).toBeCloseTo(TOUCH_DISTANCE);
    expect(lands?.row).toBe(2);
    expect([3, 4]).toContain(lands?.col);
  });

  it('squeezes through a gap one orb wide', () => {
    const { lands } = battle.trace(begin(rowsOf('........', '##...##', '........', '###.###')), 0);
    expect(lands?.row).toBe(0);
  });

  it('gives points in view space and cells on the board when scrolled', () => {
    const rows = Array.from({ length: 12 }, (_, r) => 'e'.repeat(rowLength(r)));
    const state = begin(rowsOf(...rows));
    expect(state.scroll).toBe(4);
    const { points, lands } = battle.trace(state, 0);
    expect(points[0]).toEqual(SLING);
    expect(lands?.row).toBe(12);
    const rest = cellCentre(12, lands!.col);
    expect(Math.hypot(points[1].x - rest.x, points[1].y + 4 * ROW_PITCH - rest.y)).toBeLessThan(0.6);
  });

  it('clamps to the steepest angle allowed', () => {
    const state = begin(rowsOf('........'));
    expect(battle.trace(state, 3)).toEqual(battle.trace(state, MAX_ANGLE));
  });

  it('lands every angle in an empty, supported cell near where it stopped', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = begin(demoChamber(seed).rows);
      for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.01) {
        const { points, lands } = battle.trace(state, a);
        expect(lands).not.toBeNull();
        expect(inField(lands!.row, lands!.col)).toBe(true);
        expect(state.rows[lands!.row]?.[lands!.col] ?? null).toBeNull();
        expect(lands!.row === 0 || neighbours(lands!).some((n) => state.rows[n.row]?.[n.col])).toBe(true);
        const stop = points.at(-1)!;
        const rest = cellCentre(lands!.row, lands!.col);
        // 1/sqrt(3) is the furthest a point can be from its nearest hex centre.
        expect(Math.hypot(stop.x - rest.x, stop.y + state.scroll * ROW_PITCH - rest.y)).toBeLessThan(0.578);
      }
    }
  });
});

describe('freeing', () => {
  it('pops three of a humour, listed outward from the shot, and pays for them', () => {
    const state = begin(rowsOf('ttteemmm'));
    const events = shoot(state, orb('ember'), { row: 1, col: 3 });
    expect(eventOf(events, 'pop')).toEqual({ kind: 'pop', humour: 'ember', cells: [{ row: 1, col: 3 }, { row: 0, col: 3 }, { row: 0, col: 4 }] });
    expect(kinds(events)).toEqual(['shot', 'attach', 'pop', 'motes', 'queue']);
    expect(state.player.motes).toBe(3 * MOTES_PER_POP);
    expect(state.misses).toBe(0);
  });

  it('leaves a pair alone and counts a miss', () => {
    const state = begin(rowsOf('ttt.emmm'));
    const events = shoot(state, orb('ember'), { row: 1, col: 4 });
    expect(eventOf(events, 'pop')).toBeUndefined();
    expect(eventOf(events, 'miss')).toEqual({ kind: 'miss', misses: 1, limit: 5 });
  });

  it('drops what the pop was holding up, and pays more for it', () => {
    const state = begin(rowsOf('tt.ee.mm', '...t...', '...tm...'));
    const events = shoot(state, orb('ember'), { row: 1, col: 4 });
    expect(eventOf(events, 'pop')?.cells).toHaveLength(3);
    expect(eventOf(events, 'fall')?.cells.map((c) => c.at)).toEqual([
      { row: 1, col: 3 },
      { row: 2, col: 3 },
      { row: 2, col: 4 },
    ]);
    expect(state.player.motes).toBe(3 * MOTES_PER_POP + 3 * MOTES_PER_DROP);
  });

  it('scales motes by the loadout', () => {
    const state = begin(rowsOf('ttteemmm'), { loadout: { moteGain: 2.5 } });
    shoot(state, orb('ember'), { row: 1, col: 3 });
    expect(state.player.motes).toBe(15);
  });

  it('never pops stone, and drops it when cut loose', () => {
    const state = begin(rowsOf('tt.ee.mm', '...#...'));
    const events = shoot(state, orb('ember'), { row: 1, col: 4 });
    expect(eventOf(events, 'fall')?.cells).toEqual([{ at: { row: 1, col: 3 }, cell: { kind: 'stone' } }]);
    expect(state.player.motes).toBe(3 * MOTES_PER_POP);
  });

  it('treats an enemy cell as solid', () => {
    const state = begin(rowsOf('tttXXmmm'));
    const events = shoot(state, orb('ember'), { row: 1, col: 3 });
    expect(eventOf(events, 'miss')).toBeDefined();
    expect(state.rows[0][3]).toEqual({ kind: 'enemy', id: 0 });
  });
});

describe('wild orbs', () => {
  it('stand in for a missing orb already in the clot', () => {
    const state = begin(rowsOf('ttte*mmm'));
    expect(eventOf(shoot(state, orb('ember'), { row: 1, col: 3 }), 'pop')?.cells).toHaveLength(3);
    expect(state.rows[0][5]).not.toBeNull();
  });

  it('finish two groups at once when fired, listing each cell once', () => {
    const state = begin(rowsOf('ggeettgg'));
    const events = shoot(state, { kind: 'wild' }, { row: 1, col: 3 });
    const pops = events.filter((e) => e.kind === 'pop');
    expect(pops.map((p) => p.humour)).toEqual(['ember', 'tide']);
    expect(pops.flatMap((p) => p.cells)).toHaveLength(5);
  });

  it('pop on their own in threes', () => {
    const state = begin(rowsOf('###**###'));
    expect(eventOf(shoot(state, { kind: 'wild' }, { row: 1, col: 3 }), 'pop')).toMatchObject({ humour: null });
  });
});

describe('the Press and the view', () => {
  const tall = (n: number) => rowsOf(...Array.from({ length: n }, (_, r) => (r % 4 < 2 ? 't' : 'm').repeat(rowLength(r))));

  it('starts with the lowest orb on its resting row', () => {
    expect(begin(tall(14)).scroll).toBe(13 - REST_ROW);
    expect(begin(tall(3)).scroll).toBe(0);
  });

  it('presses one row at the miss limit and resets the count', () => {
    const state = begin(rowsOf('t.t.t.t.'), { missLimit: 2 });
    shoot(state, orb('ember'), { row: 1, col: 0 });
    const events = shoot(state, orb('gilt'), { row: 1, col: 6 });
    expect(kinds(events)).toEqual(['shot', 'attach', 'miss', 'scroll', 'queue']);
    expect(eventOf(events, 'scroll')).toEqual({ kind: 'scroll', by: 1, scroll: -1, reason: 'press' });
    expect(state).toMatchObject({ misses: 0, pressed: 1, scroll: -1 });
  });

  it('settles to bring the lowest orb back to its resting row', () => {
    const rows = rowsOf(...Array.from({ length: 10 }, (_, r) => 't'.repeat(rowLength(r))), 'ee......');
    const state = begin(rows);
    expect(state.scroll).toBe(3);
    const events = shoot(state, orb('ember'), { row: 11, col: 0 });
    expect(eventOf(events, 'scroll')).toEqual({ kind: 'scroll', by: 1, scroll: 2, reason: 'settle' });
    expect(lowestRow(state.rows) - state.scroll).toBe(REST_ROW);
  });

  it('pushes a pressed clot back a row for a big clear', () => {
    const state = begin(rowsOf('tteeeemm', '.eee...'));
    state.pressed = 1;
    state.scroll = -1;
    const events = shoot(state, orb('ember'), { row: 2, col: 2 });
    expect(eventOf(events, 'pop')?.cells).toHaveLength(8);
    expect(eventOf(events, 'scroll')).toEqual({ kind: 'scroll', by: -1, scroll: 0, reason: 'pushback' });
    expect(state.pressed).toBe(0);
  });

  it('does not push back a clot that was never pressed', () => {
    const state = begin(rowsOf('tteeeemm', '.eee...'));
    expect(eventOf(shoot(state, orb('ember'), { row: 2, col: 2 }), 'scroll')).toBeUndefined();
  });

  it('kills when an orb rests on the vigil line, and takes no more commands', () => {
    const state = begin(tall(8));
    state.scroll = -(VIGIL_ROW - 8);
    state.pressed = VIGIL_ROW - 8;
    state.rows[7] = state.rows[7].map((_, i) => (i === 3 ? { kind: 'stone' } : null));
    const events = shoot(state, orb('ember'), { row: 8, col: 3 });
    expect(events.at(-1)).toEqual({ kind: 'end', phase: 'lost', cause: 'vigil' });
    expect(state.phase).toBe('lost');
    expect(battle.act(state, { kind: 'fire', angle: 0 })).toEqual([]);
    expect(battle.act(state, { kind: 'swap' })).toEqual([]);
  });
});

describe('goals', () => {
  it('is won when the last orb is freed', () => {
    const state = begin(rowsOf('...ee...'));
    expect(shoot(state, orb('ember'), { row: 1, col: 3 }).at(-1)).toEqual({ kind: 'end', phase: 'won', cause: 'goal' });
  });

  it('is not won while a stone hangs', () => {
    const state = begin(rowsOf('#..ee...'));
    shoot(state, orb('ember'), { row: 1, col: 3 });
    expect(state.phase).toBe('playing');
  });

  it('collects relics that fall, and wins a reach chamber by the one it asks for', () => {
    const state = begin(rowsOf('tt.ee.mm', '...$...', '...K....'), { goal: { kind: 'reach', relic: 'key' } });
    const events = shoot(state, orb('ember'), { row: 1, col: 4 });
    expect(events.filter((e) => e.kind === 'collect').map((e) => e.relic)).toEqual(['motes', 'key']);
    expect(state.player.motes).toBe(3 * MOTES_PER_POP + 50);
    expect(eventOf(events, 'motes')).toBeDefined();
    expect(state.phase).toBe('won');
  });
});

describe('the queue', () => {
  it('offers only humours in the clot, as many as the loadout shows', () => {
    for (let seed = 0; seed < 50; seed++) {
      const state = begin(rowsOf('ttt..mmm'), { seed, loadout: { queueDepth: 3 } });
      expect(state.queue).toHaveLength(3);
      for (const shot of [state.loaded, ...state.queue]) expect(['tide', 'moss']).toContain(shot.kind === 'orb' && shot.humour);
    }
  });

  it('replaces a queued humour that has just left the clot', () => {
    const state = begin(rowsOf('tt.ee.tt'), { loadout: { queueDepth: 2 } });
    state.queue = [orb('ember'), orb('ember')];
    shoot(state, orb('ember'), { row: 1, col: 3 });
    expect([state.loaded, ...state.queue]).toEqual([orb('tide'), orb('tide'), orb('tide')]);
  });

  it('swaps the loaded orb with the next, for free', () => {
    const state = begin(rowsOf('ttt..mmm'));
    state.loaded = orb('tide');
    state.queue = [orb('moss')];
    expect(battle.act(state, { kind: 'swap' })).toEqual([{ kind: 'queue', loaded: orb('moss'), queue: [orb('tide')] }]);
    expect(state).toMatchObject({ turn: 0, loaded: orb('moss'), queue: [orb('tide')] });
  });

  it('draws wild orbs at the loadout rate', () => {
    expect(begin(rowsOf('ttt..mmm'), { loadout: { wildChance: 1 } }).loaded).toEqual({ kind: 'wild' });
  });
});

describe('phials', () => {
  it('heal up to full health and run out', () => {
    const state = begin(rowsOf('ttt..mmm'), { health: 30 });
    expect(battle.act(state, { kind: 'phial' })).toEqual([{ kind: 'heal', amount: 40, health: 70, phials: 2 }]);
    expect(battle.act(state, { kind: 'phial' })).toEqual([{ kind: 'heal', amount: 30, health: 100, phials: 1 }]);
    expect(battle.act(state, { kind: 'phial' })).toEqual([]);
    state.player.health = 1;
    state.player.phials = 0;
    expect(battle.act(state, { kind: 'phial' })).toEqual([]);
  });
});

describe('properties', () => {
  const aim = (rng: ReturnType<typeof rngOf>) => (rng.float() * 2 - 1) * MAX_ANGLE;

  it('the same seed and commands give the same events and state', () => {
    const run = (seed: number) => {
      const state = begin(demoChamber(seed).rows, { seed });
      const rng = rngOf({ rng: 99 });
      const events: BattleEvent[] = [];
      while (state.phase === 'playing') {
        if (rng.chance(0.3)) events.push(...battle.act(state, { kind: 'swap' }));
        events.push(...battle.act(state, { kind: 'fire', angle: aim(rng) }));
      }
      return { state, events };
    };
    for (let seed = 1; seed <= 20; seed++) expect(run(seed)).toEqual(run(seed));
    expect(run(1)).not.toEqual(run(2));
  });

  it('a random bot can play 200 chambers to an end without breaking the board', () => {
    const ends = { won: 0, lost: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const chamber = demoChamber(seed);
      const state = battle.start(chamber, DEFAULT_LOADOUT, { health: 100, phials: 3, curse: 0 }, seed);
      const rng = rngOf({ rng: seed * 31 });
      while (state.phase === 'playing') {
        expect(state.turn).toBeLessThan(1000);
        const events = battle.act(state, { kind: 'fire', angle: aim(rng) });
        expect(events.length).toBeGreaterThan(0);

        state.rows.forEach((row, r) => expect(row).toHaveLength(rowLength(r)));
        expect(floating(state.rows)).toEqual([]);
        expect(JSON.parse(JSON.stringify(state))).toEqual(state);
        expect(state.queue).toHaveLength(state.loadout.queueDepth);
        expect(state.misses).toBeLessThan(state.missLimit);
        // The ceiling never shows unless pressed, and the clot never hangs above its resting row.
        const lowest = lowestRow(state.rows);
        if (lowest >= 0) expect(state.scroll).toBeLessThanOrEqual(Math.max(0, lowest - REST_ROW) - state.pressed);
        expect(events.at(-1)?.kind).toBe(state.phase === 'playing' ? 'queue' : 'end');
      }
      ends[state.phase]++;
    }
    expect(ends.won + ends.lost).toBe(200);
  });
});
