import { normalizeNutritionLabelOcr } from '@/lib/ai/pipeline/estimator/label-ocr/normalization';
import type {
  RawNutritionLabelOcr,
  RawNutritionValues,
} from '@/lib/ai/pipeline/estimator/label-ocr/raw-schema';
import { normalizeMacroCardOcr } from '@/lib/ai/pipeline/estimator/macro-card-ocr/normalization';
import { rawMacroCardOcrSchema } from '@/lib/ai/pipeline/estimator/macro-card-ocr/raw-schema';
import { NutritionLabelOcrError } from '@/lib/domain/nutrition/ocr/error';
import {
  normalizeAmount,
  normalizeMeasure,
} from '@/lib/domain/nutrition/ocr/printed-units';
import {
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
  const saltMg = normalizeAmount(salt, 'sodiumMg');
  return saltMg === null
    ? null
    : { value: String(Math.round(saltMg / SALT_PER_SODIUM)), unit: 'mg' };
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
  if (present.length < 2) return columns;
  for (const name of present) {
    const column = columns[name];
    const core = CORE_NUTRIENTS.filter((key) => column?.[key]).length;
    if (core < 2) delete columns[name];
  }
  return columns;
}

function hasCore(values: NutritionValues): boolean {
  return (
    values.calories !== null ||
    (values.proteinGrams !== null &&
      values.carbsGrams !== null &&
      values.fatGrams !== null)
  );
}

function hasCoreColumn(label: ParsedNutritionLabel): boolean {
  return [
    'per100g' in label ? label.per100g : null,
    'per100ml' in label ? label.per100ml : null,
    'perServing' in label ? label.perServing : null,
    'perContainer' in label ? label.perContainer : null,
  ].some((column) => column !== null && hasCore(column));
}

function per100Unit(raw: RawNutritionPhoto): 'g' | 'ml' {
  if (raw.basis.startsWith('per_100ml')) return 'ml';
  if (raw.basis.startsWith('per_100g')) return 'g';
  const printedUnit = normalizeMeasure({
    value: raw.netContentValue || raw.servingSizeValue,
    unit: raw.netContentUnit || raw.servingSizeUnit,
  })?.unit;
  return printedUnit ?? 'g';
}

function measure(value: string, unit: string) {
  return value.trim() ? { value, unit } : null;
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
  if (per_100) {
    return {
      ...metadata,
      basis: unit === 'ml' ? 'per_100ml' : 'per_100g',
      ...per100(per_100),
    } as RawNutritionLabelOcr;
  }
  if (per_serving) {
    return { ...metadata, basis: 'per_serving', perServing: per_serving };
  }
  if (per_container) {
    return {
      ...metadata,
      basis: 'per_container',
      netContent: measure(raw.netContentValue, raw.netContentUnit),
      perContainer: per_container,
    };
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

function readMenuCard(raw: RawNutritionPhoto): ParsedNutritionLabel {
  const { per_100, per_serving, per_container } = printedColumns(raw);
  const column = per_serving ?? per_container ?? null;
  if (per_100 && !column) {
    const table = readTable(raw, 'menu');
    if (table && hasCoreColumn(table)) return table;
    throw new NutritionLabelOcrError('no_label_detected');
  }
  const card = rawMacroCardOcrSchema.parse({
    cardDetected: column !== null,
    itemName: raw.productName || null,
    servingSizeDescription: raw.servingSizeDescription || null,
    evidence: raw.evidence || null,
    calories: column?.calories ?? null,
    proteinGrams: column?.proteinGrams ?? null,
    carbsGrams: column?.carbsGrams ?? null,
    fatGrams: column?.fatGrams ?? null,
    fiberGrams: column?.fiberGrams ?? null,
    confidence: raw.confidence,
  });
  return { ...normalizeMacroCardOcr(card), origin: 'menu' };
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
  const productName = raw.productName.trim().slice(0, 200) || null;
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
  const estimateOrThrow = (partial: ParsedNutritionLabel | null = null) => {
    const estimate = allowEstimate ? estimateFrom(raw) : null;
    const result = estimate ?? partial;
    if (!result) throw new NutritionLabelOcrError('no_label_detected');
    return result;
  };
  switch (raw.photoKind) {
    case 'none':
      throw new NutritionLabelOcrError('no_label_detected');
    case 'menu_card':
      return readMenuCard(raw);
    case 'product_no_table':
      return estimateOrThrow();
    case 'nutrition_table': {
      const table = readTable(raw, 'label');
      if (table && hasCoreColumn(table)) return table;
      return estimateOrThrow(table);
    }
  }
}
