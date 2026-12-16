import Anthropic from '@anthropic-ai/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type {
  GeminiClient,
  StreamOptions,
  StructuredOutputParams,
} from '../../types';
import {
  type ClaudeStructuredOutput,
  isClaudeModel,
  withClaudeRouting,
} from '../routing';
import { createClaudeStructuredOutput } from '../structured-output';

const params = (
  model: string,
  extra: Partial<StructuredOutputParams<unknown>> = {}
) =>
  ({
    schema: z.unknown(),
    systemPrompt: 's',
    userMessage: 'u',
    model,
    ...extra,
  }) as StructuredOutputParams<unknown>;

function gemini(): GeminiClient {
  return {
    generateStructuredOutput: vi.fn(async (p) => ({
      by: 'gemini',
      model: p.model,
    })),
    generateStructuredOutputStream: vi.fn(async (p) => ({
      by: 'gemini-stream',
      model: p.model,
    })),
    generateEmbedding: vi.fn(async () => [1]),
    generateEmbeddingBatch: vi.fn(async () => [[1]]),
  } as unknown as GeminiClient;
}

function claude(fail?: Error): ClaudeStructuredOutput {
  const run = vi.fn(async (p: StructuredOutputParams<unknown>) => {
    if (fail) throw fail;
    return { by: 'claude', model: p.model };
  });
  return {
    generateStructuredOutput: run,
    generateStructuredOutputStream: run,
  } as unknown as ClaudeStructuredOutput;
}

const FALLBACK = 'gemini-3.1-flash-lite';
beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));

