import { describe, expect, it } from 'vitest';
import { openGraphLocale } from '@/lib/seo/open-graph';

describe('openGraphLocale', () => {
  it('gives og:locale as language_TERRITORY, not the bare route locale', () => {
    expect(openGraphLocale('en')).toBe('en_US');
    expect(openGraphLocale('vi')).toBe('vi_VN');
  });
});
