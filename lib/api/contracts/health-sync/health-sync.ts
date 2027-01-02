import { z } from 'zod';
import { MS_PER_DAY } from '@/lib/core/date/ms';
import { dateStringSchema } from '@/lib/core/validation/primitives';
import { weightLogSchema } from '@/lib/core/validation/weight';

const MAX_WINDOW_DAYS = 32;
const MAX_STEPS_PER_DAY = 300_000;

function fitsWindow({ from, to }: { from: string; to: string }): boolean {
  const span = Date.parse(to) - Date.parse(from);
  return span >= 0 && span <= MAX_WINDOW_DAYS * MS_PER_DAY;
}

const WINDOW_MESSAGE = `The window must run forward and cover at most ${MAX_WINDOW_DAYS} days.`;

export const healthMealsQuerySchema = z
  .object({ from: z.iso.datetime(), to: z.iso.datetime() })
  .refine(fitsWindow, WINDOW_MESSAGE);

export const healthWeightsQuerySchema = z
  .object({ from: dateStringSchema, to: dateStringSchema })
  .refine(fitsWindow, WINDOW_MESSAGE);

function oneEntryPerDay(dates: string[]): boolean {
  return new Set(dates).size === dates.length;
}

const ONE_PER_DAY_MESSAGE = 'Send at most one entry per day.';

const healthReadingIdSchema = z.string().min(1).max(64);

const weightReadingSchema = weightLogSchema.extend({
  healthReadingId: healthReadingIdSchema,
  measuredAt: z.iso.datetime(),
});

export type WeightReading = z.infer<typeof weightReadingSchema>;

export const removeWeightsSchema = z.object({
  healthReadingIds: z.array(healthReadingIdSchema).min(1).max(400),
});

export const importWeightsSchema = z.object({
  readings: z
    .array(weightReadingSchema)
    .min(1)
    .max(400)
    .refine(
      (readings) => oneEntryPerDay(readings.map((entry) => entry.loggedDate)),
      ONE_PER_DAY_MESSAGE
    ),
});

export const recordStepsSchema = z.object({
  days: z
    .array(
      z.object({
        date: dateStringSchema,
        steps: z.number().int().min(0).max(MAX_STEPS_PER_DAY),
      })
    )
    .min(1)
    .max(MAX_WINDOW_DAYS)
    .refine(
      (days) => oneEntryPerDay(days.map((entry) => entry.date)),
      ONE_PER_DAY_MESSAGE
    ),
});
