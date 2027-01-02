/**
 * Live per-1M-token USD rates for the models we call.
 *
 * Sources: https://ai.google.dev/gemini-api/docs/pricing (paid tier, text
 * input), read 2026-09-25 — Vertex bills the same list rates for these
 * models; https://platform.claude.com/docs/en/about-claude/pricing, read
 * 2026-12-17 (Claude: prompts up to 100k tokens).
 * https://cloud.google.com/model-garden/partner-models/pricing, read 2026-12-17
 * (Claude on the global Vertex endpoint).
 * Re-check the page when a model is added or a cost number looks wrong — a
 * stale rate silently skews every cost report built on this file.
 */
export interface ModelRate {
  inputPerMTokUsd: number;
  /** Rate for prompt tokens served from the (implicit or explicit) cache. */
  cachedInputPerMTokUsd: number;
  /** Rate for response tokens, thinking tokens included. */
  outputPerMTokUsd: number;
}

/** Added to a model's name for the calls that ran on Vertex AI's Claude. */
export const VERTEX_RATE_SUFFIX = '@vertex';

const haiku = {
  inputPerMTokUsd: 0.1,
  cachedInputPerMTokUsd: 0.01,
  outputPerMTokUsd: 0.5,
};
const opus = {
  inputPerMTokUsd: 4,
  cachedInputPerMTokUsd: 0.2,
  outputPerMTokUsd: 20,
};
const sonnet = {
  inputPerMTokUsd: 2,
  cachedInputPerMTokUsd: 0.1,
  outputPerMTokUsd: 10,
};

export const MODEL_RATES: Record<string, ModelRate> = {
  'gemini-transcribe-1': {
    inputPerMTokUsd: 1.25,
    cachedInputPerMTokUsd: 0,
    outputPerMTokUsd: 7.5,
  },
  'gemini-3.1-flash-lite': {
    inputPerMTokUsd: 0.25,
    cachedInputPerMTokUsd: 0.025,
    outputPerMTokUsd: 1.5,
  },
  // Google's named replacement for 3.1-flash-lite (shutdown 2027-05-07).
  'gemini-3.5-flash-lite': {
    inputPerMTokUsd: 0.3,
    cachedInputPerMTokUsd: 0.03,
    outputPerMTokUsd: 2.5,
  },
  'gemini-3.6-flash': {
    inputPerMTokUsd: 0.75,
    cachedInputPerMTokUsd: 0.075,
    outputPerMTokUsd: 3.75,
  },
  'gemini-3-flash-preview': {
    inputPerMTokUsd: 0.5,
    cachedInputPerMTokUsd: 0.05,
    outputPerMTokUsd: 3.0,
  },
  'gemini-2.5-flash-lite': {
    inputPerMTokUsd: 0.1,
    cachedInputPerMTokUsd: 0.01,
    outputPerMTokUsd: 0.4,
  },
  'gemini-2.5-flash': {
    inputPerMTokUsd: 0.3,
    cachedInputPerMTokUsd: 0.03,
    outputPerMTokUsd: 2.5,
  },
  'gemini-decision-2': {
    inputPerMTokUsd: 0.1,
    cachedInputPerMTokUsd: 0.1,
    outputPerMTokUsd: 0,
  },
  'claude-haiku-5-5': haiku,
  [`claude-haiku-5-5${VERTEX_RATE_SUFFIX}`]: haiku,
  'claude-opus-5-5': opus,
  [`claude-opus-5-5${VERTEX_RATE_SUFFIX}`]: opus,
  'claude-sonnet-5-5': sonnet,
  [`claude-sonnet-5-5${VERTEX_RATE_SUFFIX}`]: sonnet,
};

const WRITE_RATE = { '5m': 1.25, '1h': 2 };
export type CacheTtl = keyof typeof WRITE_RATE;

/** The token counts one attempt was billed for, as the budget row stores them. */
export interface BilledTokens {
  /** Every prompt token, cached reads and cache writes included. */
  inputTokens: number;
  /** Part of `inputTokens` read from the cache. */
  cachedTokens: number;
  /** Part of `inputTokens` written to the cache. */
  cacheWriteTokens: number;
  cacheWriteTtl?: CacheTtl;
  outputTokens: number;
  /** Billed at the output rate, on top of `outputTokens`. */
  thoughtTokens: number;
}

/** USD for one attempt, or null for a model missing from the rate card. */
export function attemptCostUsd(
  model: string,
  tokens: BilledTokens
): number | null {
  const rate = MODEL_RATES[model];
  if (!rate) return null;
  const { inputTokens, cachedTokens, cacheWriteTokens } = tokens;
  const freshInput = Math.max(0, inputTokens - cachedTokens - cacheWriteTokens);
  return (
    (freshInput * rate.inputPerMTokUsd +
      cachedTokens * rate.cachedInputPerMTokUsd +
      cacheWriteTokens *
        rate.inputPerMTokUsd *
        WRITE_RATE[tokens.cacheWriteTtl ?? '1h'] +
      (tokens.outputTokens + tokens.thoughtTokens) * rate.outputPerMTokUsd) /
    1e6
  );
}
