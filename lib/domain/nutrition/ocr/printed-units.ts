/**
 * Printed OCR token → app unit. The deterministic conversion boundary.
 *
 * Everything here takes untrusted transcribed strings ("1.234,5", "% DV",
 * "840 kJ", "1000 IU") and returns either a number in the app's canonical unit
 * for that nutrient or `null`. Pure domain utility, zero LLM or schema dependencies.
 */

import type { NutritionValues } from './schema';

export interface RawAmountToken {
  value: string;
  unit: string;
}

export interface RawMeasureToken {
  value: string;
  unit: string;
}

const GRAM_NUTRIENTS = new Set<keyof NutritionValues>([
  'proteinGrams',
  'carbsGrams',
  'fatGrams',
  'fiberGrams',
]);

const MICROGRAM_NUTRIENTS = new Set<keyof NutritionValues>([
  'copperMcg',
  'betaCaroteneMcg',
  'vitaminAMcg',
  'vitaminDMcg',
  'vitaminKMcg',
  'vitaminB9Mcg',
  'vitaminB12Mcg',
  'vitaminHMcg',
]);

export function parsePrintedNumber(
  token: string,
  grouping = true
): number | null {
  const compact = token
    .trim()
    .replace(/[\s\u00a0']/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/^(?:<=?|≤|‹)/, '');
  if (!compact || compact.includes('%') || !/^[+-]?[\d.,]+$/.test(compact)) {
    return null;
  }

  const lastComma = compact.lastIndexOf(',');
  const lastDot = compact.lastIndexOf('.');
  let normalized = compact;
  if (lastComma >= 0 && lastDot >= 0) {
    // Both present: rightmost is decimal separator, other groups thousands.
    const decimalSeparator = lastComma > lastDot ? ',' : '.';
    const groupingSeparator = decimalSeparator === ',' ? /\./g : /,/g;
    normalized = compact.replace(groupingSeparator, '');
    normalized = normalized.replace(decimalSeparator, '.');
  } else if (lastComma >= 0 || lastDot >= 0) {
    // Only one separator: 3 digits after separator indicates thousands,
    // except leading-zero fractions like "0.125" / "0,125".
    const separator = lastComma >= 0 ? ',' : '.';
    const escaped = separator === ',' ? ',' : '\\.';
    const grouped = new RegExp(`^[+-]?[1-9]\\d{0,2}(?:${escaped}\\d{3})+$`);
    normalized =
      grouping && grouped.test(compact)
        ? compact.replaceAll(separator, '')
        : compact.replace(separator, '.');
  }

  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

const LOCAL_UNIT_TOKENS: Record<string, string> = {
  г: 'g',
  гр: 'g',
  грам: 'g',
  грамм: 'g',
  мг: 'mg',
  мкг: 'mcg',
  ккал: 'kcal',
  кал: 'kcal',
  кдж: 'kj',
  мл: 'ml',
  ก: 'g',
  กรัม: 'g',
  มก: 'mg',
  มิลลิกรัม: 'mg',
  ไมโครกรัม: 'mcg',
  กิโลแคลอรี: 'kcal',
  กิโลแคลอรี่: 'kcal',
  แคลอรี: 'kcal',
  แคลอรี่: 'kcal',
  กิโลจูล: 'kj',
  克: 'g',
  公克: 'g',
  毫克: 'mg',
  微克: 'mcg',
  千卡: 'kcal',
  大卡: 'kcal',
  卡路里: 'kcal',
  千焦: 'kj',
  千焦耳: 'kj',
  毫升: 'ml',
  グラム: 'g',
  ミリグラム: 'mg',
  キロカロリー: 'kcal',
  그램: 'g',
  밀리그램: 'mg',
  킬로칼로리: 'kcal',
  칼로리: 'kcal',
  غ: 'g',
  غم: 'g',
  جم: 'g',
  جرام: 'g',
  غرام: 'g',
  ملغ: 'mg',
  مجم: 'mg',
  ملجم: 'mg',
  uغ: 'mcg',
  سعرة: 'kcal',
  سعرةحرارية: 'kcal',
  سعرحراري: 'kcal',
  كيلوكالوري: 'kcal',
  كيلوجول: 'kj',
  مل: 'ml',
  גרם: 'g',
  'מ"ג': 'mg',
  קלוריות: 'kcal',
  kkal: 'kcal',
  kalori: 'kcal',
};

export function normalizeUnitToken(token: string): string {
  const latin = token
    .trim()
    .toLowerCase()
    .replace(/[µμ]/g, 'u')
    .replace(/[.\s]/g, '');
  return LOCAL_UNIT_TOKENS[latin] ?? latin;
}

export function isPercentageToken(value: string, unit: string): boolean {
  const token = `${value} ${unit}`.toLowerCase();
  return (
    token.includes('%') ||
    /\b(?:dv|ri|nrv)\b/.test(token) ||
    token.includes('dailyvalue') ||
    token.includes('referenceintake')
  );
}

function convertMass(
  value: number,
  sourceUnit: string,
  targetUnit: 'g' | 'mg' | 'mcg'
): number | null {
  const sourceInGrams: Record<string, number> = {
    g: 1,
    gram: 1,
    grams: 1,
    mg: 0.001,
    milligram: 0.001,
    milligrams: 0.001,
    mcg: 0.000001,
    ug: 0.000001,
    microgram: 0.000001,
    micrograms: 0.000001,
  };
  const targetInGrams = { g: 1, mg: 0.001, mcg: 0.000001 };
  const factor = sourceInGrams[sourceUnit];
  return factor === undefined
    ? null
    : (value * factor) / targetInGrams[targetUnit];
}

export function printedGrams(raw: RawAmountToken): number | null {
  if (isPercentageToken(raw.value, raw.unit)) return null;
  const unit = normalizeUnitToken(raw.unit).split('/')[0];
  const bare = ['', 'g', 'gram', 'grams'].includes(unit);
  const value = parsePrintedNumber(raw.value, !bare);
  return value === null || bare ? value : convertMass(value, unit, 'g');
}

export function normalizeAmount(
  raw: RawAmountToken | null | undefined,
  nutrient: keyof NutritionValues
): number | null {
  if (!raw || isPercentageToken(raw.value, raw.unit)) return null;
  if (GRAM_NUTRIENTS.has(nutrient)) return printedGrams(raw);
  const value = parsePrintedNumber(raw.value);
  if (value === null) return null;
  const unit = normalizeUnitToken(raw.unit).split('/')[0];

  if (nutrient === 'calories') {
    if (['', 'kcal', 'cal', 'calorie', 'calories'].includes(unit)) {
      return value;
    }
    if (['kj', 'kilojoule', 'kilojoules'].includes(unit)) {
      return value / 4.184;
    }
    return null;
  }

  if (unit === 'iu') {
    if (nutrient === 'vitaminAMcg') return value * 0.3;
    if (nutrient === 'vitaminDMcg') return value * 0.025;
    return null;
  }

  return convertMass(
    value,
    unit,
    MICROGRAM_NUTRIENTS.has(nutrient) ? 'mcg' : 'mg'
  );
}

export function parsePositiveNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = parsePrintedNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

const MEASURE_UNITS: Record<string, { unit: 'g' | 'ml'; times: number }> = {
  g: { unit: 'g', times: 1 },
  gr: { unit: 'g', times: 1 },
  gram: { unit: 'g', times: 1 },
  grams: { unit: 'g', times: 1 },
  kg: { unit: 'g', times: 1000 },
  ml: { unit: 'ml', times: 1 },
  cl: { unit: 'ml', times: 10 },
  dl: { unit: 'ml', times: 100 },
  l: { unit: 'ml', times: 1000 },
};

export function normalizeMeasure(raw: RawMeasureToken | null | undefined) {
  if (!raw) return null;
  const measure = MEASURE_UNITS[normalizeUnitToken(raw.unit)];
  if (!measure) return null;
  const value = parsePrintedNumber(raw.value, measure.times === 1);
  if (!value) return null;
  return { value: value * measure.times, unit: measure.unit };
}
