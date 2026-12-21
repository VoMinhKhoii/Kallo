import { describe, expect, it } from 'vitest';
import { alternateLanguages } from '../alternates';

describe('alternateLanguages', () => {
  it('builds the same locale set for the landing page', () => {
    expect(alternateLanguages('')).toEqual({
      en: 'https://kallo.fit/en',
      vi: 'https://kallo.fit/vi',
      'x-default': 'https://kallo.fit/en',
    });
  });
});
