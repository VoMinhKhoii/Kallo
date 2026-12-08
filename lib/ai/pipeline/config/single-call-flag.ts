import { readBooleanEnv } from './feature-flags';

export const SINGLE_CALL_PIPELINE_ENABLED_ENV = 'SINGLE_CALL_PIPELINE_ENABLED';

export function isSingleCallPipelineEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return readBooleanEnv(SINGLE_CALL_PIPELINE_ENABLED_ENV, true, env);
}
