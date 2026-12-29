import { checkDecompositionLanguage } from '@/lib/ai/language/guard';
import type { IngredientV2MatchResult } from '@/lib/ai/matching/candidate';
import { createMatchingPrewarm } from '@/lib/ai/matching/match-ingredients';
import { dropWholeDishRowsFromParts } from '@/lib/ai/matching/rank/part-vs-dish';
import { createStreamedMatching } from '@/lib/ai/matching/streamed-matching';
import { isPortionVesselEnabled } from '@/lib/ai/pipeline/config/portion-vessel-flag';
import {
  DEFAULT_READER,
  type MealReader,
} from '@/lib/ai/pipeline/config/single-call-flag';
import {
  MATCHING_TIMEOUT_MS,
  SINGLE_CALL_TIMEOUT_MS,
} from '@/lib/ai/pipeline/config/stage-timeouts';
import {
  handleError,
  nonFoodResponse,
} from '@/lib/ai/pipeline/contracts/failure';
import type { V2PipelineDiagnostics } from '@/lib/ai/pipeline/grounded/orchestrator';
import { initV2BudgetAccounting } from '@/lib/ai/pipeline/telemetry/budget';
import { withStageLog } from '@/lib/ai/pipeline/telemetry/stage-log';
import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/telemetry/trace';
import { buildLlmStageTrace } from '@/lib/ai/pipeline/telemetry/trace';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import type { MealDecomposition } from '@/lib/ai/types/decomposition';
import type { PipelineResponse } from '@/lib/ai/types/result';
import type { UserContext } from '@/lib/ai/types/user-context';
import { fetchWithTimeout } from '@/lib/core/async/fetch-with-timeout';
import { withDeadline } from '@/lib/core/async/with-deadline';
import { safeError } from '@/lib/core/errors/safe-error';
import type { AppDb } from '@/lib/infra/db/client';
import { assembleSingleCall } from './assemble';
import { checkIdentities, IDENTITY_MODEL } from './identity/identity-check';
import {
  languageRetryMessage,
  SINGLE_CALL_SYSTEM_PROMPT,
  singleCallUserMessage,
} from './prompt';
import { chooseRow } from './rows';
import { recordSingleCallRun } from './run-record';
import {
  clampParts,
  type SingleCallAnswer,
  singleCallAnswerSchema,
} from './schema';
import { holdAnswerToText, shapeAnswer } from './shape';
import { createSingleCallStream } from './stream';

export const SINGLE_CALL_MODEL = 'claude-opus-5-5';
export const SINGLE_CALL_FALLBACK_MODEL = 'claude-sonnet-5-5';

