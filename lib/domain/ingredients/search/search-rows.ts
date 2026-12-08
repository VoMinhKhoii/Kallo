import { sql } from 'drizzle-orm';
import {
  buildLexicalIndex,
  type LexicalIndex,
} from '@/lib/ai/matching/cards/lexical-index';
import { safeError } from '@/lib/core/errors/safe-error';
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

const UNCARDED_CACHE_TTL_MS = 60_000;

interface UncardedCache {
  byId: Map<string, IngredientSearchRow>;
  index: LexicalIndex;
  expiresAt: number;
}

let uncardedCache: UncardedCache | null = null;
let uncardedInFlight: Promise<UncardedCache> | null = null;

export function clearUncardedRowsCacheForTests() {
  uncardedCache = null;
  uncardedInFlight = null;
}

async function loadUncardedCache(): Promise<UncardedCache> {
  const now = Date.now();
  if (uncardedCache && now < uncardedCache.expiresAt) return uncardedCache;
  if (uncardedInFlight) return uncardedInFlight;
  uncardedInFlight = (async () => {
    const rows = await db.execute<IngredientSearchRow>(sql`
      SELECT v.id, v.name_primary, v.name_alt, v.name_en, v.state,
             v.calories_kcal, v.protein_g, v.carbohydrate_g, v.fat_g
      FROM vietnamese_food_composition v
      WHERE NOT EXISTS (
        SELECT 1 FROM food_cards c WHERE c.food_composition_id = v.id
      )
    `);
    const byId = new Map<string, IngredientSearchRow>();
    const names = new Map<string, Set<string>>();
    for (const row of rows) {
      const id = String(row.id);
      byId.set(id, row);
      const set = new Set<string>();
      if (row.name_primary) set.add(String(row.name_primary));
      if (row.name_en) set.add(String(row.name_en));
      if (Array.isArray(row.name_alt)) {
        for (const alt of row.name_alt) {
          if (alt) set.add(String(alt));
        }
      }
      if (set.size > 0) names.set(id, set);
    }
    const entry: UncardedCache = {
      byId,
      index: buildLexicalIndex(names),
      expiresAt: Date.now() + UNCARDED_CACHE_TTL_MS,
    };
    uncardedCache = entry;
    return entry;
  })().finally(() => {
    uncardedInFlight = null;
  });
  return uncardedInFlight;
}

export async function searchUncardedRows(
  q: string,
  limit: number,
  minScore = 0.4
): Promise<IngredientSearchResult[]> {
  const normalized = q.normalize('NFC').trim();
  if (!normalized || limit <= 0) return [];
  let cached: UncardedCache;
  try {
    cached = await loadUncardedCache();
  } catch (error) {
    console.warn(
      '[ingredient-search] uncarded search failed:',
      safeError(error)
    );
    if (!uncardedCache) return [];
    cached = uncardedCache;
  }
  const { byId, index } = cached;
  if (byId.size === 0) return [];
  const hits = index.searchScored(normalized, limit, minScore);
  const results: IngredientSearchResult[] = [];
  for (const hit of hits) {
    const row = byId.get(hit.id);
    if (!row) continue;
    results.push(toSearchResult({ ...row, similarity: hit.score }));
  }
  return results;
}
