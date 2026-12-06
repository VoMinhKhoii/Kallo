import type {
  IngredientV2MatchResult,
  V2MatchCandidate,
} from '@/lib/ai/matching/candidate';
import type { DishEstimate } from './shape';

export type ChosenRow = V2MatchCandidate | null;

const ENERGY_BAND = 1.5;
const NEAR_ZERO_KCAL = 10;
const NEAR_ZERO_ROW_KCAL = 25;

export function rowKcal(row: V2MatchCandidate, grams: number): number | null {
  const per100g = row.nutrition?.caloriesKcal;
  return per100g == null ? null : (per100g * grams) / 100;
}

export function energyFits(rowTotal: number, modelKcal: number): boolean {
  if (modelKcal < NEAR_ZERO_KCAL) return rowTotal < NEAR_ZERO_ROW_KCAL;
  const ratio = rowTotal / modelKcal;
  return ratio >= 1 / ENERGY_BAND && ratio <= ENERGY_BAND;
}

function priced(candidates: V2MatchCandidate[], grams: number) {
  return candidates.flatMap((row) => {
    const kcal = rowKcal(row, grams);
    return kcal === null ? [] : [{ row, kcal }];
  });
}

function chooseSingle(
  candidates: V2MatchCandidate[],
  estimate: DishEstimate
): ChosenRow[] {
  const fit = priced(candidates, estimate.grams).find(({ kcal }) =>
    energyFits(kcal, estimate.kcal)
  );
  return [fit?.row ?? null];
}

function chooseParts(
  candidates: V2MatchCandidate[][],
  estimate: DishEstimate
): ChosenRow[] {
  const grams = estimate.partGrams;
  const dishGrams = grams.reduce((total, g) => total + g, 0) || 1;
  const density = (at: number) => (estimate.kcal * grams[at]) / dishGrams;
  const options = candidates.map((rows, at) => priced(rows, grams[at]));
  const first = options.map((rows) => rows[0] ?? null);
  const total = (kcals: number[]) => kcals.reduce((sum, k) => sum + k, 0);
  const firstKcals = first.map((option, at) => option?.kcal ?? density(at));
  const base = total(firstKcals);
  if (energyFits(base, estimate.kcal)) return first.map((o) => o?.row ?? null);

  let swap: { part: number; rank: number } | null = null;
  options.forEach((rows, part) => {
    rows.slice(1).forEach((option, offset) => {
      const rank = offset + 1;
      const moved = base - firstKcals[part] + option.kcal;
      if (energyFits(moved, estimate.kcal) && (!swap || rank < swap.rank))
        swap = { part, rank };
    });
  });
  if (swap) {
    const { part, rank } = swap as { part: number; rank: number };
    return first.map((o, at) =>
      at === part ? options[part][rank].row : (o?.row ?? null)
    );
  }

  let dropped: { part: number; distance: number } | null = null;
  first.forEach((option, part) => {
    if (!option) return;
    const without = base - option.kcal + density(part);
    if (!energyFits(without, estimate.kcal)) return;
    const distance = Math.abs(Math.log(without / estimate.kcal));
    if (!dropped || distance < dropped.distance) dropped = { part, distance };
  });
  if (dropped) {
    const { part } = dropped as { part: number };
    return first.map((o, at) => (at === part ? null : (o?.row ?? null)));
  }
  return first.map(() => null);
}

export function chooseRows(
  dishPartCounts: number[],
  matches: IngredientV2MatchResult[],
  estimates: DishEstimate[]
): ChosenRow[] {
  let flat = 0;
  return dishPartCounts.flatMap((count, dish) => {
    const candidates = matches
      .slice(flat, flat + count)
      .map((match) => match.candidates);
    flat += count;
    return count === 1
      ? chooseSingle(candidates[0] ?? [], estimates[dish])
      : chooseParts(candidates, estimates[dish]);
  });
}
