import { describe, expect, it } from 'vitest';
import { rngOf } from '../core/rng';
import { ENEMIES } from '../data/enemies';
import { chambersOf, EVERY_AREA } from '../testing/areas';
import { chamberFor } from '../world/area';
import { loadoutOf, newCharacter } from '../world/character';
import type { AreaDef } from '../world/types';
import { battle } from './battle';
import { cellAt, distance, floating, lowestRow, neighbours, type Rows } from './grid';
import { begin, eventOf, foe, kinds, orb, rowsOf, shoot } from './test-kit';
import { CURSE_PER_ORB, GROW_MARGIN, GROW_REACH, MOTES_PER_DROP, MOTES_PER_POP, SUMMON_LIMIT } from './tuning';
import { MAX_ANGLE, rowLength, VIGIL_ROW, type BattleEvent, type BattleState, type EnemyAction, type Shot } from './types';

const all = <K extends BattleEvent['kind']>(events: BattleEvent[], kind: K) => events.filter((e): e is Extract<BattleEvent, { kind: K }> => e.kind === kind);
const at = (row: number, col: number) => ({ row, col });
const action = (kind: EnemyAction['kind'], amount: number, windup = 1, summons?: string): EnemyAction => ({ kind, amount, windup, ...(summons && { summons }) });
const count = (rows: Rows, kind: string): number => rows.flat().filter((c) => c?.kind === kind).length;
const modded = (rows: Rows, mod: string): number => rows.flat().filter((c) => c?.kind === 'orb' && c.mod === mod).length;

/** Enemy 0 at the right end of the ceiling, out of the way of shots at the left, doing one thing every turn. */
function acting(does: EnemyAction, rows = rowsOf('tmtm.mt0', '.....mt'), options: Parameters<typeof begin>[1] = {}) {
  return begin(rows, { enemies: [{ def: foe({ pattern: [does] }), at: at(0, 7) }], missLimit: 99, ...options });
}
/** A turn that frees nothing and touches no enemy. */
const idle = (state: BattleState): BattleEvent[] => shoot(state, orb('gilt'), at(1, 0));

describe('starting with the Gloam', () => {
  it('builds each enemy from its data, waiting on its first action', () => {
    const pattern = [action('press', 1, 3), action('strike', 5, 2)];
    const def = foe({ health: 55, shape: [{ dq: -1, dr: 1 }, { dq: 0, dr: 1 }], pattern });
    const state = begin(rowsOf('ttt0tttt', '..00...'), { enemies: [{ def, at: at(0, 3) }] });
    expect(state.enemies).toEqual([
      { id: 0, def, cells: [at(0, 3), at(1, 2), at(1, 3)], health: 55, maxHealth: 55, step: 0, phase: 0, countdown: 3, intent: pattern[0], staggered: false },
    ]);
  });
});

