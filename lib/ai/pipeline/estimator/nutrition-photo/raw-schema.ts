import { z } from 'zod';
import { OCR_NUTRIENT_KEYS } from '@/lib/domain/nutrition/ocr/schema';

export const PHOTO_KINDS = [
  'nutrition_table',
  'menu_card',
  'product_no_table',
  'none',
] as const;

export const PHOTO_BASES = [
  'per_100g',
  'per_100ml',
  'per_serving',
  'per_container',
  'per_100g_and_serving',
  'per_100ml_and_serving',
  'none',
] as const;

export const PHOTO_COLUMNS = [
  'per_100',
  'per_serving',
  'per_container',
] as const;

export const PHOTO_NUTRIENTS = [...OCR_NUTRIENT_KEYS, 'saltGrams'] as const;

export const rawNutritionPhotoSchema = z
  .object({
    photoKind: z.enum(PHOTO_KINDS),
    productName: z.string(),
    evidence: z.string(),
    basis: z.enum(PHOTO_BASES),
    servingSizeValue: z.string(),
    servingSizeUnit: z.string(),
    servingSizeDescription: z.string(),
    servingsPerContainer: z.string(),
    netContentValue: z.string(),
    netContentUnit: z.string(),
    values: z.array(
      z
        .object({
          column: z.enum(PHOTO_COLUMNS),
          nutrient: z.enum(PHOTO_NUTRIENTS),
          value: z.string(),
          unit: z.string(),
        })
        .strict()
    ),
    estimate: z
      .object({
        basis: z.enum(['per_100ml', 'per_100g', 'none']),
        calories: z.number(),
        proteinGrams: z.number(),
        carbsGrams: z.number(),
        fatGrams: z.number(),
      })
      .strict(),
    confidence: z.enum(['high', 'medium', 'low']),
  })
  .strict();

export type RawNutritionPhoto = z.infer<typeof rawNutritionPhotoSchema>;
