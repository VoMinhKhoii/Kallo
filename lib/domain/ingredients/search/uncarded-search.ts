import { sql } from 'drizzle-orm';
import {
  buildLexicalIndex,
  type LexicalIndex,
} from '@/lib/ai/matching/cards/lexical-index';
import { safeError } from '@/lib/core/errors/safe-error';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { db } from '@/lib/infra/db/client';
import { MIN_LEXICAL_SCORE } from './lexical-search';
import {
  type IngredientSearchRow,
  SEARCH_ROW_COLUMNS,
  toSearchResult,
} from './search-rows';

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
      SELECT ${SEARCH_ROW_COLUMNS}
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
  minScore = MIN_LEXICAL_SCORE
): Promise<IngredientSearchResult[]> {
  if (!q || limit <= 0) return [];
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
  const hits = index.searchScored(q, limit, minScore);
  const results: IngredientSearchResult[] = [];
  for (const hit of hits) {
    const row = byId.get(hit.id);
    if (!row) continue;
    results.push(toSearchResult({ ...row, similarity: hit.score }));
  }
  return results;
}
