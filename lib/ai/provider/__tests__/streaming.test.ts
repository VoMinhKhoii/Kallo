import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('server-only', () => ({}));

const mockGenerateContent = vi.fn();
const mockGenerateContentStream = vi.fn();
const mockEmbedContent = vi.fn();

vi.mock('@google/genai', () => ({
  // biome-ignore lint/complexity/useArrowFunction: must use function() for `new` constructor mock
  GoogleGenAI: vi.fn().mockImplementation(function () {
    return {
      models: {
        generateContent: mockGenerateContent,
        generateContentStream: mockGenerateContentStream,
        embedContent: mockEmbedContent,
      },
    };
  }),
}));

import { createGeminiClient } from '../provider';

describe('generateStructuredOutputStream', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const testSchema = z.object({
    name: z.string(),
    value: z.number(),
  });

  it('forwards abortSignal to the streaming API call', async () => {
    mockGenerateContentStream.mockResolvedValueOnce(
      (async function* () {
        yield { text: JSON.stringify({ name: 'test', value: 1 }) };
      })()
    );

    const client = createGeminiClient({
      provider: 'ai-studio',
      apiKey: 'test-key',
    });
    const controller = new AbortController();

    const result = await client.generateStructuredOutputStream({
      schema: testSchema,
      systemPrompt: 'test',
      userMessage: 'test',
      model: 'gemini-3-flash-preview',
      abortSignal: controller.signal,
    });

    expect(result).toEqual({ name: 'test', value: 1 });
    expect(mockGenerateContentStream).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          abortSignal: controller.signal,
        }),
      })
    );
  });

  it('applies slim provider JSON schema to streaming calls', async () => {
    vi.stubEnv('PIPELINE_PROVIDER_SCHEMA_MODE', 'slim');
    const describedSchema = z.object({
      name: z.string().describe('Name to stream'),
      value: z.number(),
    });
    mockGenerateContentStream.mockResolvedValueOnce(
      (async function* () {
        yield { text: JSON.stringify({ name: 'test', value: 1 }) };
      })()
    );

    const client = createGeminiClient({
      provider: 'ai-studio',
      apiKey: 'test-key',
    });
    await client.generateStructuredOutputStream({
      schema: describedSchema,
      systemPrompt: 'test',
      userMessage: 'test',
      model: 'gemini-3-flash-preview',
    });

    expect(mockGenerateContentStream).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          responseJsonSchema: expect.objectContaining({
            properties: expect.objectContaining({
              name: expect.not.objectContaining({
                description: 'Name to stream',
              }),
            }),
          }),
        }),
      })
    );
  });
});

// ── trace logging tests ────────────────────────────────────────────────────

describe('generateStructuredOutputStream with trace', () => {
  const traceSchema = z.object({ items: z.array(z.string()) });

  function streamChunks(
    chunks: Array<{
      text?: string;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        cachedContentTokenCount?: number;
        thoughtsTokenCount?: number;
      };
    }>
  ) {
    return (async function* () {
      for (const chunk of chunks) {
        yield chunk;
      }
    })();
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emits attempt token metadata when trace is disabled', async () => {
    mockGenerateContentStream.mockResolvedValueOnce(
      streamChunks([
        { text: '{"items":["d"]}' },
        {
          usageMetadata: {
            promptTokenCount: 12,
            candidatesTokenCount: 34,
            cachedContentTokenCount: 8,
            thoughtsTokenCount: 5,
          },
        },
      ])
    );

    const client = createGeminiClient(
      { provider: 'ai-studio', apiKey: 'test-key' },
      {
        maxRetries: 2,
        baseDelayMs: 10,
      }
    );
    const onAttemptComplete = vi.fn();

    const result = await client.generateStructuredOutputStream(
      {
        schema: traceSchema,
        systemPrompt: 'sys',
        userMessage: 'user',
        model: 'gemini-test',
      },
      { onAttemptComplete }
    );

    expect(result).toEqual({ items: ['d'] });
    expect(onAttemptComplete).toHaveBeenCalledWith({
      attempt: 1,
      model: 'gemini-test',
      inputTokens: 12,
      outputTokens: 34,
      cachedTokens: 8,
      cacheWriteTokens: null,
      thoughtTokens: 5,
      latencyMs: expect.any(Number),
      error: null,
      response: '{"items":["d"]}',
      promptHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      promptVersionId: null,
      stage: undefined,
    });
  });

  it('reports every attempt to the AI spend meter in scope', async () => {
    const { runMetered } = await import('@/lib/ai/cost/spend-meter');
    mockGenerateContentStream.mockResolvedValueOnce(
      streamChunks([
        { text: '{"items":["d"]}' },
        {
          usageMetadata: {
            promptTokenCount: 1000,
            candidatesTokenCount: 100,
          },
        },
      ])
    );
    const client = createGeminiClient({
      provider: 'ai-studio',
      apiKey: 'test-key',
    });
    const record = vi.fn();

    await runMetered({ record }, () =>
      client.generateStructuredOutputStream({
        schema: traceSchema,
        systemPrompt: 'sys',
        userMessage: 'user',
        model: 'gemini-3.1-flash-lite',
      })
    );

    expect(record).toHaveBeenCalledOnce();
    expect(record.mock.calls[0][0]).toBeCloseTo(0.0004, 10);
  });

  it('emits retryable attempt errors even when a later attempt succeeds', async () => {
    const retryableError = Object.assign(new Error('503 UNAVAILABLE'), {
      status: 503,
    });
    mockGenerateContentStream
      .mockRejectedValueOnce(retryableError)
      .mockResolvedValueOnce(
        streamChunks([
          { text: '{"items":["e"]}' },
          {
            usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 11 },
          },
        ])
      );

    const client = createGeminiClient(
      { provider: 'ai-studio', apiKey: 'test-key' },
      {
        maxRetries: 2,
        baseDelayMs: 10,
      }
    );
    const onAttemptComplete = vi.fn();

    const result = await client.generateStructuredOutputStream(
      {
        schema: traceSchema,
        systemPrompt: 'sys',
        userMessage: 'user',
        model: 'gemini-test',
      },
      { onAttemptComplete }
    );

    expect(result).toEqual({ items: ['e'] });
    expect(onAttemptComplete).toHaveBeenCalledTimes(2);
    expect(onAttemptComplete).toHaveBeenNthCalledWith(1, {
      attempt: 1,
      model: 'gemini-test',
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      cacheWriteTokens: null,
      thoughtTokens: null,
      latencyMs: expect.any(Number),
      error: retryableError,
      response: null,
      promptHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      promptVersionId: null,
      stage: undefined,
    });
    expect(onAttemptComplete).toHaveBeenNthCalledWith(2, {
      attempt: 2,
      model: 'gemini-test',
      inputTokens: 7,
      outputTokens: 11,
      cachedTokens: null,
      cacheWriteTokens: null,
      thoughtTokens: null,
      latencyMs: expect.any(Number),
      error: null,
      response: '{"items":["e"]}',
      promptHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      promptVersionId: null,
      stage: undefined,
    });
  });
});
