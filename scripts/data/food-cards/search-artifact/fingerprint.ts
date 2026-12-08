import {
  CARD_TEXT_SOURCE_SQL,
  CATALOG_ROWS_SQL,
} from '@/lib/ai/matching/cards/catalog-sql';
import type { ReadOnlySql } from './connect';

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
