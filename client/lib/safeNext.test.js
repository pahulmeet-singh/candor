import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safeNext';

describe('safeNext (where login sends you back to)', () => {
  it('keeps same-site paths, with their query', () => {
    expect(safeNext('/interviews')).toBe('/interviews');
    expect(safeNext('/book?category=frontend')).toBe('/book?category=frontend');
  });

  it('refuses anything that could leave the site', () => {
    for (const value of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '', null, undefined]) {
      expect(safeNext(value)).toBe('/');
    }
  });
});
