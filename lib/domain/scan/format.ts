import {
  formatServingValue,
  servingPluralCount,
} from '@/lib/domain/meals/serving-ladder';
import type { OcrQuantityUnit } from '@/lib/domain/nutrition/ocr/schema';

/** One decimal at most, the ".0" dropped; null reads "—" (unknown, never 0). */
export function formatFigure(value: number | null): string {
  if (value === null) return '—';
  return String(Math.round(value * 10) / 10);
}

/**
 * A nutrient's figure: one decimal, but two below 1, so a trace never reads
 * as 0 (0 means the food has none). Below 0.01 it reads "<0.01".
 */
export function formatNutrient(value: number): string {
  if (value === 0 || value >= 1) return formatFigure(value);
  const hundredths = Math.round(value * 100) / 100;
  return hundredths === 0 ? '<0.01' : String(hundredths);
}

/** Compact logged amount for `rawInput` titles on staged barcode/label meals,
 *  so `1/3` serving or `33.3333...ml` never prints raw float tails. */
export function formatRawLoggedAmount(
  amount: number,
  unit: OcrQuantityUnit
): string {
  if (unit === 'serving') {
    const word = servingPluralCount(amount) === 1 ? 'serving' : 'servings';
    return `${formatServingValue(amount, 'en')} ${word}`;
  }
  return `${Math.round(amount * 100) / 100}${unit}`;
}