describe('hurting the Gloam', () => {
  it('deals power for each orb freed beside an enemy, in one event', () => {
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe({ health: 100 }), at: at(0, 2) }], loadout: { power: 7 } });
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(all(events, 'hurt')).toEqual([{ kind: 'hurt', enemy: 0, amount: 7, source: 'free', crit: false, weak: false, health: 93 }]);
    expect(state.enemies[0].health).toBe(93);
  });

  it('counts an orb once however many cells of the enemy it touches', () => {
    const def = foe({ shape: [{ dq: 1, dr: 0 }] });
    const state = begin(rowsOf('tt00.mmm', '.ee....'), { enemies: [{ def, at: at(0, 2) }], loadout: { power: 7, strike: 0 } });
    // The orb at 1,2 touches both cells, the one at 1,1 touches one, and the shot under them neither.
    expect(eventOf(shoot(state, orb('ember'), at(2, 2)), 'hurt')?.amount).toBe(14);
  });

  it('doubles for the weakness humour', () => {
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe({ weakness: 'ember' }), at: at(0, 2) }], loadout: { power: 7 } });
    expect(eventOf(shoot(state, orb('ember'), at(1, 3)), 'hurt')).toMatchObject({ amount: 14, weak: true });
  });

  it('strikes when a shot comes to rest against an enemy, and can crit', () => {
    const hit = (critChance: number) => {
      const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe(), at: at(0, 2) }], loadout: { strike: 5, critChance } });
      return all(shoot(state, orb('gilt'), at(1, 1)), 'hurt');
    };
    expect(hit(0)).toEqual([{ kind: 'hurt', enemy: 0, amount: 5, source: 'strike', crit: false, weak: false, health: 995 }]);
    expect(hit(1)).toMatchObject([{ amount: 10, crit: true }]);
  });

  it('gives a strike and what it freed an event each', () => {
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe(), at: at(0, 2) }], loadout: { power: 7, strike: 5, critChance: 0 } });
    expect(all(shoot(state, orb('ember'), at(1, 2)), 'hurt').map((e) => [e.source, e.amount])).toEqual([['strike', 5], ['free', 14]]);
  });

  it('kills an enemy cut loose, whatever its health', () => {
    const state = begin(rowsOf('tt.ee.mm', '...0...'), { enemies: [{ def: foe({ motes: 40 }), at: at(1, 3) }], loadout: { moteGain: 1.5 } });
    const events = shoot(state, orb('ember'), at(1, 4));
    expect(eventOf(events, 'fall')?.cells).toEqual([{ at: at(1, 3), cell: { kind: 'enemy', id: 0 } }]);
    expect(all(events, 'hurt')).toEqual([{ kind: 'hurt', enemy: 0, amount: 1000, source: 'drop', crit: false, weak: false, health: 0 }]);
    expect(eventOf(events, 'slain')).toEqual({ kind: 'slain', enemy: 0, cells: [at(1, 3)], motes: 60 });
    expect(state.enemies[0]).toMatchObject({ health: 0, cells: [] });
    expect(state.player.motes).toBe(60 + 1.5 * 3 * MOTES_PER_POP);
  });

  it('leaves a rooted enemy hanging, and all that hangs from it', () => {
    const state = begin(rowsOf('tt.ee.mm', '...0...', '...t....'), { enemies: [{ def: foe({ rooted: true }), at: at(1, 3) }] });
    const events = shoot(state, orb('ember'), at(1, 4));
    expect(eventOf(events, 'fall')).toBeUndefined();
    expect(cellAt(state.rows, at(2, 3))).toEqual(orb('tide'));
    expect(state.enemies[0].health).toBeGreaterThan(0);
  });

  it('empties the cells of the slain, then drops what they held', () => {
    const state = begin(rowsOf('t.0ee.mm', '.t.....'), { enemies: [{ def: foe({ health: 10, motes: 30 }), at: at(0, 2) }], loadout: { power: 10, strike: 0 } });
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(kinds(events).slice(2, 9)).toEqual(['pop', 'motes', 'hurt', 'slain', 'motes', 'loot', 'fall']);
    expect(eventOf(events, 'fall')?.cells.map((c) => c.at)).toEqual([at(1, 1)]);
    expect(cellAt(state.rows, at(0, 2))).toBeNull();
    expect(state.player.motes).toBe(3 * MOTES_PER_POP + 30 + MOTES_PER_DROP);
  });

  it('does not count a turn that slays as a miss', () => {
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def: foe({ health: 1 }), at: at(0, 2) }] });
    const events = shoot(state, orb('gilt'), at(1, 1));
    expect(kinds(events)).toContain('slain');
    expect(kinds(events)).not.toContain('miss');
  });
});

