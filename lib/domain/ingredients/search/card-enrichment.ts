import { sql } from 'drizzle-orm';
import { safeError } from '@/lib/core/errors/safe-error';
import { cardDisplayFields } from '@/lib/domain/ingredients/display/card-display';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';

/** One row per result id: its food group and, when the row has a card, the
 *  card fields the picker displays. `food_cards` is keyed by the row id, so the
 *  LEFT JOIN yields at most one card per row. */
type CardDisplayRow = {
  id: string;
  name_primary: string;
  source_id: number | string | null;
  type_en: string | null;
  names_vi: string[] | null;
  food: string | null;
  cooking_method: string | null;
  brand: string | null;
};

/**
 * Attach the display fields (clean English name, state label, brand, vessel)
 * to ranked results in one query, after ranking — so no retrieval arm changes
 * and the order is untouched. A failed lookup returns the results as they
 * were: the picker falls back to the row's own names, never to an error.
 */
export async function attachCardDisplay(
  results: IngredientSearchResult[],
  riceBowlG?: number
): Promise<IngredientSearchResult[]> {
  if (results.length === 0) return results;
  const idList = sql.join(
    results.map((r) => sql`${r.id}`),
    sql`, `
  );
  let rows: CardDisplayRow[];
  try {
    const found = await db.execute<CardDisplayRow>(sql`
      SELECT v.id, v.name_primary, v.source_id, v.type_en, c.food, c.names_vi,
             c.cooking_method, c.brand
      FROM vietnamese_food_composition v
      LEFT JOIN food_cards c ON c.food_composition_id = v.id
      WHERE v.id IN (${idList})
    `);
    if (!Array.isArray(found)) return results;
    rows = found;
  } catch (error) {
    console.error(
      '[ingredient-search] card display lookup failed',
      safeError(error)
    );
    return results;
  }

  const byId = new Map(rows.map((row) => [String(row.id), row]));
  return results.map((result) => {
    const row = byId.get(result.id);
    if (!row) return result;
    return {
      ...result,
      ...cardDisplayFields({
        id: result.id,
        sourceId: row.source_id == null ? null : Number(row.source_id),
        namesVi: Array.isArray(row.names_vi) ? row.names_vi.map(String) : null,
        namePrimary: String(row.name_primary),
        typeEn: row.type_en,
        food: row.food,
        cookingMethod: row.cooking_method,
        brand: row.brand,
        riceBowlG,
      }),
    };
  });
}