describe('the Claude waterfall', () => {
  const outOfCredits = () =>
    new Anthropic.APIError(
      400,
      { error: { type: 'invalid_request_error' } },
      'Your credit balance is too low',
      undefined
    );
  const vertex = (fail?: Error) => {
    const run = vi.fn(async (p: StructuredOutputParams<unknown>) => {
      if (fail) throw fail;
      return { by: 'vertex', model: p.model };
    });
    return {
      generateStructuredOutput: run,
      generateStructuredOutputStream: run,
    } as unknown as ClaudeStructuredOutput;
  };

  it('moves an API failure to Vertex, on the same Claude model', async () => {
    const llm = withClaudeRouting(gemini(), claude(outOfCredits()), {
      fallbackModel: FALLBACK,
      vertexClaude: vertex(),
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'vertex', model: 'claude-haiku-5-5' });
  });

  it('moves a stream that dropped midway to Vertex', async () => {
    const dropped = new Anthropic.AnthropicError('ECONNRESET');
    const llm = withClaudeRouting(gemini(), claude(dropped), {
      fallbackModel: FALLBACK,
      vertexClaude: vertex(),
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'vertex', model: 'claude-haiku-5-5' });
  });

  const hanging = () =>
    createClaudeStructuredOutput(
      new Anthropic({
        apiKey: 'test',
        maxRetries: 0,
        fetch: (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError'))
            );
          }),
      })
    );

  it('moves a Claude step that runs past its time limit to the next one', async () => {
    const llm = withClaudeRouting(gemini(), hanging(), {
      fallbackModel: FALLBACK,
      vertexClaude: vertex(),
    });
    expect(
      await llm.generateStructuredOutput(
        params('claude-sonnet-5-5', {
          abortSignal: new AbortController().signal,
          claudeStepTimeoutMs: 20,
        })
      )
    ).toEqual({ by: 'vertex', model: 'claude-sonnet-5-5' });
  });

  it('moves on from a step that ignores its signal', async () => {
    const deaf = {
      generateStructuredOutput: () => new Promise(() => {}),
    } as unknown as ClaudeStructuredOutput;
    const llm = withClaudeRouting(gemini(), deaf, { fallbackModel: FALLBACK });
    expect(
      await llm.generateStructuredOutput(
        params('claude-sonnet-5-5', { claudeStepTimeoutMs: 20 })
      )
    ).toEqual({ by: 'gemini', model: FALLBACK });
  });

  it('ends on Gemini when both Claude steps run past the limit', async () => {
    const llm = withClaudeRouting(gemini(), hanging(), {
      fallbackModel: FALLBACK,
      vertexClaude: hanging(),
    });
    expect(
      await llm.generateStructuredOutput(
        params('claude-sonnet-5-5', { claudeStepTimeoutMs: 20 })
      )
    ).toEqual({ by: 'gemini', model: FALLBACK });
  });

  it('stops for good when the caller gives up before the step limit', async () => {
    const g = gemini();
    const llm = withClaudeRouting(g, hanging(), { fallbackModel: FALLBACK });
    await expect(
      llm.generateStructuredOutput(
        params('claude-sonnet-5-5', {
          abortSignal: AbortSignal.timeout(20),
          claudeStepTimeoutMs: 5_000,
        })
      )
    ).rejects.toThrow();
    expect(g.generateStructuredOutput).not.toHaveBeenCalled();
  });

  it.each([
    ['a schema slip', Object.assign(new Error('x'), { name: 'ZodError' })],
    ['unparseable JSON', new SyntaxError('Unexpected token')],
    ['a truncated answer', new Error('Claude stopped: max_tokens')],
  ])('skips Vertex on %s', async (_name, bad) => {
    const onVertex = vertex();
    const llm = withClaudeRouting(gemini(), claude(bad), {
      fallbackModel: FALLBACK,
      vertexClaude: onVertex,
    });
    await llm.generateStructuredOutputStream(params('claude-haiku-5-5'));
    expect(onVertex.generateStructuredOutputStream).not.toHaveBeenCalled();
  });

  it('never reaches Vertex when the Claude API answers', async () => {
    const onVertex = vertex();
    const llm = withClaudeRouting(gemini(), claude(), {
      fallbackModel: FALLBACK,
      vertexClaude: onVertex,
    });
    await llm.generateStructuredOutput(params('claude-haiku-5-5'));
    expect(onVertex.generateStructuredOutput).not.toHaveBeenCalled();
  });

  it('ends on Gemini when Vertex fails too (no quota yet)', async () => {
    const noQuota = new Anthropic.APIError(
      429,
      undefined,
      'Quota exceeded',
      undefined
    );
    const llm = withClaudeRouting(gemini(), claude(outOfCredits()), {
      fallbackModel: FALLBACK,
      vertexClaude: vertex(noQuota),
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'gemini-stream', model: FALLBACK });
  });

  it('skips Vertex on a bad answer: the same model would repeat it', async () => {
    const slip = Object.assign(new Error('bad shape'), { name: 'ZodError' });
    const onVertex = vertex();
    const llm = withClaudeRouting(gemini(), claude(slip), {
      fallbackModel: FALLBACK,
      vertexClaude: onVertex,
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'gemini-stream', model: FALLBACK });
    expect(onVertex.generateStructuredOutputStream).not.toHaveBeenCalled();
  });

  it('starts on Vertex without an Anthropic key', async () => {
    const llm = withClaudeRouting(gemini(), null, {
      fallbackModel: FALLBACK,
      vertexClaude: vertex(),
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'vertex', model: 'claude-haiku-5-5' });
  });

  it('keeps numbering attempts down the whole waterfall', async () => {
    const failing = (attempts: number, err: Error) => {
      const run = vi.fn(
        async (
          _p: unknown,
          opts?: { onAttemptStart?: (n: number) => void }
        ) => {
          for (let n = 1; n <= attempts; n++) opts?.onAttemptStart?.(n);
          throw err;
        }
      );
      return {
        generateStructuredOutput: run,
        generateStructuredOutputStream: run,
      } as unknown as ClaudeStructuredOutput;
    };
    const seen: number[] = [];
    const g = gemini();
    (
      g.generateStructuredOutputStream as ReturnType<typeof vi.fn>
    ).mockImplementation(async (_p: unknown, opts?: StreamOptions) => {
      opts?.onAttemptStart?.(1);
      return 'done';
    });
    const llm = withClaudeRouting(g, failing(1, outOfCredits()), {
      fallbackModel: FALLBACK,
      vertexClaude: failing(1, outOfCredits()),
    });
    await llm.generateStructuredOutputStream(params('claude-haiku-5-5'), {
      onAttemptStart: (n) => seen.push(n),
    });
    expect(seen).toEqual([1, 2, 3]);
  });

  it('stops at an aborted call instead of walking on', async () => {
    const aborted = new AbortController();
    aborted.abort();
    const onVertex = vertex();
    const llm = withClaudeRouting(gemini(), claude(outOfCredits()), {
      fallbackModel: FALLBACK,
      vertexClaude: onVertex,
    });
    await expect(
      llm.generateStructuredOutput(
        params('claude-haiku-5-5', { abortSignal: aborted.signal })
      )
    ).rejects.toThrow('invalid_request_error');
    expect(onVertex.generateStructuredOutput).not.toHaveBeenCalled();
  });
});

