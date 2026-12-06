
import { z } from 'zod';

const rawAmountSchema = z
  .object({
    value: z.string(),
    unit: z.string(),
  })
  .strict()
  .nullable();

export const rawMacroCardOcrSchema = z
  .object({
    cardDetected: z.boolean(),
    itemName: z.string().nullable().optional(),
    servingSizeDescription: z.string().nullable().optional(),
    evidence: z.string().nullable().optional(),
    calories: rawAmountSchema.optional(),
    proteinGrams: rawAmountSchema.optional(),
    carbsGrams: rawAmountSchema.optional(),
    fatGrams: rawAmountSchema.optional(),
    fiberGrams: rawAmountSchema.optional(),
    confidence: z.enum(['high', 'medium', 'low']).nullable().optional(),
  })
  .strict();

export type RawMacroCardOcr = z.infer<typeof rawMacroCardOcrSchema>;
export type RawCardAmount = z.infer<typeof rawAmountSchema>;
