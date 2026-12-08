import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppDb } from '@/lib/infra/db/client';

vi.mock('server-only', () => ({}));

const emitSpy = vi.fn();
vi.mock('@/lib/ai/pipeline/telemetry/cloud-trace/cloud-trace', () => ({
  cloudTrace: { emit: emitSpy },
}));

let recordPromptVersion: typeof import('@/lib/ai/pipeline/telemetry/trace').recordPromptVersion;
let logStage: typeof import('@/lib/ai/pipeline/telemetry/trace').logStage;
let logLlmCall: typeof import('@/lib/ai/pipeline/telemetry/trace').logLlmCall;
let buildLlmStageTrace: typeof import('@/lib/ai/pipeline/telemetry/trace').buildLlmStageTrace;
let _resetPromptVersionCacheForTests: typeof import('@/lib/ai/pipeline/telemetry/trace')._resetPromptVersionCacheForTests;

function makeReturningMock(rows: { id: string }[]) {
  const returning = vi.fn().mockResolvedValue(rows);
  const onConflictDoNothing = vi.fn().mockReturnValue({ returning });
  const values = vi.fn().mockReturnValue({ onConflictDoNothing });
  return {
    insert: vi.fn().mockReturnValue({ values }),
    values,
    onConflictDoNothing,
    returning,
  };
}

