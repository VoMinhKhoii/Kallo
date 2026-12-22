import { describe, expect, it } from 'vitest';
import { resolveRootLocale } from '../root-locale';

describe('resolveRootLocale', () => {
  it('falls back to default when profile and cookie locales are absent', () => {
    expect(
      resolveRootLocale({
        isAuthenticated: true,
        profileLocale: null,
        cookieLocale: null,
        defaultLocale: 'en',
      })
    ).toBe('en');
  });
});
