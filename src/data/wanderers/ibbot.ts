import type { WandererDef } from '../../world/types';

/** Counts the dead, and finds the count is one short in every place. It is Ibbot who is missing from it. */
export const ibbot: WandererDef = {
  id: 'ibbot',
  name: 'Ibbot, Who Tells',
  short: 'Ibbot',
  about: 'Sent down to number the dead for a register that has since been lost. Nobody sent word to stop.',
  stages: [
    {
      at: { area: 'chapel', node: 'last-pew' },
      seen: 'Someone sits at the far end, moving their lips.',
      gone: 'Chalk strokes on the pew, in fives. The last five is a four.',
      first: ['Three hundred and eleven. Do not speak, I will lose it. There. Lost.', 'Take this. It was in a pew with nobody in it, and I cannot enter it under anyone.'],
      again: [
        ['Three hundred and eleven sat down. Three hundred and twelve hassocks.', 'I have counted the hassocks twice.'],
        ['The big one under the door was a hand at candles once. I have it down by name.', 'I would sooner strike it out than go past it.'],
        ['You are not in the book. I looked. I would not take it as a kindness.'],
      ],
      gives: [{ kind: 'cure', count: 1 }],
      asks: {
        item: { kind: 'shards', count: 1 },
        line: 'I tell them off in glass. I am a piece short.',
        thanks: ['That makes the number come out. It should not, but it does.', 'Here. A man at the end of a row had two of these, and no use for either.'],
        gives: [{ kind: 'pitch', count: 2 }],
      },
      until: [{ kind: 'slain', area: 'chapel', boss: 'chandler' }],
    },
    {
      at: { area: 'catacombs', node: 'ibbot' },
      seen: 'Chalk strokes along the wall, and someone at the end of them.',
      gone: 'The one open place has a slate in it, wiped clean.',
      first: ['You cleared the door. I came down behind you and stepped where you had stepped.', 'They are stacked here. It is quicker. Skulls to the left, and one place left open.'],
      again: [
        ['One place open. I asked who it was kept for. You would think bones would say.'],
        ['The tallow keeps them from knocking together. Somebody was thoughtful.'],
      ],
      asks: {
        item: { kind: 'shards', count: 3 },
        line: 'The count has grown, and I have not the glass for it.',
        thanks: ['Good. Then it is only the one.', 'Have this, against the way back up. I shall not be using it.'],
        gives: [{ kind: 'wick', count: 1 }],
      },
      until: [{ kind: 'given' }],
    },
    {
      at: { area: 'archive', node: 'ibbot' },
      seen: 'Someone stands at the open register with a dry pen.',
      gone: 'The register lies open. The ink is dry.',
      first: ['I found the book. It was here all the while, under the water, and still quite legible.', 'It is in my hand. All of it. Even the last line, and that is me.'],
      again: [['The number is right now. You may tell them that, if there is a them.'], ['No, sit. There is a place. I have counted.']],
      gives: [{ kind: 'shards', count: 3 }],
    },
  ],
};