beforeEach(async () => {
  vi.stubEnv('PIPELINE_TRACE_ENABLED', 'true');
  emitSpy.mockReset();
  vi.resetModules();
  const mod = await import('@/lib/ai/pipeline/telemetry/trace');
  recordPromptVersion = mod.recordPromptVersion;
  logStage = mod.logStage;
  logLlmCall = mod.logLlmCall;
  buildLlmStageTrace = mod.buildLlmStageTrace;
  _resetPromptVersionCacheForTests = mod._resetPromptVersionCacheForTests;
  _resetPromptVersionCacheForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('recordPromptVersion — cache', () => {
  it('returns the same id on second call without hitting DB again', async () => {
    const mock = makeReturningMock([{ id: 'pv-1' }]);
    const db = { ...mock, select: vi.fn() } as unknown as AppDb;
    const builder = () => 'template';

    const id1 = await recordPromptVersion({
      db,
      name: 'test',
      builder,
      templateSample: 'tpl',
      model: 'gpt-4',
    });
    const id2 = await recordPromptVersion({
      db,
      name: 'test',
      builder,
      templateSample: 'tpl',
      model: 'gpt-4',
    });

    expect(id1).toBe('pv-1');
    expect(id2).toBe('pv-1');
    expect(mock.insert).toHaveBeenCalledTimes(1);
  });

  it('evaluates a lazy templateSample thunk only on cache miss when enabled', async () => {
    const mock = makeReturningMock([{ id: 'pv-lazy' }]);
    const db = { ...mock, select: vi.fn() } as unknown as AppDb;
    const builder = () => 'lazy-template';
    const sample = vi.fn(() => 'static-sample');

    await recordPromptVersion({
      db,
      name: 'lazy-test',
      builder,
      templateSample: sample,
      model: 'gpt-4',
    });
    await recordPromptVersion({
      db,
      name: 'lazy-test',
      builder,
      templateSample: sample,
      model: 'gpt-4',
    });
    expect(sample).toHaveBeenCalledTimes(1);

    vi.stubEnv('PIPELINE_TRACE_ENABLED', 'false');
    const disabledSample = vi.fn(() => 'never');
    await recordPromptVersion({
      db,
      name: 'lazy-disabled',
      builder,
      templateSample: disabledSample,
      model: 'gpt-4',
    });
    expect(disabledSample).not.toHaveBeenCalled();
  });

  it('skips prompt_versions registration when PIPELINE_TRACE_ENABLED is false', async () => {
    vi.stubEnv('PIPELINE_TRACE_ENABLED', 'false');
    const mock = makeReturningMock([{ id: 'pv-d1' }]);
    const db = { ...mock, select: vi.fn() } as unknown as AppDb;
    const promptVersionsUsed = new Map<string, string>();

    const id = await recordPromptVersion({
      db,
      name: 'grounded-estimation',
      builder: () => 'template',
      templateSample: 'tpl',
      model: 'claude-haiku-5-5',
    });
    const callTrace = buildLlmStageTrace({
      trace: { db, requestId: 'req-1', promptVersionsUsed },
      stageLogId: 'stage-1',
      name: 'grounded-estimation',
      builder: () => 'template',
      templateSample: 'tpl',
      model: 'claude-haiku-5-5',
    });

    expect(id).toBeNull();
    expect(callTrace).toBeUndefined();
    expect(mock.insert).not.toHaveBeenCalled();
  });
});

describe('recordPromptVersion — no negative cache', () => {
  it('returns null on DB failure and retries on next call', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const failReturning = vi.fn().mockRejectedValue(new Error('db down'));
    const failOnConflict = vi
      .fn()
      .mockReturnValue({ returning: failReturning });
    const failValues = vi
      .fn()
      .mockReturnValue({ onConflictDoNothing: failOnConflict });
    const failInsert = vi.fn().mockReturnValue({ values: failValues });

    const failDb = { insert: failInsert, select: vi.fn() } as unknown as AppDb;
    const builder = () => 'template';

    const id1 = await recordPromptVersion({
      db: failDb,
      name: 'retry-test',
      builder,
      templateSample: 'tpl',
      model: 'gpt-4',
    });
    expect(id1).toBeNull();
    expect(consoleError).toHaveBeenCalled();

    const workingMock = makeReturningMock([{ id: 'pv-retry' }]);
    const workingDb = { ...workingMock, select: vi.fn() } as unknown as AppDb;

    const id2 = await recordPromptVersion({
      db: workingDb,
      name: 'retry-test',
      builder,
      templateSample: 'tpl',
      model: 'gpt-4',
    });
    expect(id2).toBe('pv-retry');
    expect(workingMock.insert).toHaveBeenCalledTimes(1);
  });
});

describe('logStage and logLlmCall — D1-only traces', () => {
  it('logStage emits to cloudTrace without writing to Postgres', () => {
    const insert = vi.fn();
    const db = { insert } as unknown as AppDb;

    logStage({
      db,
      requestId: 'req-1',
      stageLogId: 'stage-log-abc',
      stage: 'decomposition',
      stageIndex: 0,
      inputJson: { raw: 'food' },
      outputJson: { parsed: true },
      status: 'success',
      durationMs: 42,
    });

    expect(insert).not.toHaveBeenCalled();
    expect(emitSpy).toHaveBeenCalledWith(
      'req-1',
      'stage',
      expect.objectContaining({
        stage: 'decomposition',
        index: 0,
        status: 'success',
        durationMs: 42,
      })
    );
  });

  it('logLlmCall does not write to Postgres', () => {
    const insert = vi.fn();
    const db = { insert } as unknown as AppDb;

    logLlmCall({
      db,
      requestId: 'req-1',
      stageLogId: 'sl-1',
      promptVersionId: 'pv-1',
      model: 'gpt-4',
      promptRendered: 'hello',
      responseRaw: null,
      inputTokens: 12,
      outputTokens: 34,
      latencyMs: 100,
      attempt: 1,
    });

    expect(insert).not.toHaveBeenCalled();
  });

  it('buildLlmStageTrace records promptVersionsUsed for D1 traces', async () => {
    const mock = makeReturningMock([{ id: 'pv-1' }]);
    const db = { ...mock, select: vi.fn() } as unknown as AppDb;
    const promptVersionsUsed = new Map<string, string>();

    const callTrace = buildLlmStageTrace({
      trace: { db, requestId: 'req-1', promptVersionsUsed },
      stageLogId: 'stage-1',
      name: 'grounded-estimation',
      builder: () => 'template',
      templateSample: 'tpl',
      model: 'claude-haiku-5-5',
    });

    expect(callTrace).toBeDefined();
    expect(await callTrace?.promptVersionId).toBe('pv-1');
    expect(promptVersionsUsed.get('grounded-estimation')).toBe('pv-1');
  });
});

describe('recordPromptVersion — cache keyed by (name, hash)', () => {
  it('different builders for same name yield different ids', async () => {
    let callCount = 0;
    const returningFn = vi.fn().mockImplementation(() => {
      callCount++;
      return Promise.resolve([{ id: callCount === 1 ? 'pv-A' : 'pv-B' }]);
    });
    const onConflictDoNothing = vi
      .fn()
      .mockReturnValue({ returning: returningFn });
    const values = vi.fn().mockReturnValue({ onConflictDoNothing });
    const insert = vi.fn().mockReturnValue({ values });
    const db = { insert, select: vi.fn() } as unknown as AppDb;

    const idA = await recordPromptVersion({
      db,
      name: 'same-name',
      builder: () => 'template A',
      templateSample: 'tpl',
      model: 'gpt-4',
    });
    const idB = await recordPromptVersion({
      db,
      name: 'same-name',
      builder: () => 'template B',
      templateSample: 'tpl',
      model: 'gpt-4',
    });

    expect(idA).toBe('pv-A');
    expect(idB).toBe('pv-B');
    expect(insert).toHaveBeenCalledTimes(2);
  });
});
