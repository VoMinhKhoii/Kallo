/**
 * The `/api/analyze-meal` SSE state machine.
 *
 * One pass over a single meal submission: pick the cheat or precise branch and
 * frame it. What lives here is the part shared by both — the abort check, the
 * provider client, the run's telemetry state, and the guarantee that nothing
 * escapes as a rejection.
 *
 *   • every stage re-checks `signal.aborted` and returns SILENTLY, because a
 *     hung-up client has no reader for anything we would emit;
 *   • errors never propagate: anything thrown becomes a terminal `error` event,
 *     so the caller's `finally` can release its guard and close the stream
 *     unconditionally.
 *
 * The ordering rules WITHIN an outcome live with that outcome, in
 * `cheat-branch.ts` and `precise-branch.ts`.
 */

import { CLAUDE_FALLBACK_MODEL } from '@/lib/ai/pipeline/config/model-profile';
import {
  isNonFoodError,
  nonFoodResponse,
} from '@/lib/ai/pipeline/contracts/failure';
import {
  INPUT_SCREEN_MODEL,
  type InputVerdict,
  isInputScreenEnabled,
  screenText,
} from '@/lib/ai/pipeline/input-screen/input-screen';
import { createBudgetAttemptRecorder } from '@/lib/ai/pipeline/telemetry/budget';
import { logPipelineEnd } from '@/lib/ai/pipeline/telemetry/logging';
import {
  createPipelineLlm,
  type GeminiClient,
} from '@/lib/ai/provider/provider';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import { safeError } from '@/lib/core/errors/safe-error';
import { reportError } from '@/lib/infra/telemetry/monitoring/report-error';
import { runCheatBranch } from './cheat-branch';
import { runPreciseBranch } from './precise-branch';
import { toStreamErrorEvent } from './stream-errors';
import type { AnalysisStreamInput } from './types';

export async function runAnalysisStream({
  emit,
  ctx,
}: {
  emit: (event: StreamEvent) => void;
  ctx: AnalysisStreamInput;
}): Promise<void> {
  const startTime = Date.now();
  const promptVersionsUsed = new Map<string, string>();
  const refusal = new AbortController();
  const ended = new AbortController();

  try {
    if (ctx.signal.aborted) {
      return;
    }

    const gemini = createPipelineLlm(ctx.geminiConfig, {
      fallbackModel: CLAUDE_FALLBACK_MODEL,
    });
    const signal = AbortSignal.any([ctx.signal, refusal.signal]);
    const screened = screenInput(
      { ...ctx, signal: AbortSignal.any([ctx.signal, ended.signal]) },
      gemini,
      refusal
    );
    const run = {
      emit: holdPreviews(screened, (event) => {
        if (!signal.aborted && !ended.signal.aborted) emit(event);
      }),
      ctx: { ...ctx, signal, screened },
      gemini,
      startTime,
      promptVersionsUsed,
    };

    await Promise.race([
      ctx.mode === 'cheat' ? runCheatBranch(run) : runPreciseBranch(run),
      new Promise<void>((resolve) => {
        refusal.signal.addEventListener('abort', () => resolve(), {
          once: true,
        });
      }),
    ]);
    if (refusal.signal.aborted && !ctx.signal.aborted) {
      emitRefusal(emit, ctx, startTime, refusal.signal.reason);
    }
  } catch (error) {
    if (refusal.signal.aborted && !ctx.signal.aborted) {
      emitRefusal(emit, ctx, startTime, refusal.signal.reason);
      return;
    }
    console.error('[analyze-meal] Stream error:', safeError(error));
    // A non-food submission is the pipeline working, not failing — and its
    // message names the user's ingredient. Everything else is reported
    // with its message redacted: this code handles meal text.
    if (!isNonFoodError(error)) {
      reportError(error, '[analyze-meal]', { redactMessage: true });
    }
    const pvu =
      promptVersionsUsed.size > 0
        ? Object.fromEntries(promptVersionsUsed)
        : null;
    logPipelineEnd(
      ctx.requestId,
      'error',
      Date.now() - startTime,
      ctx.db,
      error instanceof Error ? error.message : 'unknown',
      pvu,
      { errorCode: toStreamErrorEvent(error).code }
    );

    emit(toStreamErrorEvent(error));
  } finally {
    ended.abort();
  }
}

function holdPreviews(
  screened: Promise<void>,
  emit: (event: StreamEvent) => void
): (event: StreamEvent) => void {
  let held: StreamEvent[] | null = [];
  void screened.then(() => {
    const waiting = held ?? [];
    held = null;
    waiting.forEach(emit);
  });
  return (event) => {
    const isPreview =
      event.type === 'item_name' || event.type === 'item_macros';
    if (held && isPreview) held.push(event);
    else emit(event);
  };
}

async function screenInput(
  ctx: AnalysisStreamInput,
  gemini: GeminiClient,
  refusal: AbortController
): Promise<void> {
  if (!isInputScreenEnabled()) return;
  const verdict = await screenText({
    config: ctx.geminiConfig,
    client: gemini,
    text: [ctx.message, ctx.cheatType, ctx.clarifyAnswer, ctx.displayText]
      .filter(Boolean)
      .join('\n'),
    signal: ctx.signal,
    onAttemptComplete: createBudgetAttemptRecorder({
      db: ctx.db,
      requestId: ctx.requestId,
      model: INPUT_SCREEN_MODEL,
      stage: 'input_screen',
    }),
  });
  if (verdict !== 'let_in') refusal.abort(verdict);
}

function emitRefusal(
  emit: (event: StreamEvent) => void,
  ctx: AnalysisStreamInput,
  startTime: number,
  verdict: InputVerdict
): void {
  const errorCode = `input_screen_${verdict}`;
  console.warn('[input-screen] refused', {
    requestId: ctx.requestId,
    verdict,
  });
  logPipelineEnd(
    ctx.requestId,
    'error',
    Date.now() - startTime,
    ctx.db,
    errorCode,
    null,
    { errorCode }
  );
  if (verdict === 'unchecked') {
    emit(toStreamErrorEvent(new Error('Input screen gave no verdict')));
    return;
  }
  const response = nonFoodResponse();
  if (response.success) return;
  const { type, message, retryable } = response.error;
  emit({ type: 'error', code: type, message, retryable });
}
