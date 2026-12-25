// The way a player takes down each area, for `pnpm balance --whole`. A step is one of:
// - a node: a chamber or a Lantern on the way. The boss's door is the last.
// - a list: a side trip, one chamber after another, for the chest or the key in the last. Taken until that has been had,
//   and to a locked chest only with a key in hand.
// - `{ either }`: chambers that do for one another. The first, until it has killed twice.
export const WAYS = {
  chapel: ['door-lantern', 'narthex', 'nave', ['almonry'], 'choir-stair', 'choir-lantern', 'font', 'sextons-walk', 'bell-rope', 'chandlers-door'],
  catacombs: ['drip-lantern', 'first-shelves', 'shelved-twice', ['paupers-drawer'], 'rendering-room', ['lead-aisle', 'provosts-shelf'], 'larder-lantern', 'curtained-walk', 'bearers-turning', 'coffin-hoist', 'double-niche'],
  archive: ['stair-lantern', 'returns', 'stacks', 'bindery', ['map-room', 'locked-case'], 'reading-lantern', 'copy-well', { either: ['card-index', 'quiet-room'] }, 'book-lift', 'readers-door'],
  gardens: ['stile-lantern', 'cold-frames', 'long-border', 'orchard', ['glasshouse', 'dipping-well'], ['bulb-store'], 'sundial-lantern', 'hatching-shed', 'hedge', 'hives', 'nursery'],
  foundry: ['tap-lantern', 'charging-floor', 'bellows-loft', ['pattern-loft'], ['slag-walk', 'clay-room'], 'pit-lantern', 'quench', { either: ['founders-floor', 'tongue-rack'] }, 'hoist', 'cast-door'],
  throne: ['stair-lantern', 'landing', 'gallery', 'petitions', ['robing'], ['purse'], 'pantry', 'anteroom', 'last-lantern', 'seat'],
};
