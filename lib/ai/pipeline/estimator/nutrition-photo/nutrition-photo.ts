import { ThinkingLevel } from '@google/genai';
import {
  createBudgetAttemptRecorder,
  LABEL_OCR_BUDGET_ROUTE,
} from '@/lib/ai/pipeline/telemetry/budget';
import {
  createPipelineLlm,
  resolveGeminiProvider,
} from '@/lib/ai/provider/provider';
import type { ParsedNutritionLabel } from '@/lib/domain/nutrition/ocr/schema';
import { db } from '@/lib/infra/db/client';
import { normalizeNutritionPhoto } from './normalization';
import {
  NUTRITION_PHOTO_SYSTEM_PROMPT,
  NUTRITION_PHOTO_USER_MESSAGE,
} from './prompt';
import { rawNutritionPhotoSchema } from './raw-schema';

export { normalizeNutritionPhoto } from './normalization';
export {
  NUTRITION_PHOTO_SYSTEM_PROMPT,
  NUTRITION_PHOTO_USER_MESSAGE,
} from './prompt';
export { type RawNutritionPhoto, rawNutritionPhotoSchema } from './raw-schema';

export const NUTRITION_PHOTO_MODEL = 'claude-sonnet-5-5';
export const NUTRITION_PHOTO_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const NUTRITION_PHOTO_DEADLINE_MS = 20_000;
export const NUTRITION_PHOTO_CLAUDE_STEP_MS = 8_000;

export interface ScanNutritionPhotoOptions {
  imageBase64: string;
  mimeType: string;
  allowEstimate: boolean;
  abortSignal?: AbortSignal;
  deadlineMs?: number;
  onModelResolved?: (model: string) => void;
}

function createDeadlineController(options: ScanNutritionPhotoOptions) {
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(options.abortSignal?.reason);
  if (options.abortSignal?.aborted) {
    abortFromCaller();
  } else {
    options.abortSignal?.addEventListener('abort', abortFromCaller, {
      once: true,
    });
  }
  const timeout = setTimeout(
    () =>
      controller.abort(
        new DOMException('Nutrition photo read timed out', 'AbortError')
      ),
    options.deadlineMs ?? NUTRITION_PHOTO_DEADLINE_MS
  );

  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timeout);
      options.abortSignal?.removeEventListener('abort', abortFromCaller);
    },
  };
}

export async function scanNutritionPhoto(
  options: ScanNutritionPhotoOptions
): Promise<ParsedNutritionLabel> {
  const llm = createPipelineLlm(resolveGeminiProvider(), {
    fallbackModel: NUTRITION_PHOTO_FALLBACK_MODEL,
  });
  const deadline = createDeadlineController(options);
  const recordBudgetAttempt = createBudgetAttemptRecorder({
    db,
    requestId: null,
    workKind: 'primary',
    model: NUTRITION_PHOTO_MODEL,
    route: LABEL_OCR_BUDGET_ROUTE,
  });

  try {
    const raw = await llm.generateStructuredOutput(
      {
        schema: rawNutritionPhotoSchema,
        systemPrompt: NUTRITION_PHOTO_SYSTEM_PROMPT,
        userMessage: NUTRITION_PHOTO_USER_MESSAGE,
        image: {
          mimeType: options.mimeType,
          base64Data: options.imageBase64,
        },
        model: NUTRITION_PHOTO_MODEL,
        temperature: 0.1,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: deadline.signal,
        cacheSystemPrompt: false,
        claudeStepTimeoutMs: NUTRITION_PHOTO_CLAUDE_STEP_MS,
      },
      {
        onAttemptComplete: (metadata) => {
          recordBudgetAttempt(metadata);
          if (metadata.error == null && metadata.model) {
            options.onModelResolved?.(metadata.model);
          }
        },
      }
    );

    return normalizeNutritionPhoto(raw, {
      allowEstimate: options.allowEstimate,
    });
  } finally {
    deadline.dispose();
  }
}
