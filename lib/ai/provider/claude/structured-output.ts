/**
 * Structured output from Claude, behind the same `GeminiClient` methods the
 * pipeline already calls (Call 1, Call 2).
 *
 * Both shapes stream, so the pipeline's progressive parsers get the text as
 * it is written. A schema slip (ZodError) is re-asked once, at once; any API
 * failure (rate limit, overload, network) is thrown on the first attempt so
 * the router can fall back to Gemini without waiting out retries.
 */
import { createHash } from 'node:crypto';
import type Anthropic from '@anthropic-ai/sdk';
import type { CacheTtl } from '@/lib/ai/cost/pricing';
import {
  createAttemptObserver,
  createAttemptState,
  type StreamUsageMetadata,
} from '../attempt-trace';
import { type CallShape, prepareRequest } from '../request';
import type {
  StreamOptions,
  StructuredOutputOptions,
  StructuredOutputParams,
} from '../types';
import {
  isEmptyFoodAnswer,
  isShortOfPlan,
  repairPipelineOutput,
  toClaudeSchema,
  withCallOneDefaults,
  withoutEmptyStrings,
} from './schema';

/** Attempts per call: the first plus one re-ask on a schema slip. */
const MAX_ATTEMPTS = 2;
const MOST_OUTPUT_TOKENS = 6_000;
const CHARS_PER_TOKEN = 3;
const IMAGE_TOKENS = 1_600;
/** Chunk cadence for `onChunk`: Claude streams many tiny deltas, the parsers re-scan the whole text. */
const CHUNK_INTERVAL_MS = 150;

/**
 * The least thinking each model accepts. Sonnet 5.5 rejects `disabled` with a 400;
 * its off setting is `between_tools` (effort high or below). Opus 5.5 takes `adaptive`.
 */
function leastThinking(
  model: string
):
  | Anthropic.ThinkingConfigDisabled
  | Anthropic.ThinkingConfigBetweenTools
  | Anthropic.ThinkingConfigAdaptive {
  if (model.startsWith('claude-opus-5-5')) return { type: 'adaptive' };
  return model.startsWith('claude-sonnet-5-5')
    ? { type: 'between_tools' }
    : { type: 'disabled' };
}

/**
 * The system prompt as cache blocks. Everything before the first per-user
 * block (a line that opens `<language>` or `<user_context>`) is identical for
 * every request, so it gets the cache breakpoint; the per-user and per-meal
 * rest follows uncached. The text sent is byte-identical either way.
 */
export function systemBlocks(
  systemPrompt: string,
  ttl: CacheTtl = '1h'
): Anthropic.TextBlockParam[] {
  const cache = { type: 'ephemeral', ttl } as const;
  const at = systemPrompt.search(/^<(language|user_context)>/m);
  if (at <= 0) {
    return [
      {
        type: 'text',
        text: systemPrompt,
        cache_control: cache,
      },
    ];
  }
  return [
    {
      type: 'text',
      text: systemPrompt.slice(0, at),
      cache_control: cache,
    },
    { type: 'text', text: systemPrompt.slice(at) },
  ];
}

const tokensIn = (text: string) => Math.ceil(text.length / CHARS_PER_TOKEN);

function unfinishedUsage({
  reported,
  stopped,
  params,
  written,
  ttl,
}: {
  reported: Anthropic.Usage | undefined;
  stopped: boolean;
  params: StructuredOutputParams<unknown>;
  written: string;
  ttl: CacheTtl;
}): StreamUsageMetadata | null {
  if (reported) {
    const usage = toUsageMetadata(reported, ttl);
    return {
      ...usage,
      candidatesTokenCount: Math.max(reported.output_tokens, tokensIn(written)),
    };
  }
  if (!stopped) return null;
  const system = tokensIn(params.systemPrompt);
  return {
    promptTokenCount:
      system + tokensIn(params.userMessage) + (params.image ? IMAGE_TOKENS : 0),
    cachedContentTokenCount: params.cacheSystemPrompt === false ? 0 : system,
    candidatesTokenCount: tokensIn(written),
  };
}

/** Claude usage, reported in the counters the trace and budget code read. */
function toUsageMetadata(
  usage: Anthropic.Usage,
  ttl: CacheTtl
): StreamUsageMetadata {
  const cached = usage.cache_read_input_tokens ?? 0;
  const written = usage.cache_creation_input_tokens ?? 0;
  return {
    promptTokenCount: usage.input_tokens + cached + written,
    candidatesTokenCount: usage.output_tokens,
    cachedContentTokenCount: cached,
    cacheWriteTokenCount: written,
    cacheWriteTtl: ttl,
    thoughtsTokenCount: 0,
  };
}

export const CLAUDE_IMAGE_MEDIA_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const;

export type ClaudeImageMediaType = (typeof CLAUDE_IMAGE_MEDIA_TYPES)[number];

export function isClaudeImageMimeType(
  mimeType: string
): mimeType is ClaudeImageMediaType {
  return (CLAUDE_IMAGE_MEDIA_TYPES as readonly string[]).includes(mimeType);
}

function userContent(
  params: Pick<StructuredOutputParams<unknown>, 'image' | 'userMessage'>
): string | Anthropic.ContentBlockParam[] {
  if (!params.image) return params.userMessage;
  if (!isClaudeImageMimeType(params.image.mimeType)) {
    throw new Error(
      `Unsupported image media type for Claude: ${params.image.mimeType}`
    );
  }
  return [
    {
      type: 'image',
      source: {
        type: 'base64',
        media_type: params.image.mimeType,
        data: params.image.base64Data,
      },
    },
    { type: 'text', text: params.userMessage },
  ];
}