export async function analyzeMealSingleCall(
  rawInput: string,
  userContext: UserContext,
  db: AppDb,
  gemini: GeminiClient,
  onEvent?: (event: StreamEvent) => void,
  options: {
    traceContext?: AnalyzeMealTraceContext;
    reader?: MealReader;
    signal?: AbortSignal;
    onDiagnostics?: (diagnostics: V2PipelineDiagnostics) => void;
  } = {}
): Promise<PipelineResponse> {
  const emit = onEvent ?? (() => {});
  const reader = options.reader ?? DEFAULT_READER;
  const model = `claude-${reader.model}-5-5`;
  const trace = options.traceContext;
  const startedAt = Date.now();
  const outputLanguage = userContext.outputLanguage;
  const budget = initV2BudgetAccounting({
    db,
    requestId: trace?.requestId ?? null,
    decompositionModel: model,
    nutritionModel: IDENTITY_MODEL,
  });
  const streamedMatching = createStreamedMatching(db, gemini);
  const prewarmAbort = new AbortController();
  const stream = createSingleCallStream({
    emit,
    userContext,
    prewarm: createMatchingPrewarm(db, gemini, prewarmAbort.signal),
    onDishes: (dishes) => {
      const partial = shapeAnswer(
        { isFood: true, mealSlot: null, dishes },
        rawInput,
        outputLanguage
      );
      streamedMatching.onChunk(
        JSON.stringify({ mealItems: partial.decomposition.mealItems })
      );
    },
  });
  let providerRetries = 0;
  let languageRetries = 0;

  const ask = (userMessage: string): Promise<SingleCallAnswer> =>
    withStageLog(
      trace,
      'decomposition',
      1,
      {
        rawInputLength: rawInput.length,
        model,
        effort: reader.effort,
        cache: reader.cache,
      },
      ({ stageLogId }) => {
        const callTrace = buildLlmStageTrace({
          trace,
          stageLogId,
          name: 'single-call',
          builder: () => SINGLE_CALL_SYSTEM_PROMPT,
          templateSample: SINGLE_CALL_SYSTEM_PROMPT,
          model,
        });
        return fetchWithTimeout(
          (signal) =>
            gemini.generateStructuredOutputStream(
              {
                schema: singleCallAnswerSchema,
                systemPrompt: SINGLE_CALL_SYSTEM_PROMPT,
                userMessage,
                model,
                claudeFallbackModel:
                  model === SINGLE_CALL_MODEL
                    ? SINGLE_CALL_FALLBACK_MODEL
                    : undefined,
                effort: reader.effort,
                cacheSystemPrompt:
                  reader.cache === 'off' ? false : reader.cache,
                abortSignal: options.signal
                  ? AbortSignal.any([signal, options.signal])
                  : signal,
              },
              {
                onAttemptStart: (attempt) => {
                  if (attempt > 1) providerRetries++;
                  stream.reset();
                },
                onChunk: stream.handleChunk,
                onAttemptComplete: budget.decompositionRecorder,
                ...(callTrace ? { trace: callTrace } : {}),
              }
            ),
          SINGLE_CALL_TIMEOUT_MS,
          'single-call'
        );
      }
    );

  try {
    emit({ type: 'stage', stage: 'decomposing' });
    const userMessage = singleCallUserMessage(rawInput, userContext);
    let answer = clampParts(await ask(userMessage));
    let shaped = shapeAnswer(answer, rawInput, outputLanguage);
    const wrongLanguage = () =>
      !checkDecompositionLanguage(
        shaped.decomposition as unknown as MealDecomposition,
        userContext
      ).ok;
    if (answer.isFood && outputLanguage && wrongLanguage()) {
      languageRetries++;
      answer = clampParts(
        await ask(languageRetryMessage(userMessage, outputLanguage))
      );
      shaped = shapeAnswer(answer, rawInput, outputLanguage);
    }
    if (!answer.isFood || shaped.decomposition.mealItems.length === 0) {
      streamedMatching.close();
      return nonFoodResponse();
    }
    holdAnswerToText(shaped, rawInput, outputLanguage);
    const { decomposition, estimates } = shaped;
    stream.finish(
      decomposition.mealItems.map((dish) => dish.name),
      estimates
    );

    const flat = decomposition.mealItems.flatMap((dish) => dish.ingredients);
    const matches = await withStageLog(
      trace,
      'matching',
      2,
      { ingredientCount: flat.length },
      async () => {
        emit({ type: 'stage', stage: 'matching' });
        const matched = await withDeadline(
          streamedMatching.match(flat, {
            deadlineAt: Date.now() + MATCHING_TIMEOUT_MS - 750,
          }),
          MATCHING_TIMEOUT_MS
        );
        return dropWholeDishRowsFromParts(decomposition, matched);
      }
    ).catch((error: unknown): IngredientV2MatchResult[] => {
      console.error(
        '[single-call] matching failed, the meal ships without food rows:',
        safeError(error)
      );
      return flat.map((_, ingredientIndex) => ({
        ingredientIndex,
        candidates: [],
      }));
    });
    options.onDiagnostics?.({
      decomposition,
      matchResults: matches,
      portionResolutions: [],
      verdicts: [],
      plausibility: [],
    });
    const withoutVectorSearch = matches.filter(
      (match) => match.retrieval?.vectorSource === 'none'
    ).length;
    if (withoutVectorSearch > 0) {
      console.error(
        `[single-call] matching ran without vector search for ${withoutVectorSearch} of ${matches.length} parts`
      );
    }

    emit({ type: 'stage', stage: 'estimating' });
    const identities = await withStageLog(
      trace,
      'nutrition',
      3,
      { ingredientCount: flat.length, model: IDENTITY_MODEL },
      () =>
        checkIdentities({
          client: gemini,
          mealText: rawInput,
          decomposition,
          estimates,
          matches,
          onAttemptComplete: budget.nutritionRecorder,
          signal: options.signal,
          deadlineAt: startedAt + 45_000,
        })
    );
    const result = await withStageLog(
      trace,
      'assembly',
      4,
      { ingredientCount: flat.length },
      async () => {
        emit({ type: 'stage', stage: 'assembling' });
        const rows = estimates
          .flatMap((dish) => dish.parts)
          .map((part, at) => chooseRow(part, identities.accepted[at]));
        return assembleSingleCall({
          decomposition,
          estimates,
          rows,
          rawInput,
          userContext,
          vesselEnabled: isPortionVesselEnabled(),
        });
      }
    );
    recordSingleCallRun({
      trace,
      userContext,
      model,
      result,
      totalMs: Date.now() - startedAt,
      providerRetries,
      languageRetries,
      withoutVectorSearch,
      identityFailures: identities.failures,
    });
    return { success: true, data: result };
  } catch (error) {
    prewarmAbort.abort();
    streamedMatching.close();
    console.error('[single-call] analysis failed:', safeError(error));
    budget.recordCatchError(error);
    return handleError(error);
  }
}
