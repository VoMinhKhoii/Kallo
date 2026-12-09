import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/analyze-meal';
import {
  buildPipelineRunRow,
  writePipelineRun,
} from '@/lib/ai/pipeline/telemetry/run-telemetry';
import type { PipelineResult } from '@/lib/ai/types/result';
import type { UserContext } from '@/lib/ai/types/user-context';
import { safeError } from '@/lib/core/errors/safe-error';
import {
  IDENTITY_MODEL,
  type IdentityFailure,
} from './identity/identity-check';

const PROMPT_PROFILE_FIELDS = [
  'countryOfOrigin',
  'countryOfResidence',
  'cookingHabits',
] as const;

export function recordSingleCallRun(args: {
  trace: AnalyzeMealTraceContext | undefined;
  userContext: UserContext;
  model: string;
  result: PipelineResult;
  totalMs: number;
  providerRetries: number;
  languageRetries: number;
  withoutVectorSearch: number;
  identityFailures: IdentityFailure[];
}): void {
  const parts = args.result.mealItems.flatMap((item) => item.ingredients);
  const matched = parts.filter((part) => part.foodCompositionId).length;
  console.info(
    `[single-call] ${args.result.mealItems.length} dishes, ${parts.length} parts, ${matched} with a row, ${args.totalMs} ms`
  );
  if (args.identityFailures.length > 0) {
    console.warn(
      `[single-call] identity check failed on ${args.identityFailures.length} part(s): ${args.identityFailures[0].error}`
    );
  }
  const { trace } = args;
  if (!trace) return;
  try {
    const row = buildPipelineRunRow({
      userId: trace.userId,
      requestId: trace.requestId,
      pipelineVersion: 'single',
      modelCall1: args.model,
      modelCall2: IDENTITY_MODEL,
      timings: { total: args.totalMs },
      counts: {
        ingredient: parts.length,
        matched,
        unmatched: parts.length - matched,
      },
      anomalyTypes: [
        'single_call_run',
        ...(args.withoutVectorSearch > 0
          ? ['matching_without_vector_search']
          : []),
        ...(args.identityFailures.length > 0 ? ['identity_check_failed'] : []),
      ],
      ambiguityFlagCounts: {},
      rrf: {
        rrfSampled: false,
        rrfDisagreementCount: null,
        rrfIngredientsObserved: null,
        rrfMeasurementLatencyMs: null,
      },
      counters: {
        preMatchAliasHits: 0,
        cookedToRawFactorFires: 0,
        densityEnvelopeFires: 0,
        macroInconsistentFires: 0,
        dbStateUnknownFires: 0,
        retryStep2Count: 0,
      },
      escalated: false,
      cacheHitL4: false,
      retryCount: args.providerRetries,
      languageGuardMisfire: args.languageRetries > 0,
      languageRetryCount: args.languageRetries,
      aliasFallbackFired: false,
      promptPersonalizationFields: PROMPT_PROFILE_FIELDS.filter(
        (field) => args.userContext[field]
      ),
    });
    writePipelineRun(trace.db, row).catch((err) => {
      console.error(
        '[single-call] failed to write the run row',
        safeError(err)
      );
    });
  } catch (err) {
    console.error('[single-call] failed to build the run row', safeError(err));
  }
}
