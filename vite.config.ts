import { defineConfig } from 'vitest/config';
import { pwa } from './scripts/pwa/plugin.mjs';

export default defineConfig({
  base: './',
  plugins: [pwa()],
  server: { watch: { ignored: ['**/.worktrees/**', '**/.claude/**'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
});
