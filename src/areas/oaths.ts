// What is said and shown of oaths, as one chunk. The rules are always there: src/data/oaths.ts and src/world/oaths.ts.
import * as screens from '../ui/oath';
import * as art from '../ui/oath-art';
import * as words from '../ui/oath-words';

export const book = { ...screens, ...art, ...words };
