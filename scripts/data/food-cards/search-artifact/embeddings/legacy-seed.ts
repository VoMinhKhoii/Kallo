import { decodeHalfvecSend } from '@/lib/ai/matching/cards/search-index/search-core.mjs';
import type { ReadOnlySql } from '../connect';

const LEGACY_FULL_SCAN_THRESHOLD = 5_000;
export const LEGACY_TABLE_MODEL = 'gemini-embedding-001';

export async function seedFromLegacyTable(
  sql: ReadOnlySql,
  missing: string[],
  entries: Map<string, Uint16Array>
): Promise<number> {
  if (missing.length === 0) return 0;
  return sql.begin('read only', async (tx) => {
    const [table] = await tx.unsafe<{ present: boolean }[]>(
      "SELECT to_regclass('public.food_card_texts') IS NOT NULL AS present"
    );
    if (!table?.present) return 0;
    const needed = new Set(missing);
    const rows =
      missing.length > LEGACY_FULL_SCAN_THRESHOLD
        ? await tx.unsafe<{ text: string; b: Uint8Array }[]>(
            `SELECT text, halfvec_send(embedding) AS b
             FROM food_card_texts
             WHERE embedding IS NOT NULL`
          )
        : await tx.unsafe<{ text: string; b: Uint8Array }[]>(
            `SELECT text, halfvec_send(embedding) AS b
             FROM food_card_texts
             WHERE embedding IS NOT NULL AND text = ANY($1::text[])`,
            [missing]
          );
    let loaded = 0;
    for (const row of rows) {
      if (!needed.has(row.text)) continue;
      entries.set(row.text, decodeHalfvecSend(row.b));
      loaded++;
    }
    return loaded;
  });
}
