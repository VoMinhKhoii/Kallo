import {
  divideColumn,
  hasMaterialMacroDisagreement,
  normalizeNutritionColumn,
  normalizeNutritionLabelOcr,
} from '@/lib/ai/pipeline/estimator/label-ocr/normalization';
import type {
  RawNutritionLabelOcr,
  RawNutritionValues,
} from '@/lib/ai/pipeline/estimator/label-ocr/raw-schema';
import { NutritionLabelOcrError } from '@/lib/domain/nutrition/ocr/error';
import {
  normalizeMeasure,
  parsePositiveNumber,
  printedGrams,
} from '@/lib/domain/nutrition/ocr/printed-units';
import {
  macroCardScanSchema,
  type NutritionValues,
  nutritionLabelScanSchema,
  OCR_NUTRIENT_KEYS,
  type ParsedNutritionLabel,
} from '@/lib/domain/nutrition/ocr/schema';
import type { PHOTO_COLUMNS, RawNutritionPhoto } from './raw-schema';

type PhotoColumn = (typeof PHOTO_COLUMNS)[number];
type PrintedColumn = Record<
  keyof NutritionValues,
  { value: string; unit: string } | null
>;

export interface NormalizeNutritionPhotoOptions {
  allowEstimate: boolean;
}

function emptyColumn(): PrintedColumn {
  return Object.fromEntries(
    OCR_NUTRIENT_KEYS.map((key) => [key, null])
  ) as PrintedColumn;
}

const CORE_NUTRIENTS = [
  'calories',
  'proteinGrams',
  'carbsGrams',
  'fatGrams',
] as const satisfies readonly (keyof NutritionValues)[];

const SALT_PER_SODIUM = 2.5;

function sodiumFromSalt(salt: { value: string; unit: string }) {
  const grams = salt.unit.trim() ? printedGrams(salt) : null;
  if (grams === null) return null;
  const sodiumMg = (grams * 1000) / SALT_PER_SODIUM;
  return { value: sodiumMg.toFixed(1), unit: 'mg' };
}

function printedColumns(raw: RawNutritionPhoto) {
  const columns: Partial<Record<PhotoColumn, PrintedColumn>> = {};
  for (const entry of raw.values) {
    if (!entry.value.trim()) continue;
    const column = columns[entry.column] ?? emptyColumn();
    const printed = { value: entry.value, unit: entry.unit };
    if (entry.nutrient === 'saltGrams') {
      column.sodiumMg ??= sodiumFromSalt(printed);
    } else {
      column[entry.nutrient] = printed;
    }
    columns[entry.column] = column;
  }
  const present = Object.keys(columns) as PhotoColumn[];
  const core = (name: PhotoColumn) =>
    CORE_NUTRIENTS.filter((key) => columns[name]?.[key]).length;
  if (!present.some((name) => core(name) >= 2)) return columns;
  for (const name of present) if (core(name) < 2) delete columns[name];
  return columns;
}

function per100Unit(raw: RawNutritionPhoto): 'g' | 'ml' {
  if (raw.basis.startsWith('per_100ml')) return 'ml';
  if (raw.basis.startsWith('per_100g')) return 'g';
  const printedUnit = normalizeMeasure({
    value: raw.netContentValue || raw.servingSizeValue,
    unit: raw.netContentUnit || raw.servingSizeUnit,
  })?.unit;
  return printedUnit ?? (raw.estimate.basis === 'per_100ml' ? 'ml' : 'g');
}

function clip(text: string, max: number): string | null {
  return text.trim().slice(0, max) || null;
}

function measure(value: string, unit: string) {
  return value.trim() ? { value, unit } : null;
}

function servingMeasure(raw: RawNutritionPhoto) {
  const described = raw.servingSizeDescription.match(/(\d[\d.,]*)\s*(g|ml)\b/i);
  return (
    normalizeMeasure(measure(raw.servingSizeValue, raw.servingSizeUnit)) ??
    (described
      ? normalizeMeasure({ value: described[1], unit: described[2] })
      : null)
  );
}

function rawLabelFrom(raw: RawNutritionPhoto): RawNutritionLabelOcr | null {
  const { per_100, per_serving, per_container } = printedColumns(raw);
  const metadata = {
    labelDetected: true as const,
    productName: raw.productName || null,
    labelEvidence: raw.evidence || null,
    servingSize: measure(raw.servingSizeValue, raw.servingSizeUnit),
    servingSizeDescription: raw.servingSizeDescription || null,
    servingsPerContainer: raw.servingsPerContainer || null,
    confidence: raw.confidence,
  };
  const unit = per100Unit(raw);
  const per100 = (column: RawNutritionValues) =>
    unit === 'ml' ? { per100ml: column } : { per100g: column };
  if (per_100 && per_serving) {
    return {
      ...metadata,
      basis: unit === 'ml' ? 'per_100ml_and_serving' : 'per_100g_and_serving',
      ...per100(per_100),
      perServing: per_serving,
    } as RawNutritionLabelOcr;
  }
  const netContent = measure(raw.netContentValue, raw.netContentUnit);
  if (per_serving) {
    return { ...metadata, basis: 'per_serving', perServing: per_serving };
  }
  if (per_container && (!per_100 || normalizeMeasure(netContent))) {
    return {
      ...metadata,
      basis: 'per_container',
      netContent,
      perContainer: per_container,
    };
  }
  if (per_100) {
    return {
      ...metadata,
      basis: unit === 'ml' ? 'per_100ml' : 'per_100g',
      ...per100(per_100),
    } as RawNutritionLabelOcr;
  }
  return null;
}

