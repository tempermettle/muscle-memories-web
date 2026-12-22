import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// A relative base, so one build works at a domain root, in a subfolder or on GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'], testTimeout: 120000 },
});