describe('a Claude fallback model', () => {
  const overloaded = () =>
    new Anthropic.APIError(529, { error: {} }, 'Overloaded', undefined);
  const failing = (failOn: string, err: Error) => {
    const run = vi.fn(async (p: StructuredOutputParams<unknown>) => {
      if (p.model === failOn) throw err;
      return { by: 'claude', model: p.model, effort: p.effort };
    });
    return {
      generateStructuredOutput: run,
      generateStructuredOutputStream: run,
    } as unknown as ClaudeStructuredOutput;
  };
  const ask = (c: ClaudeStructuredOutput, g = gemini()) =>
    withClaudeRouting(g, c, {
      fallbackModel: FALLBACK,
    }).generateStructuredOutputStream(
      params('claude-opus-5-5', {
        claudeFallbackModel: 'claude-sonnet-5-5',
        effort: 'low',
      })
    );

  it('re-runs a failed call on the fallback Claude model before Gemini', async () => {
    const g = gemini();
    const out = await ask(failing('claude-opus-5-5', overloaded()), g);
    expect(out).toEqual({
      by: 'claude',
      model: 'claude-sonnet-5-5',
      effort: undefined,
    });
    expect(g.generateStructuredOutputStream).not.toHaveBeenCalled();
  });

  it('re-runs a bad answer on the fallback Claude model too', async () => {
    const slip = Object.assign(new Error('slip'), { name: 'ZodError' });
    const out = await ask(failing('claude-opus-5-5', slip));
    expect(out).toMatchObject({ model: 'claude-sonnet-5-5' });
  });

  it('keeps the first model and its effort when it answers', async () => {
    const out = await ask(claude());
    expect(out).toMatchObject({ model: 'claude-opus-5-5' });
  });

  it('ends on Gemini when both Claude models fail', async () => {
    const out = await ask(claude(overloaded()));
    expect(out).toEqual({ by: 'gemini-stream', model: FALLBACK });
  });
});

