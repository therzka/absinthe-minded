import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // `npm run build:artifact` makes the claude.ai version, which is served from a subfolder.
  ...(mode === 'artifact' && { base: './', build: { outDir: 'dist-artifact' } }),
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
}));
