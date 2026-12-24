import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';
import { traits } from './traits';

export const throne: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  traits,
  // One cold light. The gold is behind the last door.
  accents: { line: '#9fb2c4', air: 'ash', path: '#2b313a', steps: '#a9bccd', place: '#8596a8', near: '#e4f0fb', door: '#c9a45c', seam: '#f3d48a' },
};