describe('withClaudeRouting', () => {
  it('sends Claude models to Claude and keeps every other call on Gemini', async () => {
    const llm = withClaudeRouting(gemini(), claude(), {
      fallbackModel: FALLBACK,
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'claude', model: 'claude-haiku-5-5' });
    expect(
      await llm.generateStructuredOutput(params('gemini-3.1-flash-lite'))
    ).toEqual({ by: 'gemini', model: 'gemini-3.1-flash-lite' });
  });

  it('re-runs a failed Claude call on the Gemini fallback model', async () => {
    const err = Object.assign(new Error('overloaded'), { status: 529 });
    const llm = withClaudeRouting(gemini(), claude(err), {
      fallbackModel: FALLBACK,
    });
    expect(
      await llm.generateStructuredOutputStream(params('claude-haiku-5-5'))
    ).toEqual({ by: 'gemini-stream', model: FALLBACK });
  });

  it("numbers the fallback attempts after Claude's and marks them as standing in for it", async () => {
    const claudeTwice = {
      generateStructuredOutputStream: vi.fn(
        async (_p: unknown, o?: StreamOptions) => {
          o?.onAttemptStart?.(1);
          o?.onAttemptStart?.(2);
          throw new Error('schema slip twice');
        }
      ),
    } as unknown as ClaudeStructuredOutput;
    const g = gemini();
    vi.mocked(g.generateStructuredOutputStream).mockImplementation(
      async (p, o) => {
        o?.onAttemptStart?.(1);
        o?.onAttemptComplete?.({
          attempt: 1,
          model: p.model,
          error: null,
          inputTokens: 1,
          outputTokens: 1,
          cachedTokens: 0,
          cacheWriteTokens: 0,
          thoughtTokens: 0,
          latencyMs: 10,
        });
        return {} as never;
      }
    );
    const starts: number[] = [];
    const completes: { attempt: number; fallbackFrom?: string }[] = [];
    const llm = withClaudeRouting(g, claudeTwice, { fallbackModel: FALLBACK });
    await llm.generateStructuredOutputStream(params('claude-haiku-5-5'), {
      onAttemptStart: (n) => starts.push(n),
      onAttemptComplete: ({ attempt, fallbackFrom }) =>
        completes.push({ attempt, fallbackFrom }),
    });

    expect(starts).toEqual([1, 2, 3]);
    expect(completes).toEqual([
      { attempt: 3, fallbackFrom: 'claude-haiku-5-5' },
    ]);
  });

  it('does not re-run a call its caller aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const llm = withClaudeRouting(gemini(), claude(new Error('aborted')), {
      fallbackModel: FALLBACK,
    });
    await expect(
      llm.generateStructuredOutput(
        params('claude-haiku-5-5', { abortSignal: controller.signal })
      )
    ).rejects.toThrow('aborted');
  });

  it('runs Claude models on Gemini when there is no Claude client (no API key)', async () => {
    const llm = withClaudeRouting(gemini(), null, { fallbackModel: FALLBACK });
    expect(
      await llm.generateStructuredOutput(params('claude-haiku-5-5'))
    ).toEqual({ by: 'gemini', model: FALLBACK });
  });

  it('routes supported image calls through Claude with Gemini fallback, and keeps unsupported images and embeddings on Gemini', async () => {
    const g = gemini();
    const llm = withClaudeRouting(g, claude(), { fallbackModel: FALLBACK });
    const jpeg = { mimeType: 'image/jpeg', base64Data: 'AA==' };
    const png = { mimeType: 'image/png', base64Data: 'AA==' };
    const heic = { mimeType: 'image/heic', base64Data: 'AA==' };

    expect(
      await llm.generateStructuredOutput(
        params('claude-haiku-5-5', { image: jpeg })
      )
    ).toEqual({ by: 'claude', model: 'claude-haiku-5-5' });
    expect(
      await llm.generateStructuredOutput(
        params('claude-haiku-5-5', { image: png })
      )
    ).toEqual({ by: 'claude', model: 'claude-haiku-5-5' });
    expect(
      await llm.generateStructuredOutput(
        params('claude-haiku-5-5', { image: heic })
      )
    ).toEqual({ by: 'gemini', model: FALLBACK });

    const failingLlm = withClaudeRouting(
      gemini(),
      claude(new Anthropic.AnthropicError('overloaded')),
      { fallbackModel: FALLBACK }
    );
    expect(
      await failingLlm.generateStructuredOutput(
        params('claude-haiku-5-5', { image: jpeg })
      )
    ).toEqual({ by: 'gemini', model: FALLBACK });

    await llm.generateEmbeddingBatch(['x']);
    expect(g.generateEmbeddingBatch).toHaveBeenCalledWith(['x']);
  });

  it('recognizes Claude model ids', () => {
    expect(isClaudeModel('claude-haiku-5-5')).toBe(true);
    expect(isClaudeModel('gemini-3.1-flash-lite')).toBe(false);
  });
});
