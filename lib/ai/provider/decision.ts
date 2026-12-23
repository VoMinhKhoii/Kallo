import { GoogleAuth } from 'google-auth-library';
import { z } from 'zod';
import { createAttemptObserver, createAttemptState } from './attempt-trace';
import type { GeminiProviderConfig } from './client';
import type { StreamOptions } from './types';

export type DecisionQuestion =
  | { type: 'choice'; instructions: string; criteria: Record<string, string> }
  | {
      type: 'noul';
      instructions: string;
      criteria: { true_description: string; false_description: string };
    };

const answerSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('choice'),
    probabilities: z.record(z.string(), z.number()),
  }),
  z.object({ type: z.literal('noul'), noul: z.number() }),
]);
const responseSchema = z.object({
  answers: z.record(z.string(), answerSchema).optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});
const usageSchema = z.object({
  usage: z.object({ total_input_tokens: z.number() }),
});
const errorSchema = z.object({ error: z.object({ code: z.unknown() }) });

const BLOCKED_CODES: unknown[] = [
  'safety',
  'prohibited_content',
  'blocklist',
  'content_blocked',
];

export type DecisionAnswers = Record<string, z.infer<typeof answerSchema>>;
export type Decision =
  | { blocked: true }
  | { blocked: false; answers: DecisionAnswers };

let auth: GoogleAuth | undefined;

async function endpoint(
  config: GeminiProviderConfig
): Promise<{ url: string; headers: Headers }> {
  if (config.provider === 'ai-studio') {
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/decisions',
      headers: new Headers({ 'x-goog-api-key': config.apiKey }),
    };
  }
  auth ??= new GoogleAuth({
    scopes: 'https://www.googleapis.com/auth/cloud-platform',
  });
  return {
    url: `https://aiplatform.googleapis.com/v1beta1/projects/${config.project}/locations/global/decisions`,
    headers: new Headers(await auth.getRequestHeaders()),
  };
}

function stopped(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, { once: true });
  });
}

export async function decide(args: {
  config: GeminiProviderConfig;
  model: string;
  input: string;
  questions: Record<string, DecisionQuestion>;
  signal: AbortSignal;
  onAttemptComplete?: StreamOptions['onAttemptComplete'];
}): Promise<Decision> {
  const { config, model, input, questions, signal, onAttemptComplete } = args;
  const state = createAttemptState();
  state.usage = { promptTokenCount: 0, candidatesTokenCount: 0 };
  const observe = createAttemptObserver({
    model,
    maxRetries: 1,
    state,
    onAttemptComplete,
  });
  const startedAt = Date.now();
  try {
    const { url, headers } = await Promise.race([
      endpoint(config),
      stopped(signal),
    ]);
    headers.set('content-type', 'application/json');
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, input, questions }),
      signal,
    });
    const body: unknown = await response.json();
    state.usage.promptTokenCount =
      usageSchema.safeParse(body).data?.usage.total_input_tokens ?? 0;
    const decision = readDecision(response, body);
    state.accumulated = JSON.stringify(decision);
    observe(1, startedAt, decision, null);
    return decision;
  } catch (error) {
    observe(1, startedAt, null, error);
    throw error;
  }
}

function readDecision(response: Response, body: unknown): Decision {
  if (!response.ok) {
    const code = errorSchema.safeParse(body).data?.error.code;
    if (BLOCKED_CODES.includes(code)) return { blocked: true };
    throw new Error(`Decision request failed with status ${response.status}`);
  }
  const { answers, promptFeedback } = responseSchema.parse(body);
  if (promptFeedback?.blockReason) return { blocked: true };
  if (!answers) throw new Error('Decision response held no answers');
  return { blocked: false, answers };
}