describe('intents', () => {
  it('count down in the open, act at zero, and go round the pattern', () => {
    const pattern = [action('strike', 9, 2), action('press', 1, 1)];
    const state = begin(rowsOf('tmtm.mt0'), { enemies: [{ def: foe({ pattern }), at: at(0, 7) }], missLimit: 99 });
    let events = idle(state);
    expect(all(events, 'intent')).toEqual([{ kind: 'intent', enemy: 0, intent: pattern[0], countdown: 1 }]);
    expect(eventOf(events, 'act')).toBeUndefined();

    events = shoot(state, orb('gilt'), at(1, 2));
    expect(kinds(events)).toEqual(['shot', 'attach', 'act', 'wound', 'intent', 'miss', 'queue']);
    expect(eventOf(events, 'act')).toEqual({ kind: 'act', enemy: 0, action: pattern[0], cells: [] });
    expect(eventOf(events, 'wound')).toEqual({ kind: 'wound', amount: 9, health: 91, from: 0 });
    expect(eventOf(events, 'intent')).toEqual({ kind: 'intent', enemy: 0, intent: pattern[1], countdown: 1 });

    events = shoot(state, orb('moss'), at(1, 4));
    expect(eventOf(events, 'act')?.action.kind).toBe('press');
    expect(state.enemies[0]).toMatchObject({ step: 0, countdown: 2 });
  });

  it('kills at no health, and nothing acts after that', () => {
    const def = foe({ pattern: [action('strike', 60)] });
    const state = begin(rowsOf('tmtm.m10'), { enemies: [{ def, at: at(0, 7) }, { def, at: at(0, 6) }], health: 50 });
    const events = idle(state);
    expect(all(events, 'act')).toHaveLength(1);
    expect(eventOf(events, 'wound')?.health).toBe(0);
    expect(events.at(-1)).toEqual({ kind: 'end', phase: 'lost', cause: 'health' });
    expect(state.phase).toBe('lost');
  });
});

describe('the parry', () => {
  const pattern = [action('strike', 9, 2), action('press', 1, 4)];
  const parry = (options: { poise?: number; countdown?: number; health?: number }) => {
    const def = foe({ pattern, poise: options.poise ?? 25, health: options.health ?? 100 });
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def, at: at(0, 2) }], loadout: { power: 10, strike: 5, critChance: 0 } });
    state.enemies[0].countdown = options.countdown ?? 1;
    return { state, events: shoot(state, orb('ember'), at(1, 2)) };
  };

  it('staggers for its poise on the turn before it acts: no action, half again the damage, on to the next', () => {
    const { state, events } = parry({});
    expect(all(events, 'hurt').map((e) => [e.source, e.amount])).toEqual([['strike', 8], ['free', 30]]);
    expect(eventOf(events, 'stagger')).toEqual({ kind: 'stagger', enemy: 0 });
    expect(eventOf(events, 'act')).toBeUndefined();
    expect(state.player.health).toBe(100);
    expect(state.enemies[0]).toMatchObject({ health: 62, step: 1, countdown: 4, staggered: false });
    idle(state);
    expect(state.enemies[0].countdown).toBe(3);
  });

  it('needs the full poise, before the bonus', () => {
    const { state, events } = parry({ poise: 26 });
    expect(eventOf(events, 'stagger')).toBeUndefined();
    expect(state.enemies[0].health).toBe(75);
    expect(state.player.health).toBe(91);
  });

  it('does nothing a turn early', () => {
    const { state, events } = parry({ countdown: 2 });
    expect(eventOf(events, 'stagger')).toBeUndefined();
    expect(state.enemies[0]).toMatchObject({ health: 75, countdown: 1 });
  });

  it('can kill with the bonus', () => {
    const { events } = parry({ health: 38 });
    expect(kinds(events)).toEqual(expect.arrayContaining(['stagger', 'slain']));
  });

  it('is over for one staggered, though another kills the player before its turn comes', () => {
    const killer = foe({ pattern: [action('strike', 999)] });
    const parried = foe({ poise: 1, pattern: [action('strike', 1)] });
    const state = begin(rowsOf('tt0.1.mm', '.......'), { enemies: [{ def: killer, at: at(0, 2) }, { def: parried, at: at(0, 4) }] });
    const events = shoot(state, orb('gilt'), at(1, 3));
    expect(eventOf(events, 'stagger')).toEqual({ kind: 'stagger', enemy: 1 });
    expect(state.phase).toBe('lost');
    expect(state.enemies[1].staggered).toBe(false);
  });

  it('is over for one staggered by the shot that wins the chamber', () => {
    const def = foe({ poise: 1 });
    const state = begin(rowsOf('tt0eeee.', '......$'), { goal: { kind: 'reach', relic: 'motes' }, enemies: [{ def, at: at(0, 2) }] });
    state.enemies[0].countdown = 1;
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(eventOf(events, 'stagger')).toEqual({ kind: 'stagger', enemy: 0 });
    expect(state.phase).toBe('won');
    expect(state.enemies[0].staggered).toBe(false);
  });
});

