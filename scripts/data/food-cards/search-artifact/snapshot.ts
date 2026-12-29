import {
  CATALOG_ROWS_SQL,
  type CatalogQueryRow,
} from '@/lib/ai/matching/cards/catalog-sql';
import type { ReadOnlySql } from './connect';
import {
  CARD_TEXT_SOURCE_SQL,
  type CardTextSourceRow,
  deriveCardTextLinks,
  type Fingerprint,
  readFingerprint,
} from './fingerprint';

export interface CatalogSnapshot {
  fingerprint: Fingerprint;
  catalogRows: CatalogQueryRow[];
  textStrings: string[];
  textRows: string[][];
}

export interface Snapshot extends CatalogSnapshot {
  texts: Uint16Array;
}

export class NotReadyError extends Error {}

export async function readCatalogSnapshot(
  sql: ReadOnlySql
): Promise<CatalogSnapshot> {
  return sql.begin('isolation level repeatable read read only', async (tx) => {
    const fingerprint = await readFingerprint(tx);
    if (fingerprint.catalogRows === 0 || fingerprint.cardRows === 0) {
      throw new NotReadyError(
        `card data not ready: ${fingerprint.catalogRows} catalog rows, ${fingerprint.cardRows} cards`
      );
    }
    const catalogRows = await tx.unsafe<CatalogQueryRow[]>(
      `${CATALOG_ROWS_SQL}\nORDER BY v.id`
    );
    const cardRows = await tx.unsafe<CardTextSourceRow[]>(
      `${CARD_TEXT_SOURCE_SQL}\nORDER BY c.food_composition_id`
    );
    if (cardRows.length !== fingerprint.cardRows) {
      throw new Error(
        `expected ${fingerprint.cardRows} cards, read ${cardRows.length}`
      );
    }
    const { texts: textStrings, textRows } = deriveCardTextLinks(cardRows);
    if (textStrings.length === 0) {
      throw new NotReadyError('card data produced zero searchable strings');
    }
    if (textRows.some((rows) => rows.length === 0)) {
      throw new Error('a string with no rows slipped into the snapshot');
    }
    return { fingerprint, catalogRows, textStrings, textRows };
  });
}
