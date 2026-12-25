import type { ThinkingLevel } from '@google/genai';
import type { ZodType } from 'zod';
import type { CacheTtl } from '@/lib/ai/cost/pricing';

export interface StructuredOutputParams<T> {
  schema: ZodType<T>;
  systemPrompt: string;
  userMessage: string;
  image?: { mimeType: string; base64Data: string };
  model: string;
  temperature?: number;
  topP?: number;
  topK?: number;
  thinkingConfig?: { thinkingLevel?: ThinkingLevel };
  abortSignal?: AbortSignal;
  cacheSystemPrompt?: boolean | CacheTtl;
  claudeStepTimeoutMs?: number;
  /** Fixes known value slips in a streamed answer before the schema parse. */
  repair?: (raw: unknown) => unknown;
  effort?: 'low' | 'medium' | 'high';
  claudeFallbackModel?: string;
}

export interface GeminiCallTrace {
  stageLogId: string;
  promptVersionId: string | Promise<string | null>;
}

/** Billable token counts one attempt reported; null where none were sent. */
export interface AttemptTokens {
  inputTokens: number | null;
  /** Visible response tokens (`candidatesTokenCount`) — excludes thinking. */
  outputTokens: number | null;
  /** Subset of `inputTokens` served from the provider cache (cached rate). */
  cachedTokens: number | null;
  /** Subset of `inputTokens` written to Claude's cache. */
  cacheWriteTokens: number | null;
  cacheWriteTtl?: CacheTtl;
  /** Thinking tokens (`thoughtsTokenCount`), billed at the output rate. */
  thoughtTokens: number | null;
}

export interface GeminiAttemptMetadata extends AttemptTokens {
  response?: string | null;
  stage?: string;
  promptHash?: string;
  promptVersionId?: string | null;
  attempt: number;
  model: string;
  error: unknown;
  /** Wall time of this one attempt, start to answer or failure. */
  latencyMs: number;
  /** Set on a Gemini attempt that re-ran a failed Claude call: the Claude model. */
  fallbackFrom?: string;
}

/** Per-attempt hooks for a non-streamed structured-output call. */
export interface StructuredOutputOptions {
  onAttemptComplete?: (metadata: GeminiAttemptMetadata) => void;
}

export interface StreamOptions {
  onAttemptStart?: (attempt: number) => void;
  onAttemptComplete?: (metadata: GeminiAttemptMetadata) => void;
  onChunk?: (accumulated: string) => void;
  trace?: GeminiCallTrace;
}

export interface GeminiClient {
  generateStructuredOutput<T>(
    params: StructuredOutputParams<T>,
    opts?: StructuredOutputOptions
  ): Promise<T>;
  generateStructuredOutputStream<T>(
    params: StructuredOutputParams<T>,
    opts?: StreamOptions
  ): Promise<T>;
  generateEmbedding(text: string): Promise<number[]>;
  generateEmbeddingBatch(texts: string[]): Promise<number[][]>;
}
