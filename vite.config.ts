import { defineConfig } from 'vitest/config';
import { pwa } from './scripts/pwa/plugin.mjs';

export default defineConfig({
  base: './',
  plugins: [pwa()],
  server: { watch: { ignored: ['**/.worktrees/**', '**/.claude/**'] } },
  // Every area is in the world of every test, as it is for no player.
  test: { environment: 'node', setupFiles: ['src/areas/every.ts'], include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
});
