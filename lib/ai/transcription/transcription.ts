import { GoogleAuth } from 'google-auth-library';
import { z } from 'zod';
import { meterAttemptSpend } from '@/lib/ai/cost/spend-meter';
import { AppError } from '@/lib/core/errors/app-error';
import { stripInvisible } from '@/lib/core/text/strip-invisible';
import { noSpeech } from './audio';
import { formatTranscript } from './format';

export { prepareRecording } from './audio';

const model = 'gemini-transcribe-1';
const usage = z.object({
  promptTokenCount: z.int().nonnegative().optional(),
  candidatesTokenCount: z.int().nonnegative().optional(),
});
const reply = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.string(),
        content: z
          .object({
            parts: z.array(z.object({ text: z.string().max(4096) })).optional(),
          })
          .optional(),
      })
    )
    .max(1),
  usageMetadata: usage.optional(),
});

let auth: GoogleAuth | undefined;

function unavailable() {
  return new AppError(
    'VOICE_UNAVAILABLE',
    503,
    true,
    'Transcription unavailable.'
  );
}

async function vertexHeaders(project: string, signal: AbortSignal) {
  auth ??= new GoogleAuth({
    scopes: 'https://www.googleapis.com/auth/cloud-platform',
  });
  const headers = new Headers(
    await Promise.race([
      auth.getRequestHeaders(),
      new Promise<never>((_, reject) => {
        signal.throwIfAborted();
        signal.addEventListener('abort', () => reject(unavailable()), {
          once: true,
        });
      }),
    ])
  );
  headers.set('content-type', 'application/json');
  headers.set('x-goog-user-project', project);
  return headers;
}

export async function transcribeMeal(wav: string, clientSignal: AbortSignal) {
  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  if (!project) throw unavailable();
  const signal = AbortSignal.any([clientSignal, AbortSignal.timeout(15000)]);
  let sent = false;
  let tokens: z.infer<typeof usage> | undefined;
  try {
    const headers = await vertexHeaders(project, signal);
    signal.throwIfAborted();
    const url =
      'https://aiplatform.us.rep.googleapis.com/v1/projects/' +
      encodeURIComponent(project) +
      '/locations/us/publishers/google/models/' +
      model +
      ':generateContent';
    sent = true;
    const response = await fetch(url, {
      method: 'POST',
      headers,
      signal,
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType: 'audio/wav', data: wav } }],
          },
        ],
        generationConfig: {
          audioTranscriptionConfig: {
            languageCodes: ['vi-VN', 'en-US'],
            mode: 'VERBATIM',
          },
        },
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.error('[voice] vertex status', response.status);
      throw unavailable();
    }
    const result = reply.parse(await response.json());
    tokens = result.usageMetadata;
    const candidate = result.candidates[0];
    if (candidate?.finishReason !== 'STOP') throw unavailable();
    const raw =
      candidate.content?.parts?.map((part) => part.text).join('') ?? '';
    const text = formatTranscript(stripInvisible(raw));
    if (!/[\p{L}\p{N}]/u.test(text)) throw noSpeech();
    if (text.length > 2000) throw unavailable();
    return text;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw unavailable();
  } finally {
    if (sent) {
      meterAttemptSpend(model, {
        inputTokens: tokens?.promptTokenCount ?? null,
        outputTokens: tokens?.candidatesTokenCount ?? null,
        cachedTokens: null,
        cacheWriteTokens: null,
        thoughtTokens: null,
      });
    }
  }
}
