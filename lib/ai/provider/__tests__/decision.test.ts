import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runMetered } from '@/lib/ai/cost/spend-meter';
import { decide } from '../decision';
import type { GeminiProviderConfig } from '../provider';

const signIn = vi.hoisted(() => vi.fn());
vi.mock('google-auth-library', () => ({
  GoogleAuth: class {
    getRequestHeaders = signIn;
  },
}));

const fetchMock = vi.fn();
const answers = { isFood: { type: 'noul', noul: 0.98, confidence: 0.98 } };
const usage = { total_input_tokens: 1_000_000 };
const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

function ask(
  config: GeminiProviderConfig = { provider: 'ai-studio', apiKey: 'test' },
  onAttemptComplete = vi.fn(),
  signal = new AbortController().signal
) {
  return decide({
    config,
    model: 'gemini-decision-2',
    input: 'phở bò',
    questions: {
      isFood: {
        type: 'noul',
        instructions: 'Is it food?',
        criteria: { true_description: 'Yes.', false_description: 'No.' },
      },
    },
    signal,
    onAttemptComplete,
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  signIn
    .mockReset()
    .mockResolvedValue(new Headers({ authorization: 'Bearer test' }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('decide', () => {
  it('returns the answers and meters the input tokens', async () => {
    reply({ answers, usage });
    const record = vi.fn();
    const onAttemptComplete = vi.fn();
    const decision = await runMetered({ record }, () =>
      ask(undefined, onAttemptComplete)
    );
    expect(decision).toEqual({
      blocked: false,
      answers: { isFood: { type: 'noul', noul: 0.98 } },
    });
    expect(record).toHaveBeenCalledWith(0.1);
    expect(onAttemptComplete.mock.calls[0][0]).toMatchObject({
      model: 'gemini-decision-2',
      inputTokens: 1_000_000,
      error: null,
    });
  });

  it('calls Vertex AI in the configured project, signed in as the server', async () => {
    reply({ answers, usage });
    await ask({ provider: 'vertex', project: 'p1', location: 'global' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://aiplatform.googleapis.com/v1beta1/projects/p1/locations/global/decisions'
    );
    expect(init.headers.get('authorization')).toBe('Bearer test');
  });

  it.each([
    ['AI Studio', { error: { code: 'prohibited_content' } }, 400],
    ['Vertex AI', { promptFeedback: { blockReason: 'SAFETY' } }, 200],
  ])('reads a text %s blocks as blocked', async (_, body, status) => {
    reply(body, status);
    expect(await ask()).toEqual({ blocked: true });
  });

  it('stops waiting for a sign-in that outlasts the deadline', async () => {
    signIn.mockReturnValue(new Promise(() => undefined));
    await expect(
      ask(
        { provider: 'vertex', project: 'p1', location: 'global' },
        undefined,
        AbortSignal.timeout(10)
      )
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('counts the tokens of a response it cannot use', async () => {
    reply({ usage });
    const record = vi.fn();
    await expect(runMetered({ record }, () => ask())).rejects.toThrow();
    expect(record).toHaveBeenCalledWith(0.1);
  });

  it.each([
    ['a rate limit', { error: { code: 429 } }, 429],
    ['an empty response', {}, 200],
  ])(
    'throws on %s, reported as an attempt that cost nothing',
    async (_, body, status) => {
      reply(body, status);
      const record = vi.fn();
      const onAttemptComplete = vi.fn();
      await expect(
        runMetered({ record }, () => ask(undefined, onAttemptComplete))
      ).rejects.toThrow();
      expect(record).toHaveBeenCalledWith(0);
      expect(onAttemptComplete.mock.calls[0][0].error).toBeInstanceOf(Error);
    }
  );
});
