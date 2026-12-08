import { CATALOG_ROWS_SQL } from '@/lib/ai/matching/cards/catalog-sql';
import type { ReadOnlySql } from './connect';

export type CardTextSourceRow = {
  id: string;
  name_en: string | null;
  name_primary: string;
  food: string;
  card: string;
  aliases_en: string[] | null;
  names_vi: string[] | null;
};

export const CARD_TEXT_SOURCE_SQL = `SELECT c.food_composition_id AS id,
       f.name_en, f.name_primary, c.food, c.card, c.aliases_en, c.names_vi
FROM food_cards c
JOIN vietnamese_food_composition f ON f.id = c.food_composition_id`;

export const compareCodePoint = (a: string, b: string) =>
  a < b ? -1 : a > b ? 1 : 0;

export function deriveCardTextLinks(rows: readonly CardTextSourceRow[]): {
  texts: string[];
  textRows: string[][];
} {
  const byText = new Map<string, Set<string>>();
  for (const row of rows) {
    const rawValues = [
      row.name_en,
      row.name_primary,
      row.food,
      row.card,
      ...(row.aliases_en ?? []),
      ...(row.names_vi ?? []),
    ];
    for (const raw of rawValues) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      let ids = byText.get(trimmed);
      if (!ids) {
        ids = new Set<string>();
        byText.set(trimmed, ids);
      }
      ids.add(row.id);
    }
  }
  const texts = [...byText.keys()].sort(compareCodePoint);
  const textRows = texts.map((text) =>
    [...(byText.get(text) ?? [])].sort(compareCodePoint)
  );
  return { texts, textRows };
}

export interface Fingerprint {
  catalog: string;
  catalogRows: number;
  cards: string;
  cardRows: number;
}

type Tx = Pick<ReadOnlySql, 'unsafe'>;

export async function readFingerprint(tx: Tx): Promise<Fingerprint> {
  const [catalog] = await tx.unsafe<{ md5: string | null; n: string }[]>(
    `SELECT md5(string_agg(to_jsonb(q)::text, E'\\n' ORDER BY q.id)) AS md5,
            count(*) AS n
     FROM (${CATALOG_ROWS_SQL}) q`
  );
  const [cards] = await tx.unsafe<{ md5: string | null; n: string }[]>(
    `SELECT md5(string_agg(to_jsonb(c)::text, E'\\n' ORDER BY c.id)) AS md5,
            count(*) AS n
     FROM (${CARD_TEXT_SOURCE_SQL}) c`
  );
  return {
    catalog: catalog.md5 ?? '',
    catalogRows: Number(catalog.n),
    cards: cards.md5 ?? '',
    cardRows: Number(cards.n),
  };
}
