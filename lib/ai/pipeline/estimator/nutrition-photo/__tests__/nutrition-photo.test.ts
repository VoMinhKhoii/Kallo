import { ThinkingLevel } from '@google/genai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGenerateStructuredOutput, mockCreatePipelineLlm, mockRecorder } =
  vi.hoisted(() => {
    const mockGenerateStructuredOutput = vi.fn();
    const mockCreatePipelineLlm = vi.fn(() => ({
      generateStructuredOutput: mockGenerateStructuredOutput,
    }));
    const mockRecorder = vi.fn(() => vi.fn());
    return {
      mockGenerateStructuredOutput,
      mockCreatePipelineLlm,
      mockRecorder,
    };
  });

vi.mock('@/lib/ai/provider/provider', () => ({
  resolveGeminiProvider: vi.fn(() => ({
    provider: 'aistudio',
    apiKey: 'test-key',
  })),
  createPipelineLlm: mockCreatePipelineLlm,
}));

vi.mock('@/lib/ai/pipeline/telemetry/budget', () => ({
  LABEL_OCR_BUDGET_ROUTE: 'nutrition-label-ocr',
  createBudgetAttemptRecorder: mockRecorder,
}));

vi.mock('@/lib/infra/db/client', () => ({ db: {} }));

import { scanNutritionPhoto } from '../nutrition-photo';

const menuCard = {
  photoKind: 'menu_card',
  productName: 'Chicken Bowl',
  evidence: '450 kcal P 38g C 42g F 12g',
  confidence: 'high',
  basis: 'per_serving',
  servingSizeValue: '',
  servingSizeUnit: '',
  servingSizeDescription: '',
  servingsPerContainer: '',
  netContentValue: '',
  netContentUnit: '',
  values: [
    { column: 'per_serving', nutrient: 'calories', value: '450', unit: 'kcal' },
    { column: 'per_serving', nutrient: 'proteinGrams', value: '38', unit: 'g' },
    { column: 'per_serving', nutrient: 'carbsGrams', value: '42', unit: 'g' },
    { column: 'per_serving', nutrient: 'fatGrams', value: '12', unit: 'g' },
  ],
  estimate: {
    basis: 'none',
    calories: 0,
    proteinGrams: 0,
    carbsGrams: 0,
    fatGrams: 0,
  },
};

function attempt(model: string, error: Error | null, attemptNumber = 1) {
  return {
    attempt: attemptNumber,
    model,
    error,
    inputTokens: error ? null : 1800,
    outputTokens: error ? null : 220,
    cachedTokens: 0,
    cacheWriteTokens: 0,
    thoughtTokens: 0,
    latencyMs: 900,
  };
}

describe('scanNutritionPhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads on Sonnet with Gemini Flash-Lite as the last fallback', async () => {
    mockGenerateStructuredOutput.mockImplementation(async (params, opts) => {
      opts?.onAttemptComplete?.(attempt(params.model, null));
      return menuCard;
    });

    const resolved: string[] = [];
    const label = await scanNutritionPhoto({
      imageBase64: '/9j/4AAQ',
      mimeType: 'image/jpeg',
      allowEstimate: true,
      onModelResolved: (model) => resolved.push(model),
    });

    expect(mockCreatePipelineLlm).toHaveBeenCalledWith(expect.any(Object), {
      fallbackModel: 'gemini-3.1-flash-lite',
    });
    expect(mockGenerateStructuredOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'claude-sonnet-5-5',
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        image: { mimeType: 'image/jpeg', base64Data: '/9j/4AAQ' },
      }),
      expect.any(Object)
    );
    expect(mockRecorder).toHaveBeenCalledWith(
      expect.objectContaining({
        route: 'nutrition-label-ocr',
        model: 'claude-sonnet-5-5',
      })
    );
    expect(resolved).toEqual(['claude-sonnet-5-5']);
    expect(label.origin).toBe('menu');
  });

  it('reports the fallback model when Sonnet fails', async () => {
    mockGenerateStructuredOutput.mockImplementation(async (_params, opts) => {
      opts?.onAttemptComplete?.(
        attempt('claude-sonnet-5-5', new Error('overloaded'))
      );
      opts?.onAttemptComplete?.(attempt('gemini-3.1-flash-lite', null, 2));
      return menuCard;
    });

    const resolved: string[] = [];
    await scanNutritionPhoto({
      imageBase64: '/9j/4AAQ',
      mimeType: 'image/jpeg',
      allowEstimate: false,
      onModelResolved: (model) => resolved.push(model),
    });

    expect(resolved).toEqual(['gemini-3.1-flash-lite']);
  });
});