describe('phases', () => {
  const phases = [
    { belowHealth: 0.6, pattern: [action('press', 1, 5)] },
    { belowHealth: 0.3, pattern: [action('mend', 90, 1)] },
  ];
  const wounded = (power: number) => {
    const def = foe({ health: 100, pattern: [action('strike', 1, 9), action('strike', 1, 8)], phases });
    const state = begin(rowsOf('tt0ee.mm'), { enemies: [{ def, at: at(0, 2) }], loadout: { power }, missLimit: 99 });
    state.enemies[0].step = 1;
    return { state, events: shoot(state, orb('ember'), at(1, 3)) };
  };

  it('turn at a fraction of full health, to the start of a new pattern', () => {
    expect(eventOf(wounded(40).events, 'phase')).toBeUndefined();
    const { state, events } = wounded(41);
    expect(eventOf(events, 'phase')).toEqual({ kind: 'phase', enemy: 0, phase: 1 });
    expect(state.enemies[0]).toMatchObject({ phase: 1, step: 0, countdown: 4, intent: phases[0].pattern[0] });
  });

  it('can be skipped, and are not gone back to when it mends', () => {
    const { state, events } = wounded(80);
    expect(all(events, 'phase').map((e) => e.phase)).toEqual([2]);
    expect(eventOf(events, 'act')).toMatchObject({ mended: { enemy: 0, amount: 80, health: 100 } });
    expect(state.enemies[0]).toMatchObject({ health: 100, phase: 2 });
  });
});