function schemaSlip(message: string): Error {
  const err = new Error(message);
  err.name = 'ZodError';
  return err;
}

/**
 * Which fields a schema slip broke and how ("mealItems.0.servedMassG
 * too_small"), for the log: field paths and rule names only, never the
 * model's values.
 */
export function slipReason(err: unknown): string {
  const issues = (err as { issues?: unknown }).issues;
  if (!Array.isArray(issues))
    return err instanceof Error ? err.message.slice(0, 80) : 'unknown';
  return issues
    .slice(0, 3)
    .map((i: { path?: PropertyKey[]; code?: string }) =>
      `${(i.path ?? []).map(String).join('.')} ${i.code ?? ''}`.trim()
    )
    .join('; ');
}

export function createClaudeStructuredOutput(
  anthropic: { messages: Pick<Anthropic['messages'], 'stream'> },
  /** `rateSuffix` is added to the model name budget rows and costs read. */
  options: { rateSuffix?: string } = {}
) {
  async function run<T>(
    params: StructuredOutputParams<T>,
    opts: StreamOptions | undefined,
    shape: CallShape
  ): Promise<T> {
    const jsonSchema = prepareRequest(params, shape);
    const schema = toClaudeSchema(jsonSchema) as Record<string, unknown>;
    const state = createAttemptState();
    const ttl = params.cacheSystemPrompt === '5m' ? '5m' : '1h';
    const onAttempt = createAttemptObserver({
      model: `${params.model}${options.rateSuffix ?? ''}`,
      maxRetries: MAX_ATTEMPTS,
      state,
      trace: opts?.trace,
      onAttemptComplete: opts?.onAttemptComplete,
      promptHash: createHash('sha256')
        .update(params.systemPrompt)
        .digest('hex'),
    });

    for (let attempt = 1; ; attempt++) {
      params.abortSignal?.throwIfAborted();
      const t0 = Date.now();
      opts?.onAttemptStart?.(attempt);
      state.accumulated = null;
      state.usage = null;
      let stream: ReturnType<typeof anthropic.messages.stream> | undefined;
      try {
        stream = anthropic.messages.stream(
          {
            model: params.model,
            max_tokens: MOST_OUTPUT_TOKENS,
            thinking: leastThinking(params.model),
            system:
              params.cacheSystemPrompt === false
                ? params.systemPrompt
                : systemBlocks(params.systemPrompt, ttl),
            messages: [{ role: 'user', content: userContent(params) }],
            output_config: {
              effort: params.effort ?? 'medium',
              format: { type: 'json_schema', schema },
            },
          },
          { signal: params.abortSignal }
        );
        let accumulated = '';
        let lastChunkAt = 0;
        stream.on('text', (delta: string) => {
          accumulated += delta;
          state.accumulated = accumulated;
          if (opts?.onChunk && Date.now() - lastChunkAt >= CHUNK_INTERVAL_MS) {
            lastChunkAt = Date.now();
            opts.onChunk(accumulated);
          }
        });
        const message = await stream.finalMessage();
        state.usage = toUsageMetadata(message.usage, ttl);
        if (accumulated) opts?.onChunk?.(accumulated);
        console.info(
          `[claude] ${params.model} attempt ${attempt}/${MAX_ATTEMPTS}: total=${Date.now() - t0}ms out=${message.usage.output_tokens} cached=${message.usage.cache_read_input_tokens ?? 0}`
        );
        if (
          message.stop_reason === 'refusal' ||
          message.stop_reason === 'max_tokens'
        )
          throw new Error(`Claude stopped: ${message.stop_reason}`);
        if (!accumulated) throw new Error('Claude returned an empty response');

        const raw = repairPipelineOutput(JSON.parse(accumulated));
        if (isEmptyFoodAnswer(raw))
          throw schemaSlip('food answer with no meal items');
        if (isShortOfPlan(raw))
          throw schemaSlip('fewer meal items than the plan numbers');
        let answer = raw;
        let parsed = params.schema.safeParse(answer);
        if (!parsed.success) {
          answer = withoutEmptyStrings(raw);
          parsed = params.schema.safeParse(answer);
        }
        if (!parsed.success) {
          answer = withCallOneDefaults(answer);
          parsed = params.schema.safeParse(answer);
        }
        if (!parsed.success) throw parsed.error;
        onAttempt(attempt, t0, parsed.data, undefined);
        return parsed.data;
      } catch (err) {
        // A stream that failed mid-way still billed its input; keep the counters.
        if (!state.usage)
          state.usage = unfinishedUsage({
            reported: stream?.currentMessage?.usage,
            stopped: params.abortSignal?.aborted ?? false,
            params,
            written: state.accumulated ?? '',
            ttl,
          });
        onAttempt(attempt, t0, undefined, err);
        const slip = err instanceof Error && err.name === 'ZodError';
        if (!slip || attempt >= MAX_ATTEMPTS || params.abortSignal?.aborted)
          throw err;
        console.error(
          `[claude] ${params.model} re-asking after a schema slip (${slipReason(err)})`
        );
      }
    }
  }

  return {
    generateStructuredOutput<T>(
      params: StructuredOutputParams<T>,
      opts?: StructuredOutputOptions
    ): Promise<T> {
      return run(params, opts, 'structured output');
    },
    generateStructuredOutputStream<T>(
      params: StructuredOutputParams<T>,
      opts?: StreamOptions
    ): Promise<T> {
      return run(params, opts, 'streaming output');
    },
  };
}
