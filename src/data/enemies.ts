// Every enemy of every area, by its id. They are written in `src/data/areas/<id>/enemies.ts`.
import type { EnemyDef } from '../sim/types';
import * as areas from './areas/registry';

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(Object.values(areas).flatMap((pack) => pack.enemies.map((def) => [def.id, def])));