describe('what the Gloam do', () => {
  it('press: sinks the clot', () => {
    const state = acting(action('press', 2));
    expect(eventOf(idle(state), 'scroll')).toEqual({ kind: 'scroll', by: 2, scroll: -2, reason: 'press' });
    expect(state.pressed).toBe(2);
  });

  it('petrify: turns the nearest orbs to stone, but never one on the ceiling', () => {
    const state = acting(action('petrify', 2));
    expect(eventOf(idle(state), 'act')?.cells).toEqual([
      { at: at(1, 6), cell: { kind: 'stone' } },
      { at: at(1, 5), cell: { kind: 'stone' } },
    ]);
    expect(count(state.rows, 'stone')).toBe(2);
    expect(count(rowsOf('tmtm.mt0'), 'stone')).toBe(0);
    const ceiling = acting(action('petrify', 2), rowsOf('tmtm.mt0'));
    // Only the shot itself hangs below the ceiling.
    expect(eventOf(idle(ceiling), 'act')?.cells.map((c) => c.at)).toEqual([at(1, 0)]);
  });

  it.each([['shroud', 'fog'], ['taint', 'cursed']] as const)('%s: puts %s on the nearest ordinary orbs', (kind, mod) => {
    const state = acting(action(kind, 2));
    const cells = eventOf(idle(state), 'act')!.cells;
    expect(cells.map((c) => c.at).sort((a, b) => a.row - b.row)).toEqual([at(0, 6), at(1, 6)]);
    for (const { cell } of cells) expect(cell).toEqual({ kind: 'orb', humour: 'tide', mod });
    shoot(state, orb('gilt'), at(1, 2));
    expect(modded(state.rows, mod)).toBe(4);
  });

  it('recolour: gives nearby orbs another of the chamber humours', () => {
    for (let seed = 0; seed < 20; seed++) {
      const cells = eventOf(idle(acting(action('recolour', 2), undefined, { seed })), 'act')!.cells;
      expect(cells).toHaveLength(2);
      for (const { cell } of cells) expect(['ember', 'moss']).toContain(cell?.kind === 'orb' && cell.humour);
    }
  });

  it('grow: fills the nearest gaps beside it and the orbs around it with chamber humours', () => {
    const state = acting(action('grow', 4), rowsOf('tmtm...0'));
    const cells = eventOf(idle(state), 'act')!.cells;
    expect(cells).toHaveLength(4);
    expect(cells.slice(0, 2).map((c) => distance(c.at, at(0, 7)))).toEqual([expect.closeTo(1), expect.closeTo(1)]);
    for (const { at: ref, cell } of cells) {
      expect(['ember', 'tide', 'moss']).toContain(cell?.kind === 'orb' && cell.humour);
      expect(cellAt(state.rows, ref)).toEqual(cell);
      expect(distance(ref, at(0, 7))).toBeLessThanOrEqual(GROW_REACH + 1);
    }
    expect(floating(state.rows)).toEqual([]);
  });

  it('grow: stops short of the vigil line', () => {
    const state = acting(action('grow', 30), rowsOf('tmtm...0'));
    state.scroll = -6;
    state.pressed = 6;
    idle(state);
    expect(lowestRow(state.rows) - state.scroll).toBe(VIGIL_ROW - GROW_MARGIN - 1);
  });

  it('mend: heals the worst hurt of the Gloam', () => {
    const mender = foe({ pattern: [action('mend', 30)] });
    const state = begin(rowsOf('tmtm.m10'), { enemies: [{ def: mender, at: at(0, 7) }, { def: foe({ health: 100 }), at: at(0, 6) }], missLimit: 99 });
    state.enemies[0].health = 990;
    state.enemies[1].health = 50;
    expect(eventOf(idle(state), 'act')?.mended).toEqual({ enemy: 1, amount: 30, health: 80 });
    state.enemies[1].health = 100;
    expect(eventOf(shoot(state, orb('gilt'), at(1, 2)), 'act')?.mended).toEqual({ enemy: 0, amount: 10, health: 1000 });
  });

  it('summon: hangs a lesser Gloam beside itself, up to a limit, and shows what it means to do', () => {
    const lesser = foe({ health: 5 });
    const state = acting(action('summon', 1, 1, lesser), rowsOf('tmtm...0'));
    const events = idle(state);
    const [{ at: where, cell }] = eventOf(events, 'act')!.cells;
    expect(cell).toEqual({ kind: 'enemy', id: 1 });
    expect(neighbours(at(0, 7))).toContainEqual(where);
    expect(state.enemies[1]).toMatchObject({ id: 1, def: lesser, cells: [where], health: 5, countdown: 99 });
    expect(all(events, 'intent').map((e) => [e.enemy, e.countdown])).toEqual([[1, 99], [0, 1]]);
    shoot(state, orb('gilt'), at(1, 1));
    shoot(state, orb('gilt'), at(2, 0));
    for (let i = 0; i < 3 && state.phase === 'playing'; i++) battle.act(state, { kind: 'fire', angle: -1.2 });
    expect(state.enemies.filter((e) => e.def === lesser && e.health > 0).length).toBeLessThanOrEqual(SUMMON_LIMIT);
    expect(state.enemies.length).toBeGreaterThan(SUMMON_LIMIT);
  });

  it('snatch: the next shot loaded is stone', () => {
    const state = acting(action('snatch', 1));
    expect(eventOf(idle(state), 'queue')?.loaded).toEqual({ kind: 'stone' });
    expect(state.loaded).toEqual({ kind: 'stone' });
  });
});

