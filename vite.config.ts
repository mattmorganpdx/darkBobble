import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/.worktrees/**', '**/.claude/**'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
