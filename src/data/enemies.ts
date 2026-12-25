// Every enemy of every loaded area, by its id. They are written in `src/data/areas/<id>/enemies.ts`. The Chapel's are here
// from the start, and `enlist` in ./areas adds the rest.
import type { EnemyDef } from '../sim/types';
import { chapel } from './areas/chapel';

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(chapel.enemies.map((def) => [def.id, def]));