describe('orbs with something wrong with them', () => {
  it('fog lifts when a shot touches it, in time to match', () => {
    const state = begin(rowsOf('tttFemmm'));
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(kinds(events).slice(0, 4)).toEqual(['shot', 'attach', 'reveal', 'pop']);
    expect(eventOf(events, 'reveal')).toEqual({ kind: 'reveal', at: at(0, 3), cell: orb('ember') });
    expect(eventOf(events, 'pop')?.cells).toHaveLength(3);
  });

  it('fog lifts when an orb beside it goes free', () => {
    const state = begin(rowsOf('ttteemmm', '....mF.', '.....m..'));
    state.rows[0][5] = { kind: 'orb', humour: 'bone', mod: 'fog' };
    const events = shoot(state, orb('ember'), at(1, 3));
    expect(all(events, 'reveal')).toEqual([{ kind: 'reveal', at: at(0, 5), cell: { kind: 'orb', humour: 'bone' } }]);
    expect(modded(state.rows, 'fog')).toBe(1);
  });

  it('cursed orbs add curse when popped and none when dropped', () => {
    const popped = begin(rowsOf('tttCCmmm'));
    expect(eventOf(shoot(popped, orb('ember'), at(1, 3)), 'curse')).toEqual({ kind: 'curse', amount: 2 * CURSE_PER_ORB, curse: 2 * CURSE_PER_ORB, hollowed: false });
    const dropped = begin(rowsOf('tt.ee.mm', '...C...'));
    dropped.rows[1][3] = { kind: 'orb', humour: 'tide', mod: 'cursed' };
    const events = shoot(dropped, orb('ember'), at(1, 4));
    expect(eventOf(events, 'fall')?.cells).toHaveLength(1);
    expect(eventOf(events, 'curse')).toBeUndefined();
    expect(dropped.player.curse).toBe(0);
  });

  it('a full bar hollows: max health halved, once', () => {
    const state = begin(rowsOf('tttCCmmm', '.......'), { curse: 90 });
    expect(eventOf(shoot(state, orb('ember'), at(1, 3)), 'curse')).toEqual({ kind: 'curse', amount: 10, curse: 100, hollowed: true });
    expect(state.player).toMatchObject({ health: 50, maxHealth: 50, hollowed: true });
    state.rows[0][3] = state.rows[0][4] = { kind: 'orb', humour: 'ember', mod: 'cursed' };
    expect(eventOf(shoot(state, orb('ember'), at(1, 3)), 'curse')).toBeUndefined();
    expect(state.player.maxHealth).toBe(50);
  });

  it('a chain takes one match to break and another to free', () => {
    const state = begin(rowsOf('tttLemmm'));
    let events = shoot(state, orb('ember'), at(1, 3));
    expect(eventOf(events, 'pop')?.cells).toEqual([at(1, 3), at(0, 4)]);
    expect(eventOf(events, 'reveal')).toEqual({ kind: 'reveal', at: at(0, 3), cell: orb('ember') });
    expect(cellAt(state.rows, at(0, 3))).toEqual(orb('ember'));
    state.rows[0][4] = orb('ember') as { kind: 'orb'; humour: 'ember' };
    events = shoot(state, orb('ember'), at(1, 3));
    expect(eventOf(events, 'pop')?.cells).toHaveLength(3);
  });

  it('an ember orb bursts and frees its neighbours, setting off others and hurting the Gloam', () => {
    const state = begin(rowsOf('tmBe.mmm', 't.0....', 't.......'), { enemies: [{ def: foe({ rooted: true, weakness: 'moss' }), at: at(1, 2) }], loadout: { power: 10, strike: 0 } });
    state.rows[1][1] = { kind: 'orb', humour: 'gilt', mod: 'ember' };
    const events = shoot(state, orb('ember'), at(1, 3));
    // The match sets off the burst at 0,2, which takes 0,1 and sets off 1,1, which takes 1,0 but not 2,0.
    expect(all(events, 'pop').map((e) => [e.humour, e.cells])).toEqual([
      ['ember', [at(1, 3), at(0, 3), at(0, 2)]],
      [null, [at(0, 1), at(1, 1)]],
      [null, [at(1, 0)]],
    ]);
    // Beside the enemy: the match's three and 1,1.
    expect(eventOf(events, 'hurt')).toMatchObject({ source: 'free', amount: 40, weak: false });
  });

  it('a burst breaks a chain and leaves stone and relics alone', () => {
    const state = begin(rowsOf('t#BeL$mm'));
    state.rows[0][1] = { kind: 'orb', humour: 'tide', mod: 'chained' };
    shoot(state, orb('ember'), at(1, 2));
    expect(cellAt(state.rows, at(0, 1))).toEqual(orb('tide'));
    const stone = begin(rowsOf('t#Be$.mm'));
    shoot(stone, orb('ember'), at(1, 2));
    expect([cellAt(stone.rows, at(0, 1))?.kind, cellAt(stone.rows, at(0, 4))?.kind]).toEqual(['stone', 'relic']);
  });
});

