import { describe, expect, it, vi } from 'vitest';
import { encodePassword } from '../connect';
import { readFingerprint } from '../fingerprint';

describe('readFingerprint', () => {
  it('serialises catalog and card rows as JSON in key order without touching food_card_texts', async () => {
    const unsafe = vi.fn(async (query: string) => {
      if (query.includes('ORDER BY q.id')) return [{ md5: 'cat', n: '3' }];
      return [{ md5: 'crd', n: '3' }];
    });
    const fp = await readFingerprint({ unsafe } as never);
    const queries = unsafe.mock.calls.map(([q]) => q as string);

    expect(queries[0]).toMatch(/to_jsonb\(q\)::text, E'\\n' ORDER BY q\.id/);
    expect(queries[1]).toMatch(/to_jsonb\(c\)::text, E'\\n' ORDER BY c\.id/);
    expect(queries.some((q) => q.includes('food_card_texts'))).toBe(false);
    expect(fp).toEqual({
      catalog: 'cat',
      catalogRows: 3,
      cards: 'crd',
      cardRows: 3,
    });
  });
});

describe('encodePassword', () => {
  it('percent-encodes only the password, like encodeDbUrl', () => {
    expect(encodePassword('postgresql://user:p/ss#w%rd@host:5432/db')).toBe(
      'postgresql://user:p%2Fss%23w%25rd@host:5432/db'
    );
    expect(encodePassword('not a url')).toBe('not a url');
  });
});
