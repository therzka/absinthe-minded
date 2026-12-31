import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative addresses, so a build works from any folder, such as username.github.io/absinthe-minded/.
  base: './',
  // Old browsers, such as Safari on an iPad that stops at iOS 12, load a second copy of the app made for them.
  plugins: [react(), legacy({ targets: ['ios >= 12.2'] })],
  build: { cssTarget: 'ios12' },
  test: { include: ['tests/**/*.test.ts'] },
});