describe('goals with the Gloam', () => {
  it('slay: won when none are left, orbs or no orbs', () => {
    const state = begin(rowsOf('tt01e.mm'), { goal: { kind: 'slay' }, enemies: [{ def: foe({ health: 1 }), at: at(0, 2) }, { def: foe({ health: 9 }), at: at(0, 3) }] });
    expect(shoot(state, orb('gilt'), at(1, 1)).at(-1)?.kind).toBe('queue');
    state.enemies[1].health = 1;
    expect(shoot(state, orb('gilt'), at(1, 3)).at(-1)).toEqual({ kind: 'end', phase: 'won', cause: 'goal' });
  });

  it('boss: won when the boss dies, whatever else lives', () => {
    const state = begin(rowsOf('tt0..1mm'), { goal: { kind: 'boss' }, enemies: [{ def: foe({ health: 1, boss: true }), at: at(0, 2) }, { def: foe(), at: at(0, 5) }] });
    expect(shoot(state, orb('gilt'), at(1, 1)).at(-1)).toEqual({ kind: 'end', phase: 'won', cause: 'goal' });
  });

  it('a goal met is won before the Gloam can answer', () => {
    const killer = foe({ pattern: [action('strike', 500)] });
    const state = begin(rowsOf('tt.ee.m0', '...K...'), { goal: { kind: 'reach', relic: 'key' }, enemies: [{ def: killer, at: at(0, 7) }] });
    expect(shoot(state, orb('ember'), at(1, 4)).at(-1)).toMatchObject({ phase: 'won' });
    expect(state.player.health).toBe(100);
  });

  it('clear: waits for the Gloam, and a clot with no orbs left can still be fought', () => {
    const state = begin(rowsOf('...ee..0'), { enemies: [{ def: foe({ health: 12 }), at: at(0, 7) }], loadout: { strike: 6, critChance: 0 } });
    shoot(state, orb('ember'), at(1, 3));
    expect(state.phase).toBe('playing');
    expect(count(state.rows, 'orb')).toBe(0);
    for (const shot of [state.loaded, ...state.queue]) expect(state.humours).toContain(shot.kind === 'orb' && shot.humour);
    shoot(state, orb('ember'), at(1, 6));
    expect(state.enemies[0].health).toBe(6);
    shoot(state, orb('moss'), at(0, 6));
    expect(state.enemies[0].health).toBe(0);
  });
});

describe('the Chandler', () => {
  it('sheds every orb touching it when staggered, without being hurt by them', () => {
    const def = foe({ ...ENEMIES.chandler, poise: 10, pattern: [action('grow', 4, 1)], phases: [] });
    const state = begin(rowsOf('mmtttmmm', '..t00t.', '..t000t.', '...00..', '...tt...'), { enemies: [{ def, at: at(2, 4) }], loadout: { power: 10, strike: 0 } });
    for (const { row, col } of state.enemies[0].cells) expect(cellAt(state.rows, at(row, col))?.kind).toBe('enemy');
    const before = state.enemies[0].health;
    const beside = () => state.enemies[0].cells.flatMap((c) => neighbours(c)).filter((n) => ['orb', 'wild'].includes(cellAt(state.rows, n)?.kind ?? ''));
    expect(beside().length).toBeGreaterThan(5);
    const events = shoot(state, orb('tide'), at(4, 5));
    expect(eventOf(events, 'stagger')).toBeDefined();
    expect(all(events, 'pop').at(-1)?.humour).toBeNull();
    expect(beside()).toEqual([]);
    // Three tide orbs at double, and half again for the stagger. Nothing for what it shed.
    expect(before - state.enemies[0].health).toBe(3 * 10 * 2 * 1.5);
    expect(state.phase).toBe('playing');
  });

  it('is what the Chapel needs: rooted, seven cells, weak to Tide, three phases', () => {
    const { rooted, shape, weakness, phases, boss, traits } = ENEMIES.chandler;
    expect({ rooted, cells: shape.length + 1, weakness, phases: phases!.length + 1, boss, traits }).toEqual({ rooted: true, cells: 7, weakness: 'tide', phases: 3, boss: true, traits: ['shed'] });
  });

  it('and every enemy in the data can be played', () => {
    for (const def of Object.values(ENEMIES)) {
      for (const pattern of [def.pattern, ...(def.phases ?? []).map((p) => p.pattern)]) {
        expect(pattern.length, def.id).toBeGreaterThan(0);
        for (const a of pattern) {
          expect(a.windup, def.id).toBeGreaterThan(0);
          if (a.kind === 'summon') expect(Object.keys(ENEMIES)).toContain(a.summons);
        }
      }
      const thresholds = (def.phases ?? []).map((p) => p.belowHealth);
      expect(thresholds).toEqual([...thresholds].sort((a, b) => b - a));
      for (const t of thresholds) expect(t > 0 && t < 1).toBe(true);
    }
  });
});

