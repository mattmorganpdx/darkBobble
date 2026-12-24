import type { AreaTheme } from '../theme';
import { ground, scene } from './backdrop';
import { figures } from './figures';
import { portraits } from './portraits';
import { refile, rewrite } from './traits';

export const archive: AreaTheme = {
  portraits,
  scene,
  ground,
  figures,
  accents: { line: '#d2b264', air: 'pale', path: '#2f4a3c', steps: '#c4d6a4', place: '#a9b884', near: '#f4dfa0', door: '#ffc85a', seam: '#ffd27a' },
  traits: { refile, rewrite },
};
