// The floors of the Deepwell that are worth remembering somebody by. For show, and nothing else: a title on the records, and
// a mark cut in the rim. They go by the deepest floor there has ever been, so they outlast a Vigil, as the records do.
export interface Milestone {
  floor: number;
  title: string;
  /** What is on the rim. */
  mark: string;
}

export const MILESTONES: Milestone[] = [
  { floor: 25, title: 'Counter of Steps', mark: 'A notch, the width of a thumbnail.' },
  { floor: 50, title: 'Rope’s End', mark: 'A second, with a thread caught in it.' },
  { floor: 100, title: 'Known to the Wardens', mark: 'A small lamp, scratched by somebody who had seen one.' },
  { floor: 250, title: 'Expected Below', mark: 'Your name, or the start of it. It was cut from the inside.' },
  { floor: 500, title: 'Older Than the Digging', mark: 'A line all the way round. The mason has left his chisel.' },
  { floor: 1000, title: 'Nobody’s Depth', mark: 'The place where a mark would go has been polished, and left.' },
];

/** Those passed, for whoever has been so deep. */
export const passed = (deepest: number): Milestone[] => MILESTONES.filter(({ floor }) => deepest >= floor);