describe('properties, in every chamber of every area', { timeout: 240_000 }, () => {
  const chambers = chambersOf(EVERY_AREA);
  const loadout = loadoutOf(newCharacter('lampwright'));
  const play = (area: AreaDef, node: string, seed: number, each: (state: BattleState, events: BattleEvent[]) => void = () => {}) => {
    const state = battle.start(chamberFor(area, node, 1 + (seed % 5)), loadout, { health: loadout.maxHealth, phials: 4, curse: 0 }, seed);
    const rng = rngOf({ rng: seed * 31 });
    const log: BattleEvent[] = [];
    while (state.phase === 'playing') {
      if (state.player.health < 40) log.push(...battle.act(state, { kind: 'phial' }));
      if (rng.chance(0.3)) log.push(...battle.act(state, { kind: 'swap' }));
      const events = battle.act(state, { kind: 'fire', angle: (rng.float() * 2 - 1) * MAX_ANGLE });
      each(state, events);
      log.push(...events);
    }
    return { state, log };
  };

  it.each(chambers)('%s: the same seed and commands give the same battle', (_, area, node) => {
    for (let seed = 1; seed <= 5; seed++) expect(play(area, node, seed)).toEqual(play(area, node, seed));
  });

  it.each(chambers)('%s: nothing a random player does breaks the board', (_, area, node) => {
    for (let seed = 1; seed <= 40; seed++) {
      play(area, node, seed, (state, events) => {
        expect(state.turn).toBeLessThan(1000);
        expect(events.at(-1)?.kind).toBe(state.phase === 'playing' ? 'queue' : 'end');
        expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
        state.rows.forEach((row, r) => expect(row).toHaveLength(rowLength(r)));

        const drawn = state.rows.flatMap((row, r) => row.flatMap((c, col) => (c?.kind === 'enemy' ? [`${c.id}:${r},${col}`] : [])));
        expect(state.enemies.flatMap((e) => e.cells.map((c) => `${e.id}:${c.row},${c.col}`)).sort()).toEqual(drawn.sort());
        const anchors = state.enemies.flatMap((e) => (ENEMIES[e.def].rooted ? e.cells : []));
        expect(floating(state.rows, anchors)).toEqual([]);

        state.enemies.forEach((e, i) => {
          expect(e.id).toBe(i);
          expect(e.health >= 0 && e.health <= e.maxHealth).toBe(true);
          expect(e.health === 0).toBe(e.cells.length === 0);
          expect(e.countdown).toBeGreaterThan(0);
          expect(e.staggered).toBe(false);
        });
        const { health, maxHealth, curse } = state.player;
        expect(health >= 0 && health <= maxHealth && curse >= 0 && curse <= 100).toBe(true);
        expect(health === 0).toBe(state.phase === 'lost' && events.at(-1)?.kind === 'end' && (events.at(-1) as { cause: string }).cause === 'health');
        for (const shot of [state.loaded, ...state.queue] as Shot[]) if (shot.kind === 'orb') expect(state.humours).toContain(shot.humour);
      });
    }
  });
});
