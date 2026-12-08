import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// Next.js is not running inside the tests: its router, <Link> and dynamic() come from test/nextRouter.js.
vi.mock('next/navigation', () => import('@/test/nextRouter'));
vi.mock('next/link', async () => ({ default: (await import('@/test/nextRouter')).Link }));
vi.mock('next/dynamic', async () => ({ default: (await import('@/test/nextRouter')).dynamic }));

// Lazy route chunks load on first visit, so allow async queries a little longer than the 1 s default (slow CI machines).
configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());

// jsdom lacks a few browser APIs that Radix UI, Recharts and our hooks rely on.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
});
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
