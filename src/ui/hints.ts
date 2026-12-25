// First-time hints: what each says and when. No DOM, so it can be tested in Node.
import type { BattleState } from '../sim/types';
import type { GameState } from '../world/types';

export interface Hint {
  id: string;
  text: string;
}

const FIRST_HURT = 0.7;

/** The first that applies and has not been shown is the one to show. The dangers come before the lessons. */
const IN_CHAMBER: Array<Hint & { when: (battle: BattleState) => boolean }> = [
  { id: 'aim', text: 'Drag to aim. Let go, and the glass flies.', when: ({ turn }) => turn === 0 },
  {
    id: 'phial',
    text: 'You are hurt. Tap the phial, top left, to drink. It costs no turn.',
    when: ({ player }) => player.phials > 0 && player.health < player.maxHealth * FIRST_HURT,
  },
  {
    id: 'intent',
    text: 'The tag at its foot says what it means to do, and in how many turns.',
    when: ({ enemies }) => enemies.some((e) => e.health > 0),
  },
  {
    id: 'parry',
    text: 'It acts after your next shot. Strike it now, hard enough, and it staggers.',
    when: ({ enemies }) => enemies.some((e) => e.health > 0 && e.countdown === 1),
  },
  { id: 'press', text: 'A shot that frees nothing lights a pip above. When all are lit, the clot sinks.', when: ({ misses }) => misses > 0 },
  { id: 'match', text: 'Three of one humour, touching, go free.', when: ({ turn }) => turn >= 1 },
  { id: 'bank', text: 'The walls return a shot. Go round what is in the way.', when: ({ turn }) => turn >= 2 },
  { id: 'neck', text: 'Cut the clot at its neck, and everything below falls.', when: ({ turn }) => turn >= 3 },
  { id: 'swap', text: 'Tap the sling to trade its orb for the next.', when: ({ turn }) => turn >= 4 },
];

export const REMNANT_HINT: Hint = { id: 'remnant', text: 'Your motes hang where you fell. Fall again before you reach them, and they are gone.' };

type Lessons = GameState['hints'];

export const isDue = (hints: Lessons, { id }: Hint): boolean => hints.on && !hints.seen.includes(id);

/** What to say over a battle that is waiting for a shot, if anything. */
export const hintFor = (hints: Lessons, battle: BattleState): Hint | null => IN_CHAMBER.find((hint) => isDue(hints, hint) && hint.when(battle)) ?? null;

export const seen = (hints: Lessons, { id }: Hint): Lessons => ({ ...hints, seen: [...hints.seen, id] });

export const silenced = (hints: Lessons): Lessons => ({ ...hints, on: false });
/** On, and all of them still to come. */
export const AFRESH: Lessons = { on: true, seen: [] };
