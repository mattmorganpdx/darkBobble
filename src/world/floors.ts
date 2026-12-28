// The floors of the Deepwell. Everything about one comes from the well's seed, its number, and the level of whoever goes
// down, so it can be made again at any time. What the areas have is drawn on as they have it: nothing is listed twice.
import { rngOf, seedFrom } from '../core/rng';
import { areaOf } from '../data/areas';
import { TURNS } from '../data/deepwell';
import { ENEMIES } from '../data/enemies';
import { BOSSES, CACHE, FLOORS_PER_AREA, FLOOR_EASE, FLOOR_GOALS, GROUPS_AT, LEAST_MISSES, LEVEL_COUNTS, MIX, MOST_ROWS, MOST_SHARE, MOTES_PER_FLOOR, TURNS_AT, WARDENS } from '../data/tuning-deepwell';
import { DEPTHS, MOST_SUNK } from '../data/tuning-world';
import { HUMOURS, type ChamberDef, type Goal, type Humour, type Loadout, type Scale } from '../sim/types';
import { hasChamber } from './area';
import { chamberProblems, generateChamber } from './chamber';
import { dealt, drawsOn, stretchOf } from './draws';
import { hasLantern, WELL } from './place';
import type { AreaDef, ChamberNode, ChamberParams, Feature, Floor, LoadoutStat, TurnRules, WellTurn } from './types';

type Rng = ReturnType<typeof rngOf>;
type Group = ChamberParams['enemies'][number];

const countAt = (steps: Array<{ from: number; count: number }>, floor: number): number => steps.filter((step) => floor >= step.from).at(-1)?.count ?? 0;

/** The turns of the well in force on a floor: the same for all five between two Lanterns. */
export function turnsAt(seed: number, floor: number): WellTurn[] {
  const count = countAt(TURNS_AT, floor);
  if (count === 0) return [];
  const stretch = stretchOf(floor);
  const turns = [dealt(TURNS, `${seed}/turns`, stretch - stretchOf(TURNS_AT[0].from))];
  const rng = rngOf({ rng: seedFrom(`${seed}/more-turns/${stretch}`) });
  while (turns.length < count) turns.push(rng.pick(TURNS.filter((t) => !turns.includes(t))));
  return turns;
}

/** `rows[0]` at 1, `rows[1]` at 2, straight lines between, and the last line carried on for ever. */
function along(rows: readonly number[], x: number): number {
  const i = Math.max(0, Math.min(rows.length - 2, Math.floor(x) - 1));
  return rows[i] + (rows[i + 1] - rows[i]) * (x - 1 - i);
}

/** Where a character of this level belongs, in areas from the top: a whole number in the middle of one, 1 at the least. */
export function depthOfLevel(level: number): number {
  const middles = DEPTHS.map(({ enter, leave }) => (enter + leave) / 2);
  const above = middles.filter((middle) => middle <= level).length;
  const i = Math.max(0, Math.min(middles.length - 2, above - 1));
  return Math.max(1, 1 + i + (level - middles[i]) / (middles[i + 1] - middles[i]));
}

/** How far down a floor lies, in areas, for whoever began at this level. `counts` is how much of the level goes into it. */
export const depthOfFloor = (floor: number, level: number, counts = LEVEL_COUNTS): number => Math.hypot(1 + counts * (depthOfLevel(level) - 1), (floor - 1) / FLOORS_PER_AREA);

/** What the floor alone does to the Gloam, before any turn of the well and whoever keeps it. */
export function floorScale(floor: number, level: number): Scale {
  const depth = depthOfFloor(floor, level);
  const at = (part: keyof Scale, where = depth): number => along(DEPTHS.map((d) => d[part]), where);
  return { health: at('health') * FLOOR_EASE.health, harm: at('harm') * FLOOR_EASE.harm, guard: at('guard'), motes: at('motes', depthOfFloor(floor, level, 1)) * (1 + MOTES_PER_FLOOR * (floor - 1)) };
}

/** Shards are found in lots as large as in the area that lies as deep, and no larger than in the last. */
export const shardsOn = (floor: number, level: number): number => DEPTHS[Math.min(DEPTHS.length, Math.floor(depthOfFloor(floor, level, 1))) - 1].shards;

