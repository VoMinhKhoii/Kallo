import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { UserContext } from '@/lib/ai/types/user-context';
import type { AppDb } from '@/lib/infra/db/client';

const analyzeMeal = vi.fn();
const analyzeMealSingleCall = vi.fn();
const settle = vi.fn();
const startPlainRead = vi.fn(() => ({ settle, abort: vi.fn() }));
const holdToPlainRead = vi.fn();

vi.mock('@/lib/ai/pipeline/grounded/orchestrator', () => ({
  analyzeMealV2: analyzeMeal,
}));
vi.mock('@/lib/ai/pipeline/single-call/run', () => ({ analyzeMealSingleCall }));
vi.mock('@/lib/ai/pipeline/plain-read/plain-read', () => ({ startPlainRead }));
vi.mock('@/lib/ai/pipeline/plain-read/hold', () => ({ holdToPlainRead }));

const { isPublishable, runPreciseAnalysis } = await import(
  '../precise-analysis'
);
const { isSingleCallPipelineEnabled } = await import(
  '../config/single-call-flag'
);

const MEAL = { displayedNutrition: { caloriesKcal: 480 } };
const run = (signal = new AbortController().signal) =>
  runPreciseAnalysis({
    rawInput: '1 tô phở bò',
    userContext: {} as UserContext,
    db: {} as AppDb,
    gemini: {} as GeminiClient,
    signal,
  });

beforeEach(() => {
  vi.clearAllMocks();
  analyzeMealSingleCall.mockResolvedValue({ success: true, data: MEAL });
  analyzeMeal.mockResolvedValue({ success: true, data: MEAL });
  settle.mockResolvedValue(null);
  holdToPlainRead.mockReturnValue({ result: MEAL, outcome: 'no_read' });
});
afterEach(() => vi.unstubAllEnvs());

describe('the single-call switch', () => {
  it('is on unless the environment turns it off', () => {
    expect(isSingleCallPipelineEnabled({})).toBe(true);
    expect(
      isSingleCallPipelineEnabled({ SINGLE_CALL_PIPELINE_ENABLED: 'false' })
    ).toBe(false);
    expect(
      isSingleCallPipelineEnabled({ SINGLE_CALL_PIPELINE_ENABLED: 'true' })
    ).toBe(true);
  });

  it('runs the single call alone when on: no pipeline, no plain read', async () => {
    vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', 'true');
    const { response, hold } = await run();
    expect(analyzeMealSingleCall).toHaveBeenCalledTimes(1);
    expect(analyzeMeal).not.toHaveBeenCalled();
    expect(startPlainRead).not.toHaveBeenCalled();
    expect(response).toEqual({ success: true, data: MEAL });
    expect(hold).toMatchObject({
      outcome: 'within_band',
      appKcal: 480,
      readKcal: 480,
      factor: 1,
      gramsFactor: 1,
    });
    expect(isPublishable(hold)).toBe(true);
  });

  it('passes the abort signal and the diagnostics callback to the single call', async () => {
    vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', 'true');
    const signal = new AbortController().signal;
    const onDiagnostics = vi.fn();
    await runPreciseAnalysis({
      rawInput: '1 tô phở bò',
      userContext: {} as UserContext,
      db: {} as AppDb,
      gemini: {} as GeminiClient,
      signal,
      onDiagnostics,
    });
    expect(analyzeMealSingleCall.mock.calls[0][5]).toMatchObject({
      signal,
      onDiagnostics,
    });
  });

  it('reports a meal without calories as not publishable', async () => {
    vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', 'true');
    analyzeMealSingleCall.mockResolvedValue({
      success: true,
      data: { displayedNutrition: { caloriesKcal: 0 } },
    });
    const { hold } = await run();
    expect(hold?.outcome).toBe('no_calories');
    expect(isPublishable(hold)).toBe(false);
  });

  it('returns a failed single call as it is, with no hold', async () => {
    vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', 'true');
    const failure = { success: false, error: { code: 'api_error' } };
    analyzeMealSingleCall.mockResolvedValue(failure);
    expect(await run()).toEqual({ response: failure, hold: null });
  });

  it('falls back to the grounded pipeline and the plain read when off', async () => {
    vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', 'false');
    await run();
    expect(analyzeMealSingleCall).not.toHaveBeenCalled();
    expect(analyzeMeal).toHaveBeenCalledTimes(1);
    expect(startPlainRead).toHaveBeenCalledTimes(1);
    expect(holdToPlainRead).toHaveBeenCalled();
  });
});
