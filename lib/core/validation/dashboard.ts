/** Request schemas for the dashboard's heatmap. */
import { z } from 'zod';

/** The longest trailing heatmap span: 53 week columns. */
export const MAX_HEATMAP_DAYS = 371;

/** `'<N>d'`, the last N days ending today, 1..[MAX_HEATMAP_DAYS]. */
export const dayRangeSchema = z
  .templateLiteral([z.number().int(), 'd'])
  .refine((range) => {
    const days = Number.parseInt(range, 10);
    return days >= 1 && days <= MAX_HEATMAP_DAYS;
  }, `A day range must be 1 to ${MAX_HEATMAP_DAYS} days.`);

/** `'year'` (the calendar year) or a day range. */
export const heatmapRangeSchema = z.union([z.literal('year'), dayRangeSchema]);
