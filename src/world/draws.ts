// Which areas each floor of the Deepwell draws on. It is apart from ./floors because the shell must know before any of it is
// loaded, the well included: it goes by the sketches of the areas alone.
import { rngOf, seedFrom } from '../core/rng';
import { areasInOrder } from '../data/areas';
import { FIRST_DEPTHS, MIX, STRETCH } from '../data/tuning-deepwell';
import { hasLantern } from './place';
import type { GameState } from './types';

/** 0 for the first five floors, 1 for the next, and so on. */
export const stretchOf = (floor: number): number => Math.floor((floor - 1) / STRETCH);

/** The `index`th card off a pack that is shuffled again whenever it runs out, never the same card twice running. */
export function dealt<T>(cards: readonly T[], seed: string, index: number): T {
  const shuffled = (round: number): T[] => {
    const rng = rngOf({ rng: seedFrom(`${seed}/${round}`) });
    const left = [...cards];
    return cards.map(() => left.splice(rng.int(left.length), 1)[0]);
  };
  const round = Math.floor(index / cards.length);
  const pack = shuffled(round);
  // With fewer than three the last card would move as well, and the next pack would not know it.
  if (round > 0 && cards.length > 2 && pack[0] === shuffled(round - 1)[cards.length - 1]) [pack[0], pack[1]] = [pack[1], pack[0]];
  return pack[index % cards.length];
}

/** The area each stretch belongs to. The first few come in about the order of the Underkeep; after that, any may. */
function hostOf(seed: number, floor: number): string {
  const areas = areasInOrder();
  const ids = areas.map((a) => a.id);
  const stretch = stretchOf(floor);
  const early = Math.ceil(MIX.after / STRETCH);
  const first: string[] = [];
  for (let i = 0; i < Math.min(stretch + 1, early); i++) {
    const near = areas.filter((a) => a.depth < FIRST_DEPTHS + 1 + i).map((a) => a.id);
    const fresh = near.filter((id) => !first.includes(id));
    first.push(rngOf({ rng: seedFrom(`${seed}/host/${i}`) }).pick(fresh.length > 0 ? fresh : near));
  }
  return stretch < early ? first[stretch] : dealt(ids, `${seed}/hosts`, stretch - early);
}

/** Every area a floor draws on, the one it draws most from first. None of them need be loaded to say so. */
export function drawsOn(seed: number, floor: number): string[] {
  const host = hostOf(seed, floor);
  const others = areasInOrder().map((a) => a.id).filter((id) => id !== host);
  if (floor <= MIX.after || others.length === 0) return [host];
  return [host, rngOf({ rng: seedFrom(`${seed}/guest/${floor}`) }).pick(others)];
}

/** Every area that any floor from this one to the next Lantern draws on. */
export function drawsOnToLantern(seed: number, floor: number): string[] {
  const last = (stretchOf(floor) + 1) * STRETCH;
  return [...new Set(Array.from({ length: last - floor + 1 }, (_, i) => drawsOn(seed, floor + i)).flat())];
}

/** The areas that must be loaded before the player can go on from here to the next Lantern. None outside the Deepwell. */
export const areasBelow = ({ well: { run } }: Pick<GameState, 'well'>): string[] => (run ? drawsOnToLantern(run.seed, run.cleared + 1) : []);

/** Whose walls the player sees, the likeliest first: at a Lantern those of the floors above it. Any may not be loaded. */
export function wallsOf({ well: { run }, battle }: Pick<GameState, 'well' | 'battle'>): string[] {
  if (!run) return [];
  const [next] = drawsOn(run.seed, run.cleared + 1);
  return hasLantern(run.cleared) && !battle ? [drawsOn(run.seed, run.cleared)[0], next] : [next];
}
