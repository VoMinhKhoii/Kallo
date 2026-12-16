/**
 * A typed meal's precise analysis as the app shows it: the pipeline, with the
 * plain read run beside it, and the result held near that read
 * (`plain-read/hold.ts`). No streaming framing, relog picks or persistence:
 * the app's precise branch (`stream/precise-branch.ts`) adds those around this,
 * and offline callers (the SEO page capture) call this directly, so a number
 * they publish is the number the app would show for the same meal.
 */
import {
  DEFAULT_READER,
  isSingleCallPipelineEnabled,
  type MealReader,
} from '@/lib/ai/pipeline/config/single-call-flag';
import {
  analyzeMealV2,
  type V2PipelineDiagnostics,
} from '@/lib/ai/pipeline/grounded/orchestrator';
import {
  type HoldOutcome,
  type HoldResult,
  type HoldSummary,
  holdToPlainRead,
} from '@/lib/ai/pipeline/plain-read/hold';
import { startPlainRead } from '@/lib/ai/pipeline/plain-read/plain-read';
import { analyzeMealSingleCall } from '@/lib/ai/pipeline/single-call/run';
import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/telemetry/trace';
import type { GeminiClient, StreamOptions } from '@/lib/ai/provider/provider';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { PipelineResponse } from '@/lib/ai/types/result';
import type { UserContext } from '@/lib/ai/types/user-context';
import type { AppDb } from '@/lib/infra/db/client';

export interface PreciseAnalysis {
  /** The pipeline's response; on success its data is already held. */
  response: PipelineResponse;
  /** The hold applied, or null when there was nothing to hold (a failed or
   *  unresolved run, or the caller hung up). */
  hold: HoldResult | null;
}

/** The hold outcomes a page may publish: the read arrived and the meal has
 *  calories (held, already within the band, or pinned by typed amounts). */
const PUBLISHABLE: ReadonlySet<HoldOutcome> = new Set([
  'held',
  'within_band',
  'typed_parts',
]);

/**
 * Whether an offline capture may publish this meal. The app ships a meal
 * unheld when its read is late or broken (`no_read`), and refuses one with no
 * calories (`no_calories`); neither is a number a page should show, so such a
 * meal is captured again.
 */
export function isPublishable(
  hold: HoldSummary | null | undefined
): hold is HoldSummary {
  return hold != null && PUBLISHABLE.has(hold.outcome);
}

export async function runPreciseAnalysis(args: {
  reader?: MealReader | null;
  rawInput: string;
  userContext: UserContext;
  db: AppDb;
  gemini: GeminiClient;
  /** A hang-up cancels the read at once and skips the hold. */
  signal: AbortSignal;
  onEvent?: (event: StreamEvent) => void;
  traceContext?: AnalyzeMealTraceContext;
  onPlainReadAttemptComplete?: StreamOptions['onAttemptComplete'];
  onDiagnostics?: (diagnostics: V2PipelineDiagnostics) => void;
}): Promise<PreciseAnalysis> {
  const reader =
    args.reader === undefined
      ? isSingleCallPipelineEnabled()
        ? DEFAULT_READER
        : null
      : args.reader;
  if (reader) {
    return runSingleCall(args, reader);
  }
  const plainRead = startPlainRead({
    gemini: args.gemini,
    mealText: args.rawInput,
    profile: args.userContext,
    signal: args.signal,
    onAttemptComplete: args.onPlainReadAttemptComplete,
  });
  // Every exit below, early or not, ends the read.
  try {
    const response = await analyzeMealV2(
      args.rawInput,
      args.userContext,
      args.db,
      args.gemini,
      args.onEvent,
      { traceContext: args.traceContext, onDiagnostics: args.onDiagnostics }
    );
    if (args.signal.aborted || !response.success || response.unresolved) {
      return { response, hold: null };
    }
    const read = await plainRead.settle();
    // A hang-up while the read settled is not a missed read.
    if (args.signal.aborted) return { response, hold: null };
    const hold = holdToPlainRead(response.data, { read });
    return { response: { ...response, data: hold.result }, hold };
  } finally {
    plainRead.abort();
  }
}

async function runSingleCall(
  args: {
    rawInput: string;
    userContext: UserContext;
    db: AppDb;
    gemini: GeminiClient;
    signal: AbortSignal;
    onEvent?: (event: StreamEvent) => void;
    traceContext?: AnalyzeMealTraceContext;
    onDiagnostics?: (diagnostics: V2PipelineDiagnostics) => void;
  },
  reader: MealReader
): Promise<PreciseAnalysis> {
  const response = await analyzeMealSingleCall(
    args.rawInput,
    args.userContext,
    args.db,
    args.gemini,
    args.onEvent,
    {
      traceContext: args.traceContext,
      reader,
      signal: args.signal,
      onDiagnostics: args.onDiagnostics,
    }
  );
  if (args.signal.aborted || !response.success) {
    return { response, hold: null };
  }
  const kcal = response.data.displayedNutrition.caloriesKcal;
  return {
    response,
    hold: {
      result: response.data,
      outcome: kcal != null && kcal > 0 ? 'within_band' : 'no_calories',
      appKcal: kcal,
      readKcal: kcal,
      factor: 1,
      gramsFactor: 1,
    },
  };
}
