import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const SOURCE = 'data/food-cards/cards.jsonl';
const CHUNK = 500;
const FACETS = [
  'part_cut',
  'form_processing',
  'cooking_method',
  'fat_level',
  'brand',
] as const;

interface Card {
  id: string;
  food: string;
  aliases_en: string[];
  names_vi: string[];
  eaten_state?: string;
  card: string;
  [facet: string]: unknown;
}

const lit = (s: string) => `'${s.replaceAll("'", "''")}'`;
const arr = (xs: string[]) =>
  `ARRAY[${xs.map((x) => lit(x.trim())).join(', ')}]::text[]`;
const facet = (v: unknown) =>
  typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'none'
    ? lit(v.trim())
    : 'NULL';

export function buildCardSql(): { sql: string; cards: number; sha: string } {
  const raw = readFileSync(SOURCE, 'utf8');
  const cards: Card[] = raw
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const sha = createHash('sha256').update(raw).digest('hex');

  const values = cards.map((c) => {
    const aliases = (c.aliases_en ?? []).filter((s) => s?.trim());
    const namesVi = (c.names_vi ?? []).filter((s) => s?.trim());
    return `(${[
      lit(c.id),
      lit(c.food.trim()),
      arr(aliases),
      arr(namesVi),
      ...FACETS.map((f) => facet(c[f])),
      lit(c.eaten_state?.trim() || 'ingredient'),
      lit(c.card.trim()),
    ].join(', ')})`;
  });

  const inserts: string[] = [];
  for (let i = 0; i < values.length; i += CHUNK) {
    inserts.push(`INSERT INTO "food_cards" (
  "food_composition_id", "food", "aliases_en", "names_vi", "part_cut",
  "form_processing", "cooking_method", "fat_level", "brand", "eaten_state",
  "card"
)
SELECT v.* FROM (VALUES
${values.slice(i, i + CHUNK).join(',\n')}
) AS v(food_composition_id, food, aliases_en, names_vi, part_cut,
       form_processing, cooking_method, fat_level, brand, eaten_state, card)
WHERE EXISTS (
  SELECT 1 FROM "vietnamese_food_composition" f WHERE f."id" = v.food_composition_id
)
ON CONFLICT ("food_composition_id") DO UPDATE SET
  "food" = EXCLUDED."food",
  "aliases_en" = EXCLUDED."aliases_en",
  "names_vi" = EXCLUDED."names_vi",
  "part_cut" = EXCLUDED."part_cut",
  "form_processing" = EXCLUDED."form_processing",
  "cooking_method" = EXCLUDED."cooking_method",
  "fat_level" = EXCLUDED."fat_level",
  "brand" = EXCLUDED."brand",
  "eaten_state" = EXCLUDED."eaten_state",
  "card" = EXCLUDED."card";`);
  }

  const sql = `SET search_path TO public, extensions;

${inserts.join('\n\n')}

DELETE FROM "food_cards"
WHERE NOT ("food_composition_id" = ANY(${arr(cards.map((c) => c.id))}));
`;
  return { sql, cards: cards.length, sha };
}
