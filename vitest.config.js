import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['test/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['*.js', 'js/**/*.js'],
      exclude: ['test/**', 'node_modules/**', '*.config.js']
    },
    setupFiles: ['./test/setup.js'],
    testTimeout: 10000,
    hookTimeout: 10000
  }
});