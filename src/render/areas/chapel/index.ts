import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';

export const chapel: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  accents: { line: '#c9a45c', air: 'warm', path: '#57462b', steps: '#dbbd7c', place: '#c9a45c', near: '#f0d596', door: '#e0835c', seam: '#ff5a2c' },
};
