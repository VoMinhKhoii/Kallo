import { MATCHABLE_SOURCE_CODES } from '@/lib/ai/matching/match-constants';

export type CatalogQueryRow = {
  id: string;
  source_code: string;
  state: string;
  name_en: string | null;
  name_primary: string;
  food: string | null;
  aliases_en: string[] | null;
  names_vi: string[] | null;
  part_cut: string | null;
  form_processing: string | null;
  cooking_method: string | null;
  fat_level: string | null;
  brand: string | null;
  eaten_state?: string | null;
};

export type CardTextSourceRow = {
  id: string;
  name_en: string | null;
  name_primary: string;
  food: string;
  card: string;
  aliases_en: string[] | null;
  names_vi: string[] | null;
};

const literal = (s: string) => `'${s.replaceAll("'", "''")}'`;

export const CATALOG_ROWS_SQL = `SELECT v.id, s.code AS source_code, v.state, v.name_en, v.name_primary,
       c.food, c.aliases_en, c.names_vi, c.part_cut, c.form_processing,
       c.cooking_method, c.fat_level, c.brand, c.eaten_state
FROM vietnamese_food_composition v
JOIN ingredient_sources s ON s.id = v.source_id
JOIN food_cards c ON c.food_composition_id = v.id
WHERE s.code IN (${MATCHABLE_SOURCE_CODES.map(literal).join(', ')})`;

export const CARD_TEXT_SOURCE_SQL = `SELECT c.food_composition_id AS id,
       f.name_en, f.name_primary, c.food, c.card, c.aliases_en, c.names_vi
FROM food_cards c
JOIN vietnamese_food_composition f ON f.id = c.food_composition_id`;

const compareCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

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