const chambersIn = (area: AreaDef, kinds: Array<ChamberNode['kind']>): ChamberParams[] =>
  area.nodes.filter(hasChamber).filter((n) => kinds.includes(n.kind)).map((n) => ({ ...area.style, ...n.chamber }));

function weighted<T extends string>(weights: Record<T, number>, rng: Rng): T {
  const entries = Object.entries(weights) as Array<[T, number]>;
  let left = rng.float() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  return (entries.find(([, weight]) => (left -= weight) < 0) ?? entries[0])[0];
}

/** What a floor is for, and what hangs in it. */
function purpose(rng: Rng): Pick<ChamberParams, 'goal' | 'relics'> & { kind: Floor['kind'] } {
  const cache = { relic: 'motes' as const, value: CACHE.least + rng.int(CACHE.most - CACHE.least + 1) };
  const depth = 0.15 + 0.35 * rng.float();
  const goals: Record<keyof typeof FLOOR_GOALS, Goal> = { slay: { kind: 'slay' }, clear: { kind: 'clear' }, motes: { kind: 'reach', relic: 'motes' }, chest: { kind: 'reach', relic: 'chest' } };
  const asked = weighted(FLOOR_GOALS, rng);
  const goal = goals[asked];
  if (asked === 'chest') return { goal, kind: 'treasure', relics: [{ relic: 'chest', depth, place: 'centre' }] };
  if (asked === 'motes') return { goal, kind: 'chamber', relics: [{ ...cache, value: CACHE.most, depth, place: 'centre' }] };
  return { goal, kind: 'chamber', relics: rng.chance(0.4) ? [{ ...cache, depth, place: 'centre' }] : [] };
}

/** One rule out of several: numbers add up, and the scale multiplies. */
function together(turns: WellTurn[]): Required<Omit<TurnRules, 'scale' | 'loadout'>> & { scale: Scale } {
  const sum = (part: 'misses' | 'sunk' | 'humours' | 'gloam'): number => turns.reduce((all, { rules }) => all + (rules[part] ?? 0), 0);
  const times = (part: keyof Scale): number => turns.reduce((all, { rules }) => all * (rules.scale?.[part] ?? 1), 1);
  return {
    misses: sum('misses'),
    sunk: sum('sunk'),
    humours: sum('humours'),
    gloam: sum('gloam'),
    features: turns.flatMap(({ rules }) => rules.features ?? []),
    scale: { health: times('health'), harm: times('harm'), guard: times('guard'), motes: times('motes') },
  };
}

/** Every kind once, at the most any asks for. */
function merged(features: Feature[]): Feature[] {
  const kinds = [...new Set(features.map((f) => f.kind))];
  return kinds.map((kind) => ({ kind, share: Math.min(MOST_SHARE, Math.max(...features.filter((f) => f.kind === kind).map((f) => f.share))) }));
}

/** As many humours as asked for, with all that these Gloam need among them. */
function humoursFor(enemies: Group[], own: Humour[], count: number, rng: Rng): Humour[] {
  const needed = enemies.flatMap(({ def }) => [ENEMIES[def].weakness, ENEMIES[def].shield]).filter((h) => h !== undefined);
  const chosen = new Set<Humour>(needed);
  const add = (from: Humour[]): void => {
    const left = from.filter((h) => !chosen.has(h));
    while (chosen.size < count && left.length > 0) chosen.add(left.splice(rng.int(left.length), 1)[0]);
  };
  add(own);
  add([...HUMOURS]);
  return HUMOURS.filter((h) => chosen.has(h));
}

