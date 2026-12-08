import { safeError } from '@/lib/core/errors/safe-error';
import 'server-only';
import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { readBooleanEnv } from '@/lib/ai/pipeline/config/feature-flags';
import { cloudTrace } from '@/lib/ai/pipeline/telemetry/cloud-trace/cloud-trace';
import type { AppDb } from '@/lib/infra/db/client';
import { promptVersions } from '@/lib/infra/db/schema';

const enabled = () => readBooleanEnv('PIPELINE_TRACE_ENABLED', false);
const cache = new Map<string, string>();

export function hashPromptBuilder(
  builder: (...a: unknown[]) => string
): string {
  return createHash('sha256').update(builder.toString()).digest('hex');
}

export async function recordPromptVersion(args: {
  db: AppDb;
  name: string;
  builder: (...a: unknown[]) => string;
  templateSample: string | (() => string);
  model: string;
}): Promise<string | null> {
  if (!enabled()) return null;
  const codeHash = hashPromptBuilder(args.builder);
  const key = `${args.name}:${codeHash}`;
  const cached = cache.get(key);
  if (cached) return cached;
  try {
    const sample =
      typeof args.templateSample === 'function'
        ? args.templateSample()
        : args.templateSample;
    const inserted = await args.db
      .insert(promptVersions)
      .values({
        name: args.name,
        codeHash,
        templateSample: sample,
        model: args.model,
        gitSha:
          process.env.GIT_COMMIT_SHA ??
          process.env.VERCEL_GIT_COMMIT_SHA ??
          null,
      })
      .onConflictDoNothing({
        target: [promptVersions.name, promptVersions.codeHash],
      })
      .returning({ id: promptVersions.id });
    let id = inserted[0]?.id;
    if (!id) {
      const found = await args.db
        .select({
          id: promptVersions.id,
        })
        .from(promptVersions)
        .where(
          and(
            eq(promptVersions.name, args.name),
            eq(promptVersions.codeHash, codeHash)
          )
        )
        .limit(1);
      id = found[0]?.id;
    }
    if (id) {
      cache.set(key, id);
    }
    return id ?? null;
  } catch (e) {
    console.error('[trace] recordPromptVersion failed', safeError(e));
    return null;
  }
}

export interface StageLogArgs {
  db: AppDb;
  requestId: string;
  stageLogId: string;
  stage: 'decomposition' | 'matching' | 'nutrition' | 'assembly';
  stageIndex: number;
  inputJson: unknown;
  outputJson: unknown;
  status: 'success' | 'error' | 'skipped';
  error?: string;
  durationMs: number;
}

export function logStage(a: StageLogArgs): void {
  cloudTrace.emit(a.requestId, 'stage', {
    stage: a.stage,
    index: a.stageIndex,
    startedAt: new Date(Date.now() - a.durationMs).toISOString(),
    durationMs: a.durationMs,
    status: a.status,
    error: a.error ?? null,
    input: a.inputJson,
    output: a.outputJson,
  });
}

export interface LlmCallArgs {
  db: AppDb;
  requestId: string;
  stageLogId: string;
  promptVersionId: string | Promise<string | null>;
  model: string;
  promptRendered: string;
  responseRaw: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
  attempt: number;
  error?: string;
  metadata?: LlmCallMetadataArgs;
}

export interface LlmCallMetadataArgs {
  provider?: string | null;
  region?: string | null;
  cacheStatus?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  cachedTokens?: number | null;
  thoughtTokens?: number | null;
  promptChars?: number | null;
  schemaChars?: number | null;
}

export function logLlmCall(_a: LlmCallArgs): void {}

export function _resetPromptVersionCacheForTests() {
  cache.clear();
}

export interface BuildLlmStageTraceContext {
  requestId: string;
  db: AppDb;
  promptVersionsUsed: Map<string, string>;
}

export function buildLlmStageTrace(args: {
  trace: BuildLlmStageTraceContext | undefined;
  stageLogId: string;
  name:
    | 'decomposition'
    | 'nutrition'
    | 'decomposition-grounded'
    | 'decomposition-grounded:global'
    | 'grounded-estimation'
    | 'grounded-estimation:global';
  builder: (...a: unknown[]) => string;
  templateSample: string | (() => string);
  model: string;
}):
  | {
      db: AppDb;
      requestId: string;
      stageLogId: string;
      promptVersionId: string | Promise<string | null>;
      promptRendered: string;
    }
  | undefined {
  if (!args.trace || !enabled()) return undefined;
  const traceCtx = args.trace;
  let resolvedPromptVersionId: string | null = null;
  const pvIdPromise = recordPromptVersion({
    db: traceCtx.db,
    name: args.name,
    builder: args.builder,
    templateSample: args.templateSample,
    model: args.model,
  }).then((pvId) => {
    if (pvId) {
      resolvedPromptVersionId = pvId;
      traceCtx.promptVersionsUsed.set(args.name, pvId);
    }
    return pvId;
  });
  return {
    db: traceCtx.db,
    requestId: traceCtx.requestId,
    stageLogId: args.stageLogId,
    get promptVersionId() {
      return resolvedPromptVersionId ?? pvIdPromise;
    },
    promptRendered:
      typeof args.templateSample === 'function' ? '' : args.templateSample,
  };
}
