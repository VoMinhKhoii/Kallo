import { sql } from 'drizzle-orm';
import { fold } from '@/lib/core/text/fold';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';

export type IngredientSearchRow = {
  id: string;
  name_primary: string;
  name_alt: string[] | null;
  name_en: string | null;
  state: string;
  similarity?: number | null;
  calories_kcal: string | null;
  protein_g: string | null;
  carbohydrate_g: string | null;
  fat_g: string | null;
};

export type RecentIngredientRow = IngredientSearchRow & { last_used: Date };

export function toSearchResult(
  row: IngredientSearchRow
): IngredientSearchResult {
  return {
    id: String(row.id),
    namePrimary: String(row.name_primary),
    nameEn: row.name_en == null ? null : String(row.name_en),
    nameAlt: Array.isArray(row.name_alt) ? row.name_alt.map(String) : null,
    state: String(row.state),
    similarity: row.similarity == null ? 1 : Number(row.similarity),
    per100g: {
      caloriesKcal:
        row.calories_kcal == null ? null : Number(row.calories_kcal),
      proteinG: row.protein_g == null ? null : Number(row.protein_g),
      carbohydrateG:
        row.carbohydrate_g == null ? null : Number(row.carbohydrate_g),
      fatG: row.fat_g == null ? null : Number(row.fat_g),
    },
  };
}

export async function fetchRankedSearchRows(
  hits: readonly { id: string; similarity: number }[]
): Promise<IngredientSearchResult[]> {
  if (hits.length === 0) return [];
  const idList = sql.join(
    hits.map((h) => sql`${h.id}`),
    sql`, `
  );
  const rows = await db.execute<IngredientSearchRow>(sql`
    SELECT v.id, v.name_primary, v.name_alt, v.name_en, v.state,
           v.calories_kcal, v.protein_g, v.carbohydrate_g, v.fat_g
    FROM vietnamese_food_composition v
    WHERE v.id IN (${idList})
  `);
  const byId = new Map(rows.map((row) => [String(row.id), row]));
  const results: IngredientSearchResult[] = [];
  for (const hit of hits) {
    const row = byId.get(hit.id);
    if (!row) continue;
    results.push(toSearchResult({ ...row, similarity: hit.similarity }));
  }
  return results;
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

const hasNoDiacritics = (query: string) =>
  fold(query) === query.normalize('NFC').toLowerCase().trim();

export async function searchUncardedRows(
  q: string,
  limit: number
): Promise<IngredientSearchResult[]> {
  const normalized = q.normalize('NFC').toLowerCase().trim();
  if (!normalized || limit <= 0) return [];
  const asciiOnly = hasNoDiacritics(normalized);
  const pattern = escapeLike(asciiOnly ? fold(normalized) : normalized);
  const prefixPattern = `${pattern}%`;
  const containsPattern = `%${pattern}%`;
  const rows = asciiOnly
    ? await db.execute<IngredientSearchRow>(sql`
        SELECT v.id, v.name_primary, v.name_alt, v.name_en, v.state,
               CASE
                 WHEN lower(extensions.unaccent(v.name_primary)) LIKE ${prefixPattern} ESCAPE '\\'
                   OR lower(extensions.unaccent(COALESCE(v.name_en, ''))) LIKE ${prefixPattern} ESCAPE '\\'
                 THEN 0.9::float
                 ELSE 0.7::float
               END AS similarity,
               v.calories_kcal, v.protein_g, v.carbohydrate_g, v.fat_g
        FROM vietnamese_food_composition v
        WHERE NOT EXISTS (
          SELECT 1 FROM food_cards c WHERE c.food_composition_id = v.id
        )
          AND (
            lower(extensions.unaccent(v.name_primary)) LIKE ${containsPattern} ESCAPE '\\'
            OR lower(extensions.unaccent(COALESCE(v.name_en, ''))) LIKE ${containsPattern} ESCAPE '\\'
          )
        ORDER BY similarity DESC, length(v.name_primary) ASC
        LIMIT ${limit}
      `)
    : await db.execute<IngredientSearchRow>(sql`
        SELECT v.id, v.name_primary, v.name_alt, v.name_en, v.state,
               CASE
                 WHEN lower(v.name_primary) LIKE ${prefixPattern} ESCAPE '\\'
                   OR lower(COALESCE(v.name_en, '')) LIKE ${prefixPattern} ESCAPE '\\'
                 THEN 0.9::float
                 ELSE 0.7::float
               END AS similarity,
               v.calories_kcal, v.protein_g, v.carbohydrate_g, v.fat_g
        FROM vietnamese_food_composition v
        WHERE NOT EXISTS (
          SELECT 1 FROM food_cards c WHERE c.food_composition_id = v.id
        )
          AND (
            lower(v.name_primary) LIKE ${containsPattern} ESCAPE '\\'
            OR lower(COALESCE(v.name_en, '')) LIKE ${containsPattern} ESCAPE '\\'
          )
        ORDER BY similarity DESC, length(v.name_primary) ASC
        LIMIT ${limit}
      `);
  return rows.map(toSearchResult);
}
