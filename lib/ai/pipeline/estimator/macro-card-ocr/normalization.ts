
import { NutritionLabelOcrError } from '@/lib/domain/nutrition/ocr/error';
import {
  isPercentageToken,
  normalizeUnitToken,
  parsePrintedNumber,
} from '@/lib/domain/nutrition/ocr/printed-units';
import {
  macroCardScanSchema,
  type NutritionValues,
  type OcrConfidence,
  type ParsedNutritionLabel,
} from '@/lib/domain/nutrition/ocr/schema';
import type { RawCardAmount, RawMacroCardOcr } from './raw-schema';

export function normalizeCardAmount(
  raw: RawCardAmount | undefined,
  kind: 'calories' | 'macro'
): number | null {
  if (!raw || isPercentageToken(raw.value, raw.unit)) return null;
  const value = parsePrintedNumber(raw.value);
  if (value === null) return null;
  const unit = normalizeUnitToken(raw.unit).split('/')[0];

  if (kind === 'calories') {
    if (!unit || ['kcal', 'cal', 'calorie', 'calories'].includes(unit)) {
      return value;
    }
    if (['kj', 'kilojoule', 'kilojoules'].includes(unit)) {
      return value / 4.184;
    }
    return null;
  }

  if (!unit || ['g', 'gram', 'grams'].includes(unit)) {
    return value;
  }
  if (['mg', 'milligram', 'milligrams'].includes(unit)) {
    return value * 0.001;
  }
  return null;
}

function hasMaterialMacroDisagreement(values: NutritionValues): boolean {
  const { calories, proteinGrams, carbsGrams, fatGrams } = values;
  if (
    calories === null ||
    proteinGrams === null ||
    carbsGrams === null ||
    fatGrams === null
  ) {
    return false;
  }

  const macroCalories = proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9;
  const tolerance = Math.max(50, Math.max(calories, macroCalories) * 0.25);
  return Math.abs(calories - macroCalories) > tolerance;
}

export function normalizeMacroCardOcr(
  raw: RawMacroCardOcr
): ParsedNutritionLabel {
  if (!raw.cardDetected) {
    throw new NutritionLabelOcrError('no_label_detected');
  }

  const evidence = (raw.evidence?.trim() ?? '').slice(0, 500);
  if (!evidence) {
    throw new NutritionLabelOcrError('no_label_detected');
  }

  const calories = normalizeCardAmount(raw.calories, 'calories');
  const proteinGrams = normalizeCardAmount(raw.proteinGrams, 'macro');
  const carbsGrams = normalizeCardAmount(raw.carbsGrams, 'macro');
  const fatGrams = normalizeCardAmount(raw.fatGrams, 'macro');
  const fiberGrams = normalizeCardAmount(raw.fiberGrams ?? null, 'macro');

  const hasCalories = calories !== null;
  const hasAllMacros =
    proteinGrams !== null && carbsGrams !== null && fatGrams !== null;
  if (!hasCalories && !hasAllMacros) {
    throw new NutritionLabelOcrError('no_label_detected');
  }

  const effectiveCalories =
    calories ??
    (hasAllMacros
      ? Math.round(proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9)
      : null);

  const perServing: NutritionValues = {
    calories: effectiveCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
    sodiumMg: null,
    calciumMg: null,
    ironMg: null,
    magnesiumMg: null,
    phosphorusMg: null,
    potassiumMg: null,
    zincMg: null,
    copperMcg: null,
    manganeseMg: null,
    betaCaroteneMcg: null,
    vitaminAMcg: null,
    vitaminCMg: null,
    vitaminDMcg: null,
    vitaminEMg: null,
    vitaminKMcg: null,
    vitaminB1Mg: null,
    vitaminB2Mg: null,
    vitaminPpMg: null,
    vitaminB5Mg: null,
    vitaminB6Mg: null,
    vitaminB9Mcg: null,
    vitaminB12Mcg: null,
    vitaminHMcg: null,
  };

  const confidence: OcrConfidence = hasMaterialMacroDisagreement(perServing)
    ? 'low'
    : (raw.confidence ?? 'low');

  const servingSizeDesc =
    raw.servingSizeDescription?.trim().slice(0, 200) || null;
  const servingMatch = servingSizeDesc?.match(
    /([1-9]\d{0,2}(?:[\s\u00a0',.]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)\s*(g|ml)\b/i
  );
  const servingGramsValue = servingMatch
    ? parsePrintedNumber(servingMatch[1])
    : null;
  const servingSize =
    servingMatch && servingGramsValue && servingGramsValue > 0
      ? {
          value: servingGramsValue,
          unit:
            servingMatch[2].toLowerCase() === 'ml'
              ? ('ml' as const)
              : ('g' as const),
        }
      : null;

  const candidate = {
    basis: 'per_serving' as const,
    productName: raw.itemName?.trim().slice(0, 200) || null,
    labelEvidence: evidence,
    servingSize,
    servingSizeDescription: servingSizeDesc,
    servingsPerContainer: null,
    confidence,
    perServing,
  };

  const parsed = macroCardScanSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new NutritionLabelOcrError('no_label_detected');
  }
  return parsed.data;
}
