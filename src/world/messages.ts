// Scratched messages: which are on the walls of a chamber, and which have been read (GDD §6.5).
import { rngOf, seedFrom } from '../core/rng';
import { AREAS, WORDS } from '../data/areas';
import { hasChamber, nodeOf } from './area';
import type { GameState, Message } from './types';

/** A message on a wall. */
export interface Mark {
  /** `<area id>/<message id>`, as `GameState.read` has it. */
  id: string;
  text: string;
  side: 'left' | 'right';
  /** How high on the wall: 0 is low, 1 is high. */
  height: number;
}

/** The most in one chamber. */
export const MOST_MARKS = 2;

/** None, one or two of these, on different walls. The generator is its own, so that a chamber is the same whatever is written in it. */
export function scratched(place: string, messages: Message[], seed: string): Mark[] {
  const rng = rngOf({ rng: seedFrom(`${seed}/messages`) });
  const left = [...messages];
  const marks: Mark[] = [];
  const first = rng.chance(0.5);
  for (let count = rng.int(MOST_MARKS + 1); count > 0 && left.length > 0; count--) {
    const [{ id, text }] = left.splice(rng.int(left.length), 1);
    marks.push({ id: `${place}/${id}`, text, side: (marks.length === 0) === first ? 'left' : 'right', height: rng.float() });
  }
  return marks;
}

/** The messages in a chamber: the same ones for the whole of a cycle. */
export function marksIn(area: string, node: string, cycle: number): Mark[] {
  if (!hasChamber(nodeOf(AREAS[area], node))) return [];
  return scratched(area, (WORDS[area]?.messages ?? []).filter(({ at }) => !at || at.includes(node)), `${area}/${node}/${cycle}`);
}

export const read = (state: GameState, { id }: Pick<Mark, 'id'>): GameState => (state.read.includes(id) ? state : { ...state, read: [...state.read, id] });
