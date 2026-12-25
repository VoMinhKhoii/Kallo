import type { V2MatchCandidate } from '@/lib/ai/matching/candidate';
import type { PartEstimate } from './shape';

export type ChosenRow =
  | { tier: 1 | 2; row: V2MatchCandidate }
  | { tier: 3; row: null };

export const MACROS = [
  ['kcal', 'caloriesKcal'],
  ['p', 'proteinG'],
  ['c', 'carbohydrateG'],
  ['f', 'fatG'],
] as const;

export function rowNumbers(row: V2MatchCandidate, grams: number) {
  const n = row.nutrition;
  if (
    n?.caloriesKcal == null ||
    n.proteinG == null ||
    n.carbohydrateG == null ||
    n.fatG == null
  )
    return null;
  return {
    kcal: (n.caloriesKcal * grams) / 100,
    p: (n.proteinG * grams) / 100,
    c: (n.carbohydrateG * grams) / 100,
    f: (n.fatG * grams) / 100,
  };
}

export function withinBand(
  a: number,
  ref: number,
  band: number,
  slack: number
): boolean {
  return (
    Math.abs(a - ref) <= slack ||
    (a > 0 && ref > 0 && a / ref >= 1 / band && a / ref <= band)
  );
}

export function chooseRow(
  part: PartEstimate,
  accepted: V2MatchCandidate[]
): ChosenRow {
  if (accepted.length === 0) return { tier: 3, row: null };
  const band = part.adjusted ? 1.15 : 1.5;
  const slack = part.adjusted ? 2 : 3;
  const priced = accepted.map((row) => {
    const numbers = rowNumbers(row, part.grams);
    if (!numbers) return { row, fits: false, distance: Infinity };
    const fits = MACROS.every(([field]) =>
      withinBand(
        numbers[field],
        part[field],
        band,
        field === 'kcal' ? 10 : slack
      )
    );
    const distance = MACROS.reduce(
      (sum, [field]) =>
        sum +
        Math.abs(numbers[field] - part[field]) *
          (field === 'kcal' ? 1 : field === 'f' ? 9 : 4),
      0
    );
    return { row, fits, distance };
  });
  const qualified = priced.filter((option) => option.fits);
  const nearest = (qualified.length ? qualified : priced).sort(
    (a, b) => a.distance - b.distance
  )[0];
  return { tier: qualified.length ? 1 : 2, row: nearest.row };
}
