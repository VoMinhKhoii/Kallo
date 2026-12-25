/**
 * Contract for the weight REST surface (`/api/v1/weight/*`).
 *
 * Imported by both the web hooks and the mobile (React Native) client, so this
 * file must stay free of server-only / db / supabase imports. Schemas depend
 * only on `zod` and the pure `@/lib/core/validation/*` validators; the response type
 * is re-exported from the pure `@/lib/core/types/weight` module.
 */
import { z } from 'zod';
import { dayRangeSchema } from '@/lib/core/validation/dashboard';
import { timezoneOffsetSchema } from '@/lib/core/validation/primitives';

/** Body schema for `POST /api/v1/weight` (re-export of the shared validator). */
export { weightLogSchema } from '@/lib/core/validation/weight';

export const weightSummaryQuerySchema = z.object({
  range: dayRangeSchema,
  timezoneOffset: timezoneOffsetSchema,
});

export type { WeightSummaryData } from '@/lib/core/types/weight';
