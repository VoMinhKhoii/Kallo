import { describe, expect, it, vi } from 'vitest';
import type { CardTextSourceRow } from '@/lib/ai/matching/cards/catalog-sql';
import type { ReadOnlySql } from '../connect';
import { NotReadyError, readCatalogSnapshot } from '../snapshot';

function fakeSql(opts: {
  catalogRowsCount?: number;
  cardRows: CardTextSourceRow[];
  reportedCardRows?: number;
}) {
  const unsafe = vi.fn(async (query: string) => {
    if (query.includes("E'\\n' ORDER BY q.id"))
      return [{ md5: 'c', n: String(opts.catalogRowsCount ?? 1) }];
    if (query.includes("E'\\n' ORDER BY c.id"))
      return [
        {
          md5: 'k',
          n: String(opts.reportedCardRows ?? opts.cardRows.length),
        },
      ];
    if (query.includes('ORDER BY c.food_composition_id')) return opts.cardRows;
    return [{ id: 'row_a', source_code: 'USDA_SR' }];
  });
  const begin = vi.fn(async (_mode: string, fn: (tx: unknown) => unknown) =>
    fn({ unsafe })
  );
  return { sql: { begin } as unknown as ReadOnlySql, begin, unsafe };
}

describe('readCatalogSnapshot', () => {
  it('reads one repeatable-read snapshot and derives sorted strings with their rows', async () => {
    const { sql, begin } = fakeSql({
      cardRows: [
        {
          id: 'row_a',
          name_en: 'Beef',
          name_primary: 'Thịt bò',
          food: 'beef',
          card: 'Raw beef cut.',
          aliases_en: ['shared'],
          names_vi: ['bò'],
        },
        {
          id: 'row_b',
          name_en: 'Pork',
          name_primary: 'Thịt heo',
          food: 'pork',
          card: 'Raw pork cut.',
          aliases_en: [' shared '],
          names_vi: [],
        },
      ],
    });

    const snap = await readCatalogSnapshot(sql);

    expect(begin.mock.calls[0][0]).toBe(
      'isolation level repeatable read read only'
    );
    const sharedIdx = snap.textStrings.indexOf('shared');
    expect(sharedIdx).toBeGreaterThan(-1);
    expect(snap.textRows[sharedIdx]).toEqual(['row_a', 'row_b']);
    expect(snap.catalogRows).toHaveLength(1);
  });

  it('refuses when food_cards is empty', async () => {
    const { sql } = fakeSql({ cardRows: [] });
    await expect(readCatalogSnapshot(sql)).rejects.toBeInstanceOf(
      NotReadyError
    );
  });

  it('refuses when card count diverges from the fingerprint', async () => {
    const { sql } = fakeSql({
      reportedCardRows: 2,
      cardRows: [
        {
          id: 'row_a',
          name_en: 'Beef',
          name_primary: 'Bò',
          food: 'beef',
          card: 'Raw beef.',
          aliases_en: [],
          names_vi: [],
        },
      ],
    });
    await expect(readCatalogSnapshot(sql)).rejects.toThrow(/expected 2 cards/);
  });
});
