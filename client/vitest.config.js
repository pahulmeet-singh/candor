import { fileURLToPath, URL } from 'node:url';
import { transformWithOxc } from 'vite';
import { defineConfig } from 'vitest/config';

// Next.js compiles JSX inside .js files; this does the same for the tests (our own files only, not node_modules).
const jsxInJs = {
  name: 'jsx-in-js',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.endsWith('.js') || id.includes('/node_modules/')) return null;
    return transformWithOxc(code, `${id}x`, { jsx: { runtime: 'automatic' } });
  },
};

// Vitest runs the component tests in jsdom. Next.js itself does not run here: next/navigation, next/link and
// next/dynamic are replaced by a small in-memory router (test/nextRouter.js), so a test can open any URL of the
// real app/ folder.
export default defineConfig({
  plugins: [jsxInJs],
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    include: ['**/*.test.js'],
    exclude: ['node_modules/**', '.next/**'],
    css: false,
    restoreMocks: true,
    testTimeout: 15_000,
  },
});
