/**
 * Stage 3 of the grounded run — Call 2, grounded estimation.
 *
 * The folder's public entry: builds the provider adapter, renders the
 * estimation prompt, wires the progressive `item_macros` emitters, and runs
 * `runCallTwo` (fast / chunked / single, see `./modes`) inside the `nutrition`
 * stage log, with the candidate selector (`./selector`) beside it. Returns the
 * estimation plus the streaming state the orchestrator needs for its
 * post-assembly flush.
 */

import type { IngredientV2MatchResult } from '@/lib/ai/matching/candidate';
import type { ModelProfile } from '@/lib/ai/pipeline/config/model-profile';
import { NUTRITION_TIMEOUT_MS } from '@/lib/ai/pipeline/config/stage-timeouts';
import type { MealDecompositionV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GroundedEstimation } from '@/lib/ai/pipeline/contracts/schemas/grounded-estimation';
import {
  createGeminiEstimator,
  renderGeminiEstimatorPrompt,
} from '@/lib/ai/pipeline/estimator/gemini-estimator';
import type { GroundedEstimator } from '@/lib/ai/pipeline/estimator/types';
import { withStageLog } from '@/lib/ai/pipeline/telemetry/stage-log';
import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/telemetry/trace';
import { buildLlmStageTrace } from '@/lib/ai/pipeline/telemetry/trace';
import type { MealItemWithCandidates } from '@/lib/ai/prompts/build/grounded-candidates';
import { promptTraceName, resolvePromptLocale } from '@/lib/ai/prompts/locale';
import {
  type PromptPersonalizationContext,
  samplePromptContext,
} from '@/lib/ai/prompts/types';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { MealItemOffset } from '@/lib/ai/streaming/grounded-parsers';
import { buildMealItemOffsetByName } from '@/lib/ai/streaming/grounded-parsers';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { UserContext } from '@/lib/ai/types/user-context';
import {
  createCall2StreamHandler,
  createChunkEmitContext,
} from './item-macros';
import {
  chunkedPhaseBudgetMs,
  type RunCallTwoResult,
  runCallTwo,
} from './modes';
import {
  applySelection,
  isCandidateSelectorEnabled,
  startCandidateSelector,
} from './selector/selector';

export interface CallTwoStageResult {
  call2: RunCallTwoResult;
  grounded: GroundedEstimation;
  /** Prompt size probe for the run record. */
  promptCharsCall2: number;
  /** Highest provider attempt seen; `- 1` is the retry count. */
  nutritionMaxAttempt: number;
  /** D4 name+occurrence → decomposition slice map, reused by the final flush. */
  offsetByName: Map<string, MealItemOffset>;
  /** Ids already emitted, so the final flush cannot double-emit. */
  itemMacrosStreamed: Set<string>;
}

