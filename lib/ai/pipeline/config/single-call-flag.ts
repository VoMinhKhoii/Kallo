import { z } from 'zod';
import { readBooleanEnv } from './feature-flags';

export const mealReaderSchema = z.strictObject({
  model: z.enum(['opus', 'sonnet', 'haiku']),
  effort: z.enum(['low', 'medium']),
  cache: z.enum(['off', '5m', '1h']),
});
export type MealReader = z.infer<typeof mealReaderSchema>;
export const DEFAULT_READER = {
  model: 'opus',
  effort: 'low',
  cache: '1h',
} as const satisfies MealReader;

export const SINGLE_CALL_PIPELINE_ENABLED_ENV = 'SINGLE_CALL_PIPELINE_ENABLED';

export function isSingleCallPipelineEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return readBooleanEnv(SINGLE_CALL_PIPELINE_ENABLED_ENV, true, env);
}