function readTable(
  raw: RawNutritionPhoto,
  origin: 'label' | 'menu'
): ParsedNutritionLabel | null {
  const rawLabel = rawLabelFrom(raw);
  if (!rawLabel) return null;
  try {
    return { ...normalizeNutritionLabelOcr(rawLabel), origin };
  } catch (error) {
    if (error instanceof NutritionLabelOcrError) return null;
    throw error;
  }
}

function menuPack(raw: RawNutritionPhoto, pack: NutritionValues) {
  const servingsPerContainer = parsePositiveNumber(raw.servingsPerContainer);
  const servings = servingsPerContainer ?? 1;
  const net = normalizeMeasure(
    measure(raw.netContentValue, raw.netContentUnit)
  );
  return {
    perServing: divideColumn(pack, servings),
    servingSize: net && { ...net, value: net.value / servings },
    servingsPerContainer,
  };
}

function readMenuCard(raw: RawNutritionPhoto): ParsedNutritionLabel {
  const { per_100, per_serving, per_container } = printedColumns(raw);
  if (!per_serving && !per_container) {
    const table = per_100 ? readTable(raw, 'menu') : null;
    if (table) return table;
    throw new NutritionLabelOcrError('no_label_detected');
  }
  const { perServing, servingSize, servingsPerContainer } = per_serving
    ? {
        perServing: normalizeNutritionColumn(per_serving),
        servingSize: servingMeasure(raw),
        servingsPerContainer: null,
      }
    : menuPack(raw, normalizeNutritionColumn(per_container as PrintedColumn));
  const parsed = macroCardScanSchema.safeParse({
    origin: 'menu',
    basis: 'per_serving',
    productName: clip(raw.productName, 200),
    labelEvidence: clip(raw.evidence, 500),
    servingSize,
    servingSizeDescription: clip(raw.servingSizeDescription, 200),
    servingsPerContainer,
    confidence: hasMaterialMacroDisagreement(perServing)
      ? 'low'
      : raw.confidence,
    perServing,
  });
  if (!parsed.success) throw new NutritionLabelOcrError('no_label_detected');
  return parsed.data;
}

function estimateFrom(raw: RawNutritionPhoto): ParsedNutritionLabel | null {
  const { estimate } = raw;
  if (estimate.basis === 'none') return null;
  const unit = estimate.basis === 'per_100ml' ? 'ml' : 'g';
  const pack = normalizeMeasure({
    value: raw.netContentValue,
    unit: raw.netContentUnit,
  });
  const values: NutritionValues = {
    ...(Object.fromEntries(
      OCR_NUTRIENT_KEYS.map((key) => [key, null])
    ) as NutritionValues),
    calories: estimate.calories,
    proteinGrams: estimate.proteinGrams,
    carbsGrams: estimate.carbsGrams,
    fatGrams: estimate.fatGrams,
  };
  const productName = clip(raw.productName, 200);
  const parsed = nutritionLabelScanSchema.safeParse({
    origin: 'estimate',
    productName,
    labelEvidence: (raw.evidence.trim() || productName || estimate.basis).slice(
      0,
      500
    ),
    servingSize: pack?.unit === unit ? pack : null,
    servingSizeDescription: null,
    servingsPerContainer: null,
    confidence: 'low',
    ...(unit === 'ml'
      ? { basis: 'per_100ml', per100ml: values }
      : { basis: 'per_100g', per100g: values }),
  });
  return parsed.success ? parsed.data : null;
}

export function normalizeNutritionPhoto(
  raw: RawNutritionPhoto,
  { allowEstimate }: NormalizeNutritionPhotoOptions
): ParsedNutritionLabel {
  const estimateOrThrow = () => {
    const estimate = allowEstimate ? estimateFrom(raw) : null;
    if (!estimate) throw new NutritionLabelOcrError('no_label_detected');
    return estimate;
  };
  switch (raw.photoKind) {
    case 'none':
      throw new NutritionLabelOcrError('no_label_detected');
    case 'menu_card':
      return readMenuCard(raw);
    case 'product_no_table':
      return estimateOrThrow();
    case 'nutrition_table':
      return readTable(raw, 'label') ?? estimateOrThrow();
  }
}
