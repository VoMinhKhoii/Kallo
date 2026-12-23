import Anthropic from '@anthropic-ai/sdk';
import { attemptCostUsd } from '@/lib/ai/cost/pricing';
import { decompositionCallSchema } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import {
  PLAIN_READ_MODEL,
  PLAIN_READ_SYSTEM_PROMPT,
  plainReadSchema,
  plainReadUserMessage,
} from '@/lib/ai/pipeline/plain-read/prompt';
import {
  SINGLE_CALL_SYSTEM_PROMPT,
  singleCallUserMessage,
} from '@/lib/ai/pipeline/single-call/prompt';
import { singleCallAnswerSchema } from '@/lib/ai/pipeline/single-call/schema';
import {
  buildDecompositionV2Prompt,
  wrapUserMealTextAsData,
} from '@/lib/ai/prompts/build/decomposition-v2';
import { createClaudeStructuredOutput } from '@/lib/ai/provider/claude/structured-output';
import type {
  GeminiAttemptMetadata,
  GeminiClient,
  StructuredOutputParams,
} from '@/lib/ai/provider/provider';
import type { UserContext } from '@/lib/ai/types/user-context';
import type { Observed } from './grade';

export interface SurfaceRun {
  observed: Observed;
  systemPrompt: string;
  raw: unknown;
  costUsd: number;
  latencyMs: number;
  attempts: number;
  errors: string[];
  refused: boolean;
}

interface Meter {
  costUsd: number;
  outputTokens: number;
  attempts: number;
  errors: string[];
  systemPrompt: string;
}

const claude = createClaudeStructuredOutput(new Anthropic({ maxRetries: 8 }));

function meteredClient(meter: Meter, model: string): GeminiClient {
  const record = (attempt: GeminiAttemptMetadata) => {
    meter.attempts++;
    meter.outputTokens += attempt.outputTokens ?? 0;
    if (attempt.error)
      meter.errors.push(
        String(attempt.error).replace(/\s+/g, ' ').slice(0, 240)
      );
    meter.costUsd +=
      attemptCostUsd(attempt.model, {
        inputTokens: attempt.inputTokens ?? 0,
        cachedTokens: attempt.cachedTokens ?? 0,
        cacheWriteTokens: attempt.cacheWriteTokens ?? 0,
        cacheWriteTtl: attempt.cacheWriteTtl,
        outputTokens: attempt.outputTokens ?? 0,
        thoughtTokens: attempt.thoughtTokens ?? 0,
      }) ?? 0;
  };
  const call = <T>(params: StructuredOutputParams<T>): Promise<T> => {
    meter.systemPrompt += `${params.systemPrompt}\n`;
    return claude.generateStructuredOutput(
      { ...params, model },
      { onAttemptComplete: record }
    );
  };
  return {
    generateStructuredOutput: call,
    generateStructuredOutputStream: call,
  } as GeminiClient;
}

async function metered(
  model: string,
  run: (client: GeminiClient) => Promise<{
    raw: unknown;
    observed: Omit<Observed, 'outputTokens'>;
  }>
): Promise<SurfaceRun> {
  const meter: Meter = {
    costUsd: 0,
    outputTokens: 0,
    attempts: 0,
    errors: [],
    systemPrompt: '',
  };
  const startedAt = Date.now();
  let raw: unknown = null;
  let observed: Omit<Observed, 'outputTokens'> = {
    strings: [],
    kcal: null,
    isFood: false,
    items: 0,
  };
  try {
    ({ raw, observed } = await run(meteredClient(meter, model)));
  } catch (error) {
    if (meter.attempts === 0) throw error;
  }
  return {
    observed: { ...observed, outputTokens: meter.outputTokens },
    systemPrompt: meter.systemPrompt,
    raw,
    costUsd: meter.costUsd,
    latencyMs: Date.now() - startedAt,
    attempts: meter.attempts,
    errors: meter.errors,
    refused: raw === null && /refusal/.test(meter.errors.at(-1) ?? ''),
  };
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

const singleCall =
  (model: string) => (text: string, userContext: UserContext) =>
    metered(model, async (client) => {
      const answer = await client.generateStructuredOutputStream({
        schema: singleCallAnswerSchema,
        systemPrompt: SINGLE_CALL_SYSTEM_PROMPT,
        userMessage: singleCallUserMessage(text, userContext),
        model,
        effort: 'low',
      });
      return {
        raw: answer,
        observed: {
          strings: answer.dishes.flatMap((dish) => [
            dish.n,
            dish.how,
            ...dish.parts.map((part) => part.n),
          ]),
          kcal: sum(answer.dishes.map((dish) => dish.kcal)),
          isFood: answer.isFood && answer.dishes.length > 0,
          items: sum(
            answer.dishes.map((dish) => Math.max(1, dish.parts.length))
          ),
        },
      };
    });

const callOne = (text: string, userContext: UserContext) =>
  metered('claude-haiku-5-5', async (client) => {
    const { plan: _plan, ...answer } =
      await client.generateStructuredOutputStream({
        schema: decompositionCallSchema,
        systemPrompt: buildDecompositionV2Prompt(userContext),
        userMessage: wrapUserMealTextAsData(text),
        model: 'claude-haiku-5-5',
      });
    return {
      raw: answer,
      observed: {
        strings: answer.mealItems.flatMap((dish) => [
          dish.name,
          dish.cookingMethod,
          ...dish.ingredients.map((part) => part.rawName),
        ]),
        kcal: null,
        isFood: answer.isFood && answer.mealItems.length > 0,
        items: sum(answer.mealItems.map((dish) => dish.ingredients.length)),
      },
    };
  });

const plainRead = (text: string, userContext: UserContext) =>
  metered(PLAIN_READ_MODEL, async (client) => {
    const answer = await client.generateStructuredOutput({
      schema: plainReadSchema,
      systemPrompt: PLAIN_READ_SYSTEM_PROMPT,
      userMessage: plainReadUserMessage(text, userContext),
      model: PLAIN_READ_MODEL,
    });
    return {
      raw: answer,
      observed: {
        strings: [],
        kcal: answer.totalKcal,
        isFood: answer.foods.length > 0,
        items: answer.foods.length,
      },
    };
  });

export const SURFACES: Record<
  string,
  (text: string, userContext: UserContext) => Promise<SurfaceRun>
> = {
  'single-opus': singleCall('claude-opus-5-5'),
  'single-sonnet': singleCall('claude-sonnet-5-5'),
  'call-one': callOne,
  'plain-read': plainRead,
};