export async function runCallTwoStage(args: {
  traceContext: AnalyzeMealTraceContext | undefined;
  emit: (event: StreamEvent) => void;
  gemini: GeminiClient;
  profile: ModelProfile;
  /** Offline-eval override; production leaves this undefined (Gemini). */
  estimatorOverride: GroundedEstimator | undefined;
  decomposition: MealDecompositionV2;
  matchResults: IngredientV2MatchResult[];
  mealItemsWithCandidates: MealItemWithCandidates[];
  streamedMealItemIds: Map<string, string>;
  rawInput: string;
  promptCtx: PromptPersonalizationContext;
  temperature: number;
  userContext: UserContext;
  onAttemptComplete: NonNullable<
    Parameters<typeof runCallTwo>[0]['onAttemptComplete']
  >;
  onChunkTick: () => void;
  /** `Date.now()` when the whole analysis started (bounds a split Call 2). */
  runStartedAt: number;
  /** The selector found no candidate that fits this flat ingredient. */
  onSelectorNone?: (flat: number) => void;
  /** Call 2's meal items as they arrive, streamed or per chunk. */
  onEstimatedItems?: (items: GroundedEstimation['mealItems']) => void;
}): Promise<CallTwoStageResult> {
  const {
    traceContext,
    emit,
    decomposition,
    matchResults,
    mealItemsWithCandidates,
    streamedMealItemIds,
    rawInput,
    promptCtx,
    userContext,
  } = args;

  const estimator =
    args.estimatorOverride ??
    createGeminiEstimator(args.gemini, args.profile.nutritionModel);
  const call2SystemPrompt = renderGeminiEstimatorPrompt({
    originalPrompt: rawInput,
    mealItems: mealItemsWithCandidates,
    userContext: promptCtx,
    temperature: args.temperature,
  });
  const promptCharsCall2 = call2SystemPrompt.length;

  // D4: Call 2 streams meal items in the prompt's SORTED order; the stream
  // handler attributes each item to its slice by name+occurrence.
  const offsetByName = buildMealItemOffsetByName(decomposition.mealItems);
  const itemMacrosStreamed = new Set<string>();
  const call2Stream = createCall2StreamHandler({
    onItems: args.onEstimatedItems,
    offsetByName,
    matchResults,
    streamedMealItemIds,
    itemMacrosStreamed,
    goal: userContext.goal,
    aggression: userContext.aggression,
    emit,
  });
  const chunkEmit = createChunkEmitContext({
    onItems: args.onEstimatedItems,
    mealItems: decomposition.mealItems,
    matchResults,
    streamedMealItemIds,
    itemMacrosStreamed,
    goal: userContext.goal,
    aggression: userContext.aggression,
    emit,
  });

  // An estimator override is an offline bakeoff of one estimator: a Gemini
  // selector over its picks would blur the comparison.
  const selector =
    isCandidateSelectorEnabled() && !args.estimatorOverride
      ? startCandidateSelector({
          gemini: args.gemini,
          model: args.profile.nutritionModel,
          mealText: rawInput,
          mealItems: mealItemsWithCandidates,
          onAttemptComplete: args.onAttemptComplete,
          onNone: args.onSelectorNone,
        })
      : null;

  let nutritionMaxAttempt = 0;
  const call2 = await withStageLog(
    traceContext,
    'nutrition',
    3,
    {
      mealItemCount: decomposition.mealItems.length,
      matchedCount: matchResults.filter((m) => m.candidates.length > 0).length,
      unmatchedCount: matchResults.filter((m) => m.candidates.length === 0)
        .length,
      model: args.profile.nutritionModel,
    },
    async ({ stageLogId }) => {
      const stageStart = Date.now();
      emit({ type: 'stage', stage: 'estimating' });
      const callTrace = buildLlmStageTrace({
        trace: traceContext,
        stageLogId,
        name: promptTraceName(
          'grounded-estimation',
          resolvePromptLocale(promptCtx)
        ),
        builder: renderGeminiEstimatorPrompt as (...a: unknown[]) => string,
        templateSample: () =>
          renderGeminiEstimatorPrompt({
            originalPrompt: '<user_meal>',
            mealItems: [],
            userContext: samplePromptContext(promptCtx.outputLanguage),
            temperature: args.temperature,
          }),
        model: args.profile.nutritionModel,
      });
      const result = await runCallTwo({
        estimator,
        runStartedAt: args.runStartedAt,
        mealItems: mealItemsWithCandidates,
        originalPrompt: rawInput,
        promptCtx,
        temperature: args.temperature,
        stream: {
          handleChunk: call2Stream.handleChunk,
          resetForRetry: call2Stream.resetForRetry,
          onAttemptStart: (attempt) => {
            nutritionMaxAttempt = Math.max(nutritionMaxAttempt, attempt);
            if (attempt > 1) {
              call2Stream.resetForRetry();
              // The retry (a provider retry or the Gemini fallback) re-sends
              // its own item_macros; clients upsert by id, so they overwrite
              // the abandoned attempt's.
              itemMacrosStreamed.clear();
            }
          },
          onChunkTick: args.onChunkTick,
        },
        chunkEmit,
        onAttemptComplete: args.onAttemptComplete,
        ...(callTrace ? { trace: callTrace } : {}),
      });
      if (!selector) return result;
      // Inside the stage, so its trace output and duration are the final picks.
      const selection = applySelection({
        decomposition,
        grounded: result.grounded,
        mealItems: mealItemsWithCandidates,
        // Never past Call 2's own deadline for the path it took.
        picks: await selector.settle(
          stageStart +
            (result.mode === 'chunked'
              ? chunkedPhaseBudgetMs(args.runStartedAt, stageStart)
              : NUTRITION_TIMEOUT_MS)
        ),
      });
      // Streamed item_macros used Call 2's own picks; let the final flush
      // re-send every dish (clients upsert by id).
      if (selection.overrides > 0) itemMacrosStreamed.clear();
      console.info(`[selector] ${selection.overrides} picks overridden`);
      return { ...result, grounded: selection.grounded };
    }
  ).catch((err) => {
    selector?.abort();
    throw err;
  });

  return {
    call2,
    grounded: call2.grounded,
    promptCharsCall2,
    nutritionMaxAttempt,
    offsetByName,
    itemMacrosStreamed,
  };
}
