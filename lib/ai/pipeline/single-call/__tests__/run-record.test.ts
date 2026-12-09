import { describe, expect, it, vi } from 'vitest';
import type { AnalyzeMealTraceContext } from '@/lib/ai/pipeline/analyze-meal';
import {
  buildPipelineRunRow,
  writePipelineRun,
} from '@/lib/ai/pipeline/telemetry/run-telemetry';
import { assembleSingleCall } from '../assemble';
import { recordSingleCallRun } from '../run-record';
import { shapeAnswer } from '../shape';
import { dish, user } from './fixtures';

vi.mock('@/lib/ai/pipeline/telemetry/run-telemetry', () => ({
  buildPipelineRunRow: vi.fn((args) => args),
  writePipelineRun: vi.fn(async () => {}),
}));

describe('recordSingleCallRun', () => {
  it('records identity failures by flat index and attributes the second stage to Haiku', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const userContext = user();
    const shaped = shapeAnswer(
      { isFood: true, mealSlot: null, dishes: [dish()] },
      'chicken',
      'en'
    );
    const result = assembleSingleCall({
      ...shaped,
      rows: [{ tier: 3, row: null }],
      rawInput: 'chicken',
      userContext,
      vesselEnabled: false,
    });
    const trace = {
      userId: 'user',
      requestId: 'request',
      db: {},
    } as AnalyzeMealTraceContext;
    recordSingleCallRun({
      trace,
      userContext,
      model: 'claude-opus-5-5',
      result,
      totalMs: 5000,
      providerRetries: 0,
      languageRetries: 0,
      withoutVectorSearch: 1,
      identityFailures: [{ ingredientIndex: 0, error: 'Error: timed out' }],
    });
    expect(buildPipelineRunRow).toHaveBeenCalledWith(
      expect.objectContaining({
        modelCall1: 'claude-opus-5-5',
        modelCall2: 'claude-haiku-5-5',
        anomalyTypes: [
          'single_call_run',
          'matching_without_vector_search',
          'identity_check_failed:0:Error: timed out',
        ],
      })
    );
    expect(writePipelineRun).toHaveBeenCalledWith(
      trace.db,
      expect.objectContaining({ pipelineVersion: 'single' })
    );
  });
});
