import type { AreaPack } from '../../../world/types';
import { CHAPEL } from './area';
import { CHAPEL_ENEMIES } from './enemies';
import { CHAPEL_WORDS } from './words';

export { CHAPEL } from './area';
export const chapel: AreaPack = { area: CHAPEL, enemies: CHAPEL_ENEMIES, words: CHAPEL_WORDS };
