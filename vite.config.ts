import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative addresses, so a build works from any folder, such as username.github.io/absinthe-minded/.
  base: './',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
});
