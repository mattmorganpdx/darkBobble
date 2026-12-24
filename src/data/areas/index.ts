import type { AreaDef } from '../../world/types';
import { CHAPEL } from './chapel';

export const AREAS: Record<string, AreaDef> = { [CHAPEL.id]: CHAPEL };
export const FIRST_AREA = CHAPEL.id;