/** A floor of a well, for a character who began their run at this level. */
export function floorAt(seed: number, number: number, level: number): Floor {
  const rng = rngOf({ rng: seedFrom(`${seed}/${number}`) });
  const areas = drawsOn(seed, number);
  const [host, guest = host] = areas.map(areaOf);
  const turns = turnsAt(seed, number);
  const rules = together(turns);
  const companies = (area: AreaDef): Group[][] => chambersIn(area, ['chamber', 'treasure']).map((c) => c.enemies).filter((e) => e.length > 0);
  const stranger = (): Group => rng.pick(rng.pick(companies(rng.chance(MIX.chance) ? guest : host)));

  const isWarden = hasLantern(number);
  const isBoss = isWarden && number >= BOSSES.from && rng.chance(BOSSES.chance);
  let frame: ChamberParams;
  let kind: Floor['kind'] = 'warden';
  if (isWarden) frame = rng.pick(chambersIn(host, [isBoss ? 'boss' : 'elite']));
  else {
    const drawn = rng.pick(chambersIn(host, ['chamber', 'treasure']));
    const { kind: made, ...why } = purpose(rng);
    kind = made;
    const enemies = rng.pick(companies(host)).map((group) => (guest !== host && rng.chance(MIX.chance) ? { ...rng.pick(rng.pick(companies(guest))), depth: group.depth } : group));
    frame = { ...drawn, ...why, enemies, rows: Math.min(MOST_ROWS, drawn.rows) };
  }
  const groups = countAt(GROUPS_AT, number);
  const own = isWarden ? frame.enemies : frame.enemies.slice(0, groups);
  const more = rules.gloam + (isWarden ? Math.max(0, groups - 2) : groups - own.length);
  const enemies = [...own, ...Array.from({ length: more }, (): Group => ({ ...stranger(), depth: 0.2 + 0.6 * rng.float() }))];
  const scale = floorScale(number, level);
  const params: ChamberParams = {
    ...frame,
    enemies,
    humours: humoursFor(enemies, frame.humours, frame.humours.length + rules.humours, rng),
    features: merged([...(frame.features ?? []), ...rules.features]),
    missLimit: Math.max(LEAST_MISSES, frame.missLimit + rules.misses),
    sunk: Math.min(MOST_SUNK, (frame.sunk ?? 0) + rules.sunk),
  };
  const weaker = isBoss ? WARDENS.boss : isWarden ? WARDENS.elite : { health: 1, guard: 1 };
  return {
    number,
    host: host.id,
    areas,
    kind,
    ...(isWarden && { warden: frame.enemies[0].def }),
    isBoss,
    turns,
    params,
    scale: { health: scale.health * rules.scale.health * weaker.health, harm: scale.harm * rules.scale.harm, guard: scale.guard * rules.scale.guard * weaker.guard, motes: scale.motes * rules.scale.motes },
  };
}

export const floorId = (seed: number, number: number): string => `${WELL}/${seed}/${number}`;
export const floorName = (number: number): string => `Floor ${number}`;

/** Goes at a clot before a plainer one is made in its place. */
const TRIES = 12;

/** The chamber of a floor. A clot with anything wrong with it is thrown away, and the next one made. */
export function floorChamber(seed: number, { number, params, scale }: Floor, remnant = 0): ChamberDef {
  const id = floorId(seed, number);
  const relics = params.relics.map((r) => (r.value === undefined ? r : { ...r, value: Math.round(r.value * scale.motes) }));
  const plain: ChamberParams = { ...params, relics, outline: 'masses', shapes: ['bulb', 'censer'], features: [], stone: 0, density: 1, rows: MOST_ROWS };
  const due = params.enemies.reduce((sum, { def, place }) => sum + (place === 'pair' && ENEMIES[def].shape.length === 0 ? 2 : 1), 0);
  for (let go = 0; ; go++) {
    const isLast = go === TRIES;
    const make = (motes: number): ChamberDef => generateChamber(id, floorName(number), isLast ? plain : { ...params, relics }, seedFrom(`${id}/${go}`), { remnant: motes });
    // Judged without the remnant, so that one hanging there changes nothing else.
    const made = make(0);
    if (isLast || (made.enemies.length === due && chamberProblems(made).length === 0)) return { ...(remnant > 0 ? make(remnant) : made), scale };
  }
}

/** The numbers of a loadout that are shown and used whole. */
const WHOLE: ReadonlySet<LoadoutStat> = new Set(['maxHealth', 'power', 'strike', 'phialHeal', 'guideBounces', 'queueDepth']);

/** The loadout as the turns of the well leave it. */
export function underTurns(loadout: Loadout, turns: WellTurn[]): Loadout {
  const changed = { ...loadout };
  for (const { stat, times = 1, add = 0 } of turns.flatMap(({ rules }) => rules.loadout ?? [])) {
    const value = Math.max(0, changed[stat] * times + add);
    changed[stat] = WHOLE.has(stat) ? Math.round(value) : value;
  }
  return changed;
}
