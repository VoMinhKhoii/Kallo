const SNAP = 1e6;

function snap(value: number): number {
  return Math.round(value * SNAP) / SNAP;
}

export function roundToTotal(
  values: readonly (number | null)[],
  total: number | null
): (number | null)[] {
  const plain = values.map((v) => (v == null ? null : Math.round(v)));
  if (total == null) return plain;
  const snapped = values.map((v) => (v == null ? null : snap(v)));
  const floors = snapped.map((v) => (v == null ? null : Math.floor(v)));
  const known = floors.flatMap((f, i) => (f == null ? [] : [i]));
  const floorSum = known.reduce((sum, i) => sum + (floors[i] ?? 0), 0);
  const missing = Math.round(total) - floorSum;
  if (missing < 0 || missing > known.length) return plain;
  const fraction = (i: number) => snap((snapped[i] ?? 0) - (floors[i] ?? 0));
  const bumped = new Set(
    [...known]
      .sort((a, b) => fraction(b) - fraction(a) || a - b)
      .slice(0, missing)
  );
  return floors.map((f, i) => (f == null ? null : f + (bumped.has(i) ? 1 : 0)));
}

type Figures<K extends string> = { [P in K]: number | null };

export function roundRowsToTotal<K extends string, T extends Figures<K>>(
  rows: readonly T[],
  total: Figures<K>,
  keys: readonly K[]
): T[] {
  const out = rows.map((row) => ({ ...row }));
  for (const key of keys) {
    const rounded = roundToTotal(
      rows.map((row) => row[key]),
      total[key]
    );
    rounded.forEach((value, i) => {
      out[i][key] = value as T[K];
    });
  }
  return out;
}

export const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat'] as const;

export const NUTRITION_ROW_KEYS = [
  'caloriesKcal',
  'proteinG',
  'carbohydrateG',
  'fatG',
] as const;

export function displayedDayTotals(
  meals: readonly { nutrition: Figures<(typeof NUTRITION_ROW_KEYS)[number]> }[]
) {
  const total = (key: (typeof NUTRITION_ROW_KEYS)[number]) =>
    sumOfRounded(meals.map((meal) => meal.nutrition[key])) ?? 0;
  return {
    calories: total('caloriesKcal'),
    protein: total('proteinG'),
    carbs: total('carbohydrateG'),
    fat: total('fatG'),
  };
}

export function sumOfRounded(
  values: readonly (number | null)[]
): number | null {
  const known = values.filter((value): value is number => value != null);
  if (known.length === 0) return null;
  return known.reduce((sum, value) => sum + Math.round(value), 0);
}
