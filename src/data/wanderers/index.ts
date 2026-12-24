// The people met on the way down, more than once (GDD §6.5). Those who stay in one place are in their area's words.
import type { WandererDef } from '../../world/types';
import * as registry from './registry';

export const WANDERERS: Record<string, WandererDef> = Object.fromEntries(Object.values(registry).map((def) => [def.id, def]));
