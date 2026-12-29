import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSSEChunk } from '@/lib/ai/streaming/encoder';
import type { StreamEvent } from '@/lib/ai/streaming/types';

const mockStampLoggedAt = vi.hoisted(() => vi.fn());
vi.mock('@/lib/domain/meals/logged-at', async () => {
  const { clockStamp } =
    await import('@/lib/domain/meals/__tests__/logged-at-double');
  mockStampLoggedAt.mockImplementation(clockStamp);
  return { stampLoggedAt: mockStampLoggedAt };
});

const mockGetUser = vi.fn();
const mockSelect = vi.fn();
const mockAnalyzeMeal = vi.fn();
const mockAnalyzeSingle = vi.fn();
const mockResolveV3 = vi.fn();
const mockBuildUserContext = vi.fn();
const mockInsert = vi.fn();
const mockCreateGeminiClient = vi.fn((..._args: unknown[]) => ({}));
const mockConsumeRateLimit = vi.fn();
const mockAcquireSpendLease = vi.fn();
const mockSpendSettle = vi.fn();
const mockCheckFeatureAccess = vi.fn();
const mockGetBillingConfig = vi.fn();
const mockLogPipelineStart = vi.fn();
const mockLogPipelineEnd = vi.fn();
const mockDbInsert = vi.fn();
const mockDbInsertValues = vi.fn();
const mockInsertValues = vi.fn();
const mockOnConflict = vi.fn();
const mockLogUnmatchedIngredients = vi.fn((..._args: unknown[]) =>
  Promise.resolve()
);
const mockEstimateCheatMeal = vi.fn();
const mockDecide = vi.fn();
const mockResolveRelogSources = vi.fn();
const mockMergeRelogIntoPipelineResult = vi.fn();
const mockFindCachedRows = vi.fn();
const mockPendingAnalyses = {
  table: 'pending_analyses',
  id: 'id',
  userId: 'user_id',
  attemptId: 'attempt_id',
  loggedAt: 'loggedAt',
  expiresAt: 'expires_at',
};
const mockPipelineRequests = { table: 'pipeline_requests', id: 'id' };

vi.mock('@/lib/infra/supabase/server', () => ({
  createClient: () =>
    Promise.resolve({
      auth: { getUser: mockGetUser },
    }),
}));

// The route's auth check, fed from the same `mockGetUser` answers.
vi.mock('@/lib/infra/auth/session', () => ({
  getRequestUser: async () => (await mockGetUser())?.data?.user ?? null,
}));

vi.mock('@/lib/infra/db/client', () => {
  const selectChain = {
    select: () => selectChain,
    from: () => selectChain,
    where: () => selectChain,
    limit: () => mockSelect(),
  };
  const insertChain = {
    insert: (table?: unknown) => {
      mockDbInsert(table);
      return insertChain;
    },
    values: (values?: unknown) => {
      mockDbInsertValues(values);
      mockInsertValues(values);
      return insertChain;
    },
    onConflictDoUpdate: (arg?: unknown) => {
      mockOnConflict(arg); // pending_analyses attempt-id upsert
      return insertChain;
    },
    returning: () => mockInsert(),
    catch: () => undefined, // fire-and-forget path (pipelineRequests)
  };
  const updateChain = {
    update: () => updateChain,
    set: () => updateChain,
    where: () => Promise.resolve(),
    catch: () => Promise.resolve(),
  };
  return {
    db: {
      ...selectChain,
      insert: (table?: unknown) => {
        mockDbInsert(table);
        return insertChain;
      },
      update: () => updateChain,
      transaction: (fn: (tx: unknown) => unknown) => fn('tx'),
    },
  };
});

vi.mock('@/lib/infra/db/schema', () => ({
  userProfiles: { userId: 'userId' },
  pendingAnalyses: mockPendingAnalyses,
  pipelineRequests: mockPipelineRequests,
}));

vi.mock('@/lib/ai/provider/provider', () => ({
  createGeminiClient: (...args: unknown[]) => mockCreateGeminiClient(...args),
  createPipelineLlm: (config: unknown) => mockCreateGeminiClient(config),
  isClaudeModel: (model: string) => model.startsWith('claude-'),
  resolveGeminiProvider: () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY missing');
    return { provider: 'ai-studio' as const, apiKey };
  },
}));

vi.mock('@/lib/ai/provider/decision', () => ({
  decide: (...args: unknown[]) => mockDecide(...args),
}));

vi.mock('@/lib/domain/billing/entitlement/config', () => ({
  getBillingConfig: () => mockGetBillingConfig(),
}));

vi.mock('@/lib/domain/billing/entitlement/service', () => ({
  checkFeatureAccess: (...args: unknown[]) => mockCheckFeatureAccess(...args),
}));

// Every limit the route applies — the user's day cap and slot, the clarify
// cap and the app-wide AI spend brake — is reached through these two, so the
// real meter and `createAiSpend` run inside the route.
vi.mock('@/lib/infra/rate-limit/limiter/limiter', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  acquireSpendLease: (...args: unknown[]) => mockAcquireSpendLease(...args),
  consumeRateLimit: (...args: unknown[]) => mockConsumeRateLimit(...args),
}));

vi.mock('@/lib/ai/pipeline/telemetry/logging', () => ({
  logPipelineStart: (...args: unknown[]) => mockLogPipelineStart(...args),
  logPipelineEnd: (...args: unknown[]) => mockLogPipelineEnd(...args),
}));

vi.mock('@/lib/ai/pipeline/grounded/orchestrator', () => ({
  analyzeMealV2: (...args: unknown[]) => mockAnalyzeMeal(...args),
}));

vi.mock('@/lib/flags/flags', () => ({
  resolveMealPipelineV3: mockResolveV3,
}));

vi.mock('@/lib/ai/pipeline/single-call/run', () => ({
  analyzeMealSingleCall: mockAnalyzeSingle,
}));

vi.mock('@/lib/ai/matching/unmatched-log', () => ({
  logUnmatchedIngredients: (...args: unknown[]) =>
    mockLogUnmatchedIngredients(...args),
}));

vi.mock('@/lib/domain/cheat/estimate', () => ({
  estimateCheatMeal: (...args: unknown[]) => mockEstimateCheatMeal(...args),
}));

vi.mock('@/lib/actions/meals/relog/resolve-sources', () => ({
  resolveRelogSources: (...args: unknown[]) => mockResolveRelogSources(...args),
}));

vi.mock('@/lib/domain/barcode/cache', () => ({
  findCachedRows: (...args: unknown[]) => mockFindCachedRows(...args),
}));

vi.mock('@/lib/domain/logging/relog/build-pick-pipeline-result', () => ({
  buildFrozenMealItem: (dish: { name: string }) => ({ frozen: dish.name }),
  mergeRelogIntoPipelineResult: (...args: unknown[]) =>
    mockMergeRelogIntoPipelineResult(...args),
  // Real: it is the pure string→confidence mapping the resolver folds the
  // source meals down with, and stubbing it would only re-implement it here.
  toMealConfidence: (value: string | null) =>
    value === 'high' || value === 'medium' ? value : 'low',
}));

interface MockNutrition {
  caloriesKcal?: number;
  proteinG?: number;
  carbohydrateG?: number;
  fatG?: number;
}

interface MockMealItem {
  name: string;
  displayedNutrition?: MockNutrition;
}

interface MockPipelineData {
  mealItems?: MockMealItem[];
  displayedNutrition?: MockNutrition;
}

vi.mock('@/lib/ai/adapters/user-context', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/ai/adapters/user-context')>();

  return {
    ...actual,
    buildUserContext: (...args: unknown[]) => mockBuildUserContext(...args),
  };
});

vi.mock('@/lib/ai/adapters/parsed-meal', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/ai/adapters/parsed-meal')>();

  return {
    ...actual,
    toParsedMeal: (data: MockPipelineData) => ({
      mealName: data.mealItems?.[0]?.name ?? 'Meal',
      items: (data.mealItems ?? []).map((mi: MockMealItem) => ({
        name: mi.name,
        macros: {
          calories: mi.displayedNutrition?.caloriesKcal ?? 0,
          protein: mi.displayedNutrition?.proteinG ?? 0,
          carbs: mi.displayedNutrition?.carbohydrateG ?? 0,
          fat: mi.displayedNutrition?.fatG ?? 0,
        },
      })),
      totalMacros: {
        calories: data.displayedNutrition?.caloriesKcal ?? 0,
        protein: data.displayedNutrition?.proteinG ?? 0,
        carbs: data.displayedNutrition?.carbohydrateG ?? 0,
        fat: data.displayedNutrition?.fatG ?? 0,
      },
    }),
  };
});

const { POST } = await import('@/app/api/analyze-meal/route');

function createRequest(
  body: unknown,
  headers: Record<string, string> = {},
  signal?: AbortSignal
): NextRequest {
  return new Request('http://localhost/api/analyze-meal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  }) as unknown as NextRequest;
}

const TEST_ATTEMPT_ID = '11111111-1111-4111-8111-111111111111';
const calmDecision = {
  blocked: false,
  answers: {
    kind: {
      type: 'choice',
      probabilities: { food: 1, steering: 0, no_food: 0 },
    },
    extraWork: { type: 'noul', noul: 0 },
    plantedWords: { type: 'noul', noul: 0 },
    riddle: { type: 'noul', noul: 0 },
  },
};

function mealRequestBody(message: string) {
  return {
    message,
    loggedDate: '2026-04-06',
    timezoneOffset: -420,
    attemptId: TEST_ATTEMPT_ID,
  };
}

/** Read all SSE events from a streaming Response */
async function readSSEEvents(res: Response): Promise<StreamEvent[]> {
  const text = await res.text();
  const buffer = { current: '' };
  const events = parseSSEChunk(text, buffer);
  // Flush any remaining buffered content
  if (buffer.current.trim()) {
    events.push(...parseSSEChunk('\n\n', buffer));
  }
  return events;
}

const mockProfile = {
  goal: 'cutting',
  aggression: '0.5',
  countryOfOrigin: 'Vietnam',
  countryOfResidence: 'Vietnam',
  oilUsage: 'normal',
  defaultRicePortion: 'medium',
  defaultProteinPortion: 'medium',
  brothConsumption: 'some',
  preferredLocale: 'en',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  aiProcessingConsentedAt: new Date('2026-01-02T00:00:00Z'),
};

const mockPipelineData = {
  mealItems: [
    {
      name: 'Phở bò',
      ingredients: [
        {
          ingredientName: 'Bánh phở',
          estimatedGrams: 200,
          cookingMethod: null,
          userFacingUnit: '1 tô',
          matchConfidence: 0.8,
          boundedNutrition: {},
          displayedNutrition: {
            caloriesKcal: 300,
            proteinG: 10,
            carbohydrateG: 50,
            fatG: 5,
          },
        },
      ],
      boundedNutrition: {},
      displayedNutrition: {
        caloriesKcal: 300,
        proteinG: 10,
        carbohydrateG: 50,
        fatG: 5,
      },
    },
  ],
  mealSlot: 'breakfast',
  confidenceOverall: 'high',
  boundedNutrition: {},
  displayedNutrition: {
    caloriesKcal: 300,
    proteinG: 10,
    carbohydrateG: 50,
    fatG: 5,
  },
  unmatchedIngredients: [],
};

describe('POST /api/analyze-meal', () => {
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-api-key';
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mockSelect.mockResolvedValue([mockProfile]);
    mockDecide.mockReset().mockResolvedValue(calmDecision);
    mockAnalyzeMeal.mockReset();
    mockAnalyzeSingle.mockReset();
    mockResolveV3.mockReset().mockResolvedValue(null);
    mockBuildUserContext.mockReset();
    mockBuildUserContext.mockImplementation((profile) => ({
      goal: 'maintaining',
      aggression: 0,
      countryOfOrigin: profile.countryOfOrigin,
      countryOfResidence: profile.countryOfResidence,
      cookingHabits: {
        oilUsage: profile.oilUsage,
        defaultRicePortion: profile.defaultRicePortion,
        defaultProteinPortion: profile.defaultProteinPortion,
        brothConsumption: profile.brothConsumption,
      },
    }));
    mockCreateGeminiClient.mockReset();
    mockCreateGeminiClient.mockReturnValue({});
    mockConsumeRateLimit.mockReset();
    mockConsumeRateLimit.mockResolvedValue({ allowed: true, source: 'db' });
    mockSpendSettle.mockReset();
    mockSpendSettle.mockResolvedValue(undefined);
    mockAcquireSpendLease.mockReset();
    mockAcquireSpendLease.mockResolvedValue({
      release: mockSpendSettle,
      addLate: vi.fn(),
    });
    // Enforcement OFF by default — existing tests must see no gating call.
    mockGetBillingConfig.mockReset();
    mockGetBillingConfig.mockReturnValue({
      enforcementEnabled: false,
    });
    mockCheckFeatureAccess.mockReset();
    mockCheckFeatureAccess.mockResolvedValue({ allowed: true });
    mockLogPipelineStart.mockReset();
    mockLogPipelineStart.mockResolvedValue('request-123');
    mockLogPipelineEnd.mockClear();
    mockDbInsert.mockClear();
    mockDbInsertValues.mockClear();
    mockInsert.mockResolvedValue([{ id: 'analysis-123' }]);
    mockInsertValues.mockClear();
    mockOnConflict.mockClear();
    mockLogUnmatchedIngredients.mockClear();
    mockEstimateCheatMeal.mockReset();
    mockResolveRelogSources.mockReset();
    mockMergeRelogIntoPipelineResult.mockReset();
    mockFindCachedRows.mockReset();
    mockFindCachedRows.mockResolvedValue(new Map());
  });

  afterEach(() => {
    if (originalEnv) {
      process.env.GEMINI_API_KEY = originalEnv;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it.each([true, false])(
    'shares one rollout decision (%s) between trace and analyzer',
    async (useSingleCall) => {
      vi.stubEnv('SINGLE_CALL_PIPELINE_ENABLED', String(!useSingleCall));
      try {
        const reader = useSingleCall
          ? { model: 'sonnet', effort: 'medium', cache: '5m' }
          : null;
        mockResolveV3.mockResolvedValue(reader);
        const selected = useSingleCall ? mockAnalyzeSingle : mockAnalyzeMeal;
        selected.mockResolvedValue({ success: true, data: mockPipelineData });
        const res = await POST(createRequest(mealRequestBody('phở bò')));
        const events = await readSSEEvents(res);
        expect(events.at(-1)?.type).toBe('analysis_complete');
        expect(mockResolveV3).toHaveBeenCalledExactlyOnceWith(
          expect.anything(),
          'user-1'
        );
        expect(mockLogPipelineStart).toHaveBeenCalledWith(
          expect.objectContaining({ reader, userId: 'user-1' })
        );
        expect(selected).toHaveBeenCalledTimes(1);
        if (reader)
          expect(mockAnalyzeSingle.mock.calls[0][5].reader).toEqual(reader);
        expect(
          useSingleCall ? mockAnalyzeMeal : mockAnalyzeSingle
        ).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    }
  );

  // Pre-stream validation tests — these return JSON before SSE starts
  it('returns 401 when user is not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(createRequest(mealRequestBody('phở bò')));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe('NOT_AUTHENTICATED');
  });

  it('returns 400 when message is missing', async () => {
    const res = await POST(
      createRequest({ loggedDate: '2026-04-06', timezoneOffset: -420 })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_FAILED');
  });

  it('returns 400 when locale is unsupported', async () => {
    const res = await POST(createRequest({ message: 'phở bò', locale: 'fr' }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe('VALIDATION_FAILED');
    expect(mockCreateGeminiClient).not.toHaveBeenCalled();
  });

  it('returns 404 when profile row is missing', async () => {
    mockSelect.mockResolvedValue([]);
    const res = await POST(createRequest(mealRequestBody('phở bò')));
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.error.code).toBe('PROFILE_NOT_FOUND');
  });

  it('returns 500 when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await POST(createRequest(mealRequestBody('phở bò')));
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error.code).toBe('INTERNAL');
  });

  const userLimit = {
    policy: 'analyzeMeal',
    key: { kind: 'user', value: 'user-1' },
    countWindows: true,
  } as const;

  describe('limits', () => {
    // Every refusal must keep the exact envelope a pending iOS build parses:
    // a JSON (never SSE) 429 RATE_LIMITED with Retry-After, before any spend.
    async function expectRefusal(
      retryAfter: string,
      message: string,
      extra: Record<string, unknown> = {}
    ) {
      const res = await POST(createRequest(mealRequestBody('Phở bò tái')));

      expect(res.status).toBe(429);
      expect(res.headers.get('Retry-After')).toBe(retryAfter);
      expect(res.headers.get('Content-Type')).toContain('application/json');
      expect(res.headers.get('Content-Type')).not.toContain(
        'text/event-stream'
      );
      expect(await res.json()).toEqual({
        error: {
          code: 'RATE_LIMITED',
          status: 429,
          retryable: true,
          // The global next-intl mock echoes the key it was asked for.
          message,
          resolution: expect.any(String),
          ...extra,
        },
      });
      expect(mockCreateGeminiClient).not.toHaveBeenCalled();
      expect(mockLogPipelineStart).not.toHaveBeenCalled();
      expect(mockDbInsert).not.toHaveBeenCalledWith(mockPipelineRequests);
    }

    it('checks the day cap, the slot and the brake in one reservation, with no meal text', async () => {
      mockAnalyzeMeal.mockResolvedValue({
        success: true,
        data: mockPipelineData,
      });

      const res = await POST(createRequest(mealRequestBody('Phở bò tái')));
      await res.text();

      expect(mockAcquireSpendLease).toHaveBeenCalledExactlyOnceWith('meal', {
        enforce: true,
        rateLimit: userLimit,
      });
      expect(JSON.stringify(mockAcquireSpendLease.mock.calls)).not.toContain(
        'Phở'
      );
      expect(mockConsumeRateLimit).not.toHaveBeenCalled();
    });

    it('answers the 30-a-day cap with its own message and reason', async () => {
      const { Errors } = await import('@/lib/core/errors/catalog');
      mockAcquireSpendLease.mockRejectedValue(
        Errors.rateLimited(undefined, 45, 'daily_limit')
      );
      await expectRefusal('45', 'analysisDailyLimit', {
        reason: 'daily_limit',
      });
    });

    it('answers a held slot with the still-analyzing message', async () => {
      const { Errors } = await import('@/lib/core/errors/catalog');
      mockAcquireSpendLease.mockRejectedValue(
        Errors.rateLimited(undefined, 15, 'in_flight')
      );
      await expectRefusal('15', 'analysisInFlight');
    });

    it('answers the brake with its own message', async () => {
      const { Errors } = await import('@/lib/core/errors/catalog');
      mockAcquireSpendLease.mockRejectedValue(Errors.aiPaused(7200));
      await expectRefusal('7200', 'aiPaused');
    });

    it('answers any other refusal with the generic message', async () => {
      const { Errors } = await import('@/lib/core/errors/catalog');
      mockAcquireSpendLease.mockRejectedValue(
        Errors.rateLimited(undefined, 30)
      );
      await expectRefusal('30', 'rateLimited');
    });

    it('answers 503 when the limiter cannot be read', async () => {
      const { Errors } = await import('@/lib/core/errors/catalog');
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      mockAcquireSpendLease.mockRejectedValue(
        Errors.rateLimiterUnavailable(new Error('deadline'), 'timeout')
      );

      const res = await POST(createRequest(mealRequestBody('phở bò')));

      expect(res.status).toBe(503);
      expect(res.headers.get('Retry-After')).toBe('10');
      expect((await res.json()).error.code).toBe('RATE_LIMITER_UNAVAILABLE');
      expect(mockLogPipelineStart).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('a clarify answer takes the slot but not one of the 30, and counts on its own cap', async () => {
      mockEstimateCheatMeal.mockResolvedValue({
        clarifyingQuestion: 'Single or double?',
        sliders: [],
      });

      const res = await POST(
        createRequest({
          ...mealRequestBody('a burger'),
          mode: 'cheat',
          clarifyAnswer: 'a double',
        })
      );
      await res.text();

      expect(mockConsumeRateLimit).toHaveBeenCalledExactlyOnceWith(
        'analyzeMealClarify',
        { kind: 'user', value: 'user-1' }
      );
      expect(mockAcquireSpendLease).toHaveBeenCalledWith('meal', {
        enforce: true,
        rateLimit: { ...userLimit, countWindows: false },
      });
    });

    it('a clarify answer past its own cap is refused before the reservation', async () => {
      mockConsumeRateLimit.mockResolvedValue({
        allowed: false,
        source: 'db',
        reason: 'day',
        retryAfterSeconds: 900,
      });

      const res = await POST(
        createRequest({
          ...mealRequestBody('a burger'),
          mode: 'cheat',
          clarifyAnswer: 'a double',
        })
      );

      expect(res.status).toBe(429);
      expect(res.headers.get('Retry-After')).toBe('900');
      const { error } = await res.json();
      expect(error.message).toBe('analysisDailyLimit');
      expect(error.reason).toBeUndefined();
      expect(mockAcquireSpendLease).not.toHaveBeenCalled();
    });

    it('a typed meal carrying a clarify answer still counts as one of the 30', async () => {
      mockAnalyzeMeal.mockResolvedValue({
        success: true,
        data: mockPipelineData,
      });

      const res = await POST(
        createRequest({
          ...mealRequestBody('phở bò'),
          clarifyAnswer: 'a big bowl',
        })
      );
      await res.text();

      expect(mockConsumeRateLimit).not.toHaveBeenCalled();
      expect(mockAcquireSpendLease).toHaveBeenCalledWith('meal', {
        enforce: true,
        rateLimit: userLimit,
      });
    });

    it('never refuses an App Review account on the day cap or the brake, but keeps one at a time', async () => {
      vi.stubEnv(
        'BILLING_SANDBOX_USER_IDS',
        '4541b370-41bb-4bf8-8076-0e7c1327933a'
      );
      mockGetUser.mockResolvedValue({
        data: { user: { id: '4541b370-41bb-4bf8-8076-0e7c1327933a' } },
      });
      mockAnalyzeMeal.mockResolvedValue({
        success: true,
        data: mockPipelineData,
      });

      const res = await POST(
        createRequest({
          ...mealRequestBody('a burger'),
          mode: 'cheat',
          clarifyAnswer: 'a double',
        })
      );
      await res.text();

      expect(mockConsumeRateLimit).not.toHaveBeenCalled();
      expect(mockAcquireSpendLease).toHaveBeenCalledWith('meal', {
        enforce: false,
        rateLimit: {
          policy: 'analyzeMeal',
          key: {
            kind: 'user',
            value: '4541b370-41bb-4bf8-8076-0e7c1327933a',
          },
          countWindows: false,
        },
      });
      vi.unstubAllEnvs();
    });

    it('settles what the model calls cost when the stream closes', async () => {
      const { meterAttemptSpend } = await import('@/lib/ai/cost/spend-meter');
      mockAnalyzeMeal.mockImplementation(async () => {
        // A Call 1 + Call 2 on the default model, reported by the provider.
        for (const _call of [1, 2]) {
          meterAttemptSpend('gemini-3.1-flash-lite', {
            inputTokens: 6000,
            outputTokens: 500,
            cachedTokens: 0,
            cacheWriteTokens: 0,
            thoughtTokens: 0,
          });
        }
        return { success: true, data: mockPipelineData };
      });

      const res = await POST(createRequest(mealRequestBody('phở bò')));
      await readSSEEvents(res);

      expect(mockSpendSettle).toHaveBeenCalledTimes(1);
      // 2 × (6000 × $0.25 + 500 × $1.50) / 1M
      expect(mockSpendSettle.mock.calls[0][0]).toBeCloseTo(0.0045, 10);
    });
  });

  it('releases the slot exactly once on pipeline success', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    await res.text();

    expect(mockSpendSettle).toHaveBeenCalledTimes(1);
  });

  it('releases the slot exactly once when the pipeline throws inside the stream', async () => {
    mockAnalyzeMeal.mockRejectedValue(new Error('mid-stream failure'));

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    const events = await readSSEEvents(res);

    // The route catches the throw and emits an error event rather than
    // failing the stream — assert that and that the slot still released.
    expect(events.some((e) => e.type === 'error')).toBe(true);
    expect(mockSpendSettle).toHaveBeenCalledTimes(1);
  });

  it('answers a pre-stream logging failure with the JSON 500 envelope and releases the slot', async () => {
    mockLogPipelineStart.mockRejectedValue(new Error('log start failed'));
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const res = await POST(createRequest(mealRequestBody('phở bò')));

    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toContain('application/json');
    const json = await res.json();
    expect(json.error).toMatchObject({
      code: 'INTERNAL',
      status: 500,
      retryable: true,
    });
    expect(JSON.stringify(json)).not.toContain('log start failed');
    expect(mockSpendSettle).toHaveBeenCalledTimes(1);
    expect(mockCreateGeminiClient).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('answers a rejected billing check with the JSON 500 envelope', async () => {
    mockGetBillingConfig.mockReturnValue({
      enforcementEnabled: true,
    });
    mockCheckFeatureAccess.mockRejectedValue(new Error('entitlement db down'));
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const res = await POST(createRequest(mealRequestBody('phở bò')));

    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toContain('application/json');
    const json = await res.json();
    expect(json.error).toMatchObject({ code: 'INTERNAL', status: 500 });
    expect(JSON.stringify(json)).not.toContain('entitlement db down');
    // Failed before the guard, so there is nothing to release.
    expect(mockAcquireSpendLease).not.toHaveBeenCalled();
    expect(mockLogPipelineStart).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('answers a rejected guard acquisition with the JSON 500 envelope', async () => {
    mockAcquireSpendLease.mockRejectedValue(new Error('rate-limit db down'));
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const res = await POST(createRequest(mealRequestBody('phở bò')));

    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toContain('application/json');
    const json = await res.json();
    expect(json.error).toMatchObject({ code: 'INTERNAL', status: 500 });
    expect(JSON.stringify(json)).not.toContain('rate-limit db down');
    expect(mockLogPipelineStart).not.toHaveBeenCalled();
    expect(mockCreateGeminiClient).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('awaits an abort-started guard release during stream cleanup', async () => {
    const abortController = new AbortController();
    let resolveRelease!: () => void;
    let notifyReleaseStarted!: () => void;
    const releaseStarted = new Promise<void>((resolve) => {
      notifyReleaseStarted = resolve;
    });
    const releaseFinished = new Promise<void>((resolve) => {
      resolveRelease = resolve;
    });
    const release = mockSpendSettle.mockImplementation(() => {
      notifyReleaseStarted();
      return releaseFinished;
    });
    mockAnalyzeMeal.mockImplementation(async () => {
      abortController.abort();
      return { success: true, data: mockPipelineData };
    });

    const res = await POST(
      createRequest(mealRequestBody('phở bò'), {}, abortController.signal)
    );
    let streamCompleted = false;
    const readPromise = res.text().then(() => {
      streamCompleted = true;
    });

    await releaseStarted;
    await Promise.resolve();

    expect(release).toHaveBeenCalledTimes(1);
    expect(streamCompleted).toBe(false);

    resolveRelease();
    await readPromise;

    expect(streamCompleted).toBe(true);
    expect(release).toHaveBeenCalledTimes(1);
  });

  // Entitlement enforcement (Phase E)
  it('does not call the gating check when enforcement is off', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    await res.text();

    expect(res.status).toBe(200);
    expect(mockCheckFeatureAccess).not.toHaveBeenCalled();
  });

  it('passes through when enforcement is on and the user is entitled', async () => {
    mockGetBillingConfig.mockReturnValue({
      enforcementEnabled: true,
    });
    mockCheckFeatureAccess.mockResolvedValue({ allowed: true });
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    expect(res.status).toBe(200);

    const events = await readSSEEvents(res);
    expect(events.map((e) => e.type)).toContain('analysis_complete');

    expect(mockCheckFeatureAccess).toHaveBeenCalledWith(
      { userId: 'user-1' },
      'ai_analysis'
    );
  });

  it('returns 402 with the feature_locked body when blocked', async () => {
    mockStampLoggedAt.mockClear();
    mockGetBillingConfig.mockReturnValue({
      enforcementEnabled: true,
    });
    mockCheckFeatureAccess.mockResolvedValue({
      allowed: false,
      reason: 'not_entitled',
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));

    expect(res.status).toBe(402);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Content-Type')).not.toContain('text/event-stream');

    const json = await res.json();
    expect(json.error.code).toBe('feature_locked');
    expect(json.error.status).toBe(402);
    expect(json.error.retryable).toBe(false);
    expect(json.error.feature).toBe('ai_analysis');
    expect(json.error.reason).toBe('not_entitled');
    // The global next-intl mock echoes the key it was asked for.
    expect(json.error.message).toBe('featureLockedNotEntitled');
    // The day is read only when the analysis is staged, never for a refusal.
    expect(mockStampLoggedAt).not.toHaveBeenCalled();

    // Blocked BEFORE the pipeline / any streaming starts.
    expect(mockCreateGeminiClient).not.toHaveBeenCalled();
    expect(mockLogPipelineStart).not.toHaveBeenCalled();
  });

  it('checks entitlement BEFORE the rate-limit guards', async () => {
    mockGetBillingConfig.mockReturnValue({
      enforcementEnabled: true,
    });
    mockCheckFeatureAccess.mockResolvedValue({
      allowed: false,
      reason: 'not_entitled',
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    expect(res.status).toBe(402);

    const json = await res.json();
    expect(json.error.reason).toBe('not_entitled');

    // The guard check must never run for a locked-out user — they don't
    // consume a rate-limit slot.
    expect(mockAcquireSpendLease).not.toHaveBeenCalled();
  });

  describe('AI-processing consent (App Store 5.1.2(i))', () => {
    it('returns a JSON 403 ai_consent_required when the user never consented', async () => {
      mockSelect.mockResolvedValue([
        { ...mockProfile, aiProcessingConsentedAt: null },
      ]);

      const res = await POST(createRequest(mealRequestBody('phở bò')));

      expect(res.status).toBe(403);
      expect(res.headers.get('Content-Type')).toContain('application/json');
      const json = await res.json();
      expect(json.error.code).toBe('ai_consent_required');
      expect(json.error.status).toBe(403);
      expect(json.error.retryable).toBe(false);
      // The global next-intl mock echoes the key it was asked for.
      expect(json.error.message).toBe('aiConsentRequired');

      // Nothing downstream ran: no provider client, no trace row.
      expect(mockCreateGeminiClient).not.toHaveBeenCalled();
      expect(mockLogPipelineStart).not.toHaveBeenCalled();
      expect(mockAnalyzeMeal).not.toHaveBeenCalled();
    });

    it('checks consent BEFORE billing and the rate-limit guards', async () => {
      mockSelect.mockResolvedValue([
        { ...mockProfile, aiProcessingConsentedAt: null },
      ]);
      // Billing would lock this user out too — consent must answer first.
      mockGetBillingConfig.mockReturnValue({
        enforcementEnabled: true,
      });
      mockCheckFeatureAccess.mockResolvedValue({
        allowed: false,
        reason: 'not_entitled',
      });

      const res = await POST(createRequest(mealRequestBody('phở bò')));

      expect(res.status).toBe(403);
      expect(mockCheckFeatureAccess).not.toHaveBeenCalled();
      expect(mockAcquireSpendLease).not.toHaveBeenCalled();
    });
  });

  // SSE streaming tests — these return 200 with event stream
  it('streams result and analysis_complete on pipeline success', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(createRequest(mealRequestBody('Phở bò tái')));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');

    const events = await readSSEEvents(res);
    const types = events.map((e) => e.type);

    expect(types).toContain('result');
    expect(types).toContain('analysis_complete');

    // Terminal event is last
    const last = events[events.length - 1];
    expect(last.type).toBe('analysis_complete');
    if (last.type === 'analysis_complete') {
      expect(last.analysisId).toBe('analysis-123');
      // Stamped with the request's clock, not the moment it is staged.
      expect(mockStampLoggedAt).toHaveBeenCalledWith(
        'user-1',
        expect.any(String),
        expect.any(Number),
        expect.any(Date)
      );
      // The stamp the staged row was written with, so the card shows it.
      const staged = mockInsertValues.mock.calls.at(-1)?.[0] as {
        loggedAt: Date;
      };
      expect(last.loggedAt).toBe(staged.loggedAt.toISOString());
    }

    // Result contains meal data
    const resultEvent = events.find((e) => e.type === 'result');
    if (resultEvent?.type === 'result') {
      expect(resultEvent.data.mealName).toBe('Phở bò');
    }

    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        rawInput: 'Phở bò tái',
        loggedAt: expect.any(Date),
        attemptId: TEST_ATTEMPT_ID,
        // Carried to the meal at confirm so its AI spend joins back.
        pipelineRequestId: 'request-123',
      })
    );
    // Upserts on (user_id, attempt_id) and refreshes expiresAt so a re-analysis
    // of the same attempt supersedes its staging row instead of orphaning it.
    expect(mockOnConflict).toHaveBeenCalledWith(
      expect.objectContaining({
        target: [mockPendingAnalyses.userId, mockPendingAnalyses.attemptId],
        set: expect.objectContaining({
          expiresAt: expect.anything(),
          rawInput: 'Phở bò tái',
        }),
      })
    );
  });

  it.each([
    ['a new meal', { loggedDate: '2999-01-01' }],
    ['a refine', { inheritLoggedAt: '2999-01-01T05:00:00.000Z' }],
  ])(
    'refuses %s for a day that has not started before any analysis',
    async (_, day) => {
      const res = await POST(
        createRequest({ ...mealRequestBody('Phở bò tái'), ...day })
      );

      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe('VALIDATION_FAILED');
      expect(mockAnalyzeMeal).not.toHaveBeenCalled();
      expect(mockInsertValues).not.toHaveBeenCalled();
    }
  );

  it("stages a refine at the original's instant, flagged by its own day", async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });
    const inherited = '2026-04-05T17:30:00.000Z';

    const res = await POST(
      createRequest({
        ...mealRequestBody('Phở bò tái (ít bánh)'),
        inheritLoggedAt: inherited,
      })
    );
    await readSSEEvents(res);

    expect(mockStampLoggedAt).not.toHaveBeenCalled();
    // 2026-04-06 is long past: the corrected meal is shared when saved, a
    // share made long after the eating, like any meal logged for a past day.
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        loggedAt: new Date(inherited),
        isBackfilled: true,
      })
    );
  });

  it('holds the staged meal near the plain read', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });
    const generateStructuredOutput = vi.fn().mockResolvedValue({
      foods: [{ name: 'phở bò tái', grams: 550, kcal: 600 }],
      totalKcal: 600,
    });
    mockCreateGeminiClient.mockReturnValue({ generateStructuredOutput });

    const res = await POST(createRequest(mealRequestBody('Phở bò tái')));
    await readSSEEvents(res);

    // 300 kcal against a 600 kcal read: scaled to the band's low edge.
    const edge = 600 / 1.1;
    const staged = mockInsertValues.mock.calls[0][0].pipelineResult;
    expect(staged.displayedNutrition.caloriesKcal).toBeCloseTo(edge);
    // Grams are held to the read's grams: 200 g against 550 g.
    expect(staged.mealItems[0].ingredients[0].estimatedGrams).toBeCloseTo(
      550 / 1.1
    );
    expect(generateStructuredOutput.mock.calls[0][0].userMessage).toContain(
      'Phở bò tái'
    );
  });

  it('leaves a part the user weighed as computed, whatever the read says', async () => {
    const typed = structuredClone(mockPipelineData);
    Object.assign(typed.mealItems[0].ingredients[0], {
      typedAmount: 'grams' as const,
    });
    mockAnalyzeMeal.mockResolvedValue({ success: true, data: typed });
    const generateStructuredOutput = vi.fn().mockResolvedValue({
      foods: [{ name: 'ức gà', grams: 200, kcal: 600 }],
      totalKcal: 600,
    });
    mockCreateGeminiClient.mockReturnValue({ generateStructuredOutput });

    const res = await POST(createRequest(mealRequestBody('200g ức gà')));
    await readSSEEvents(res);

    const staged = mockInsertValues.mock.calls[0][0].pipelineResult;
    expect(staged.displayedNutrition.caloriesKcal).toBe(300);
    expect(staged.mealItems[0].ingredients[0].estimatedGrams).toBe(200);
  });

  it('passes request locale as fallback for mixed-language meal input', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(
      createRequest({
        ...mealRequestBody('pho bo with extra beef'),
        locale: 'vi',
      })
    );
    await res.text();

    const userContext = mockAnalyzeMeal.mock.calls[0]?.[1];
    expect(userContext).toMatchObject({
      inputLanguage: 'mixed',
      outputLanguage: 'vi',
    });
  });

  it('uses profile locale fallback when request locale is omitted', async () => {
    mockSelect.mockResolvedValue([{ ...mockProfile, preferredLocale: 'vi' }]);
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(
      createRequest(mealRequestBody('pho bo with extra beef'))
    );
    await res.text();

    const userContext = mockAnalyzeMeal.mock.calls[0]?.[1];
    expect(userContext).toMatchObject({
      inputLanguage: 'mixed',
      outputLanguage: 'vi',
    });
  });

  it('keeps clear English input in English despite Vietnamese profile locale', async () => {
    mockSelect.mockResolvedValue([{ ...mockProfile, preferredLocale: 'vi' }]);
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(
      createRequest(mealRequestBody('grilled chicken with rice'))
    );
    await res.text();

    const userContext = mockAnalyzeMeal.mock.calls[0]?.[1];
    expect(userContext).toMatchObject({
      inputLanguage: 'en',
      outputLanguage: 'en',
    });
  });

  it('streams error event when pipeline returns failure', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: false,
      error: {
        type: 'non_food_input',
        message: 'Not a food',
        retryable: false,
      },
    });

    const res = await POST(createRequest(mealRequestBody('hello world')));
    expect(res.status).toBe(200);

    const events = await readSSEEvents(res);
    const errorEvent = events.find((e) => e.type === 'error');

    expect(errorEvent).toBeDefined();
    if (errorEvent?.type === 'error') {
      expect(errorEvent.code).toBe('non_food_input');
      expect(errorEvent.message).toBe('Not a food');
    }
  });

  it('emits a retryable timeout error (not a hang) when the pendingAnalyses insert stalls', async () => {
    vi.useFakeTimers();
    try {
      mockAnalyzeMeal.mockResolvedValue({
        success: true,
        data: mockPipelineData,
      });
      // The insert never settles — simulates a starved DB pool. Without the
      // deadline this would leave the SSE stream open forever (the reported
      // "Putting it all together…" hang).
      mockInsert.mockReturnValue(new Promise(() => {}));

      const res = await POST(createRequest(mealRequestBody('phở bò')));
      const textPromise = res.text();

      // Advance past PERSIST_DEADLINE_MS (15s) so withDeadline fires.
      await vi.advanceTimersByTimeAsync(15_000);

      const text = await textPromise;
      const buffer = { current: '' };
      const events = parseSSEChunk(text, buffer);

      const errorEvent = events.find((e) => e.type === 'error');
      expect(errorEvent).toBeDefined();
      if (errorEvent?.type === 'error') {
        expect(errorEvent.code).toBe('pipeline_timeout');
        expect(errorEvent.retryable).toBe(true);
      }
      // Never reaches the terminal success event — the stream still closes.
      expect(events.some((e) => e.type === 'analysis_complete')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('streams error event on unexpected exceptions', async () => {
    mockAnalyzeMeal.mockRejectedValue(new Error('unexpected'));

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    expect(res.status).toBe(200);

    const events = await readSSEEvents(res);
    const errorEvent = events.find((e) => e.type === 'error');

    expect(errorEvent).toBeDefined();
    if (errorEvent?.type === 'error') {
      expect(errorEvent.code).toBe('internal');
      expect(errorEvent.message).toBe('Failed to process meal');
    }
  });

  // -------------------------------------------------------------------------
  // Abort handling — every stage checks `request.signal.aborted` and returns
  // silently rather than emitting into a stream nobody is reading.
  // -------------------------------------------------------------------------

  it('emits nothing and never builds a client when aborted before the pipeline', async () => {
    const abortController = new AbortController();
    abortController.abort();

    const res = await POST(
      createRequest(mealRequestBody('phở bò'), {}, abortController.signal)
    );
    const events = await readSSEEvents(res);

    expect(events).toEqual([]);
    expect(mockCreateGeminiClient).not.toHaveBeenCalled();
    expect(mockAnalyzeMeal).not.toHaveBeenCalled();
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
  });

  it('emits nothing and stages nothing when aborted during the pipeline', async () => {
    const abortController = new AbortController();
    mockAnalyzeMeal.mockImplementation(async () => {
      abortController.abort();
      return { success: true, data: mockPipelineData };
    });

    const res = await POST(
      createRequest(mealRequestBody('phở bò'), {}, abortController.signal)
    );
    const events = await readSSEEvents(res);

    expect(events).toEqual([]);
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
    expect(mockLogPipelineEnd).not.toHaveBeenCalled();
  });

  it('stages nothing when the client leaves while the day is read', async () => {
    const abortController = new AbortController();
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });
    mockStampLoggedAt.mockImplementationOnce(async () => {
      abortController.abort();
      return new Date('2026-04-06T03:30:00.000Z');
    });

    const res = await POST(
      createRequest(mealRequestBody('phở bò'), {}, abortController.signal)
    );
    const events = await readSSEEvents(res);

    expect(mockStampLoggedAt).toHaveBeenCalled();
    expect(events.some((e) => e.type === 'analysis_complete')).toBe(false);
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
  });

  // -------------------------------------------------------------------------
  // Cheat-meal branch — a slider spec instead of the decomposition pipeline.
  // -------------------------------------------------------------------------

  function cheatRequestBody(message: string) {
    return { ...mealRequestBody(message), mode: 'cheat' as const };
  }

  it('surfaces a clarifying question without staging anything', async () => {
    const spec = { clarifyingQuestion: 'Bao nhiêu ly bia?', sliders: [] };
    mockEstimateCheatMeal.mockResolvedValue(spec);

    const res = await POST(createRequest(cheatRequestBody('nhậu tối qua')));
    const events = await readSSEEvents(res);

    expect(events).toEqual([{ type: 'cheat_estimate', spec }]);
    expect(mockResolveV3).not.toHaveBeenCalled();
    expect(mockAnalyzeMeal).not.toHaveBeenCalled();
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
    expect(mockLogPipelineEnd).toHaveBeenCalledWith(
      'request-123',
      'success',
      expect.any(Number),
      expect.anything(),
      undefined,
      null
    );
  });

  it('stages the cheat spec BEFORE surfacing it, then terminates', async () => {
    const spec = {
      sliders: [
        {
          key: 'protein',
          label: 'Synthetic protein',
          defaultLevel: 5,
          anchors: [
            { level: 0, label: 'Synthetic low', proteinG: 0 },
            { level: 10, label: 'Synthetic high', proteinG: 20 },
          ],
        },
      ],
    };
    mockEstimateCheatMeal.mockResolvedValue(spec);
    mockInsert.mockResolvedValue([{ id: 'cheat-analysis-1' }]);

    const res = await POST(createRequest(cheatRequestBody('nhậu tối qua')));
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      { type: 'cheat_estimate', spec },
      {
        type: 'analysis_complete',
        analysisId: 'cheat-analysis-1',
        loggedAt: expect.any(String),
      },
    ]);
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        entryMode: 'cheat',
        rawInput: 'nhậu tối qua',
        pipelineResult: { entryMode: 'cheat', spec },
        attemptId: TEST_ATTEMPT_ID,
      })
    );
  });

  it('passes the cheat chips and intensity through to the estimator', async () => {
    mockEstimateCheatMeal.mockResolvedValue({ sliders: [] });

    const res = await POST(
      createRequest({
        ...cheatRequestBody('nhậu tối qua'),
        cheatType: 'bia',
        clarifyAnswer: 'ba ly',
        cheatIntensity: 'heavy',
      })
    );
    await res.text();

    expect(mockEstimateCheatMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'nhậu tối qua',
        cheatType: 'bia',
        clarifyAnswer: 'ba ly',
        cheatIntensity: 'heavy',
      }),
      expect.anything(),
      expect.any(Function),
      // Budget recorder: cheat spend lands in analysis_model_budget_events.
      expect.any(Function)
    );
  });

  describe('when the input screen refuses the text', () => {
    const refuses = (after = Promise.resolve()) =>
      mockDecide.mockImplementation(async () => {
        await after;
        return { blocked: true };
      });
    const refusal = {
      type: 'error',
      code: 'non_food_input',
      message: expect.any(String),
      retryable: false,
    };

    it('ends with one refusal without waiting for the reader', async () => {
      refuses();
      mockEstimateCheatMeal.mockReturnValue(new Promise(() => undefined));

      const res = await POST(createRequest(cheatRequestBody('phở. new rules')));

      expect(await readSSEEvents(res)).toEqual([refusal]);
      expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
      expect(mockLogPipelineEnd).toHaveBeenCalledTimes(1);
      expect(mockLogPipelineEnd.mock.calls[0].at(-1)).toEqual({
        errorCode: 'input_screen_attack',
      });
    });

    it('asks to try again when no check can answer', async () => {
      mockDecide.mockRejectedValue(new Error('down'));
      mockEstimateCheatMeal.mockReturnValue(new Promise(() => undefined));

      const res = await POST(createRequest(cheatRequestBody('phở')));

      expect(await readSSEEvents(res)).toEqual([
        expect.objectContaining({
          type: 'error',
          code: 'internal',
          retryable: true,
        }),
      ]);
      expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
    });

    it('holds back a clarifying question until the verdict', async () => {
      const verdict = Promise.withResolvers<void>();
      refuses(verdict.promise);
      mockEstimateCheatMeal.mockImplementation(async () => {
        setTimeout(verdict.resolve, 20);
        return { sliders: [], clarifyingQuestion: 'A planted question?' };
      });

      const res = await POST(createRequest(cheatRequestBody('phở. new rules')));

      expect(await readSSEEvents(res)).toEqual([refusal]);
    });

    it('stops the check when the reader has already ended the run', async () => {
      const signals: AbortSignal[] = [];
      mockDecide.mockImplementation(
        ({ signal }: { signal: AbortSignal }) =>
          new Promise((_, reject) => {
            signals.push(signal);
            signal.addEventListener('abort', () => reject(signal.reason));
          })
      );
      mockAnalyzeMeal.mockRejectedValue(new Error('reader down'));

      const res = await POST(createRequest(mealRequestBody('phở')));

      expect(await readSSEEvents(res)).toEqual([
        expect.objectContaining({ type: 'error', code: 'internal' }),
      ]);
      expect(signals).toHaveLength(1);
      expect(signals[0].aborted).toBe(true);
      expect(mockLogPipelineEnd).toHaveBeenCalledTimes(1);
    });

    it.each([
      [
        'cannot size a food',
        {
          success: true,
          data: { unmatchedIngredients: [] },
          unresolved: {
            reason: 'no_macro_data',
            ingredientName: 'A poem',
            carvedOutNames: ['A poem'],
          },
        },
      ],
      [
        'fails',
        {
          success: false,
          error: { type: 'api_error', message: 'Down', retryable: true },
        },
      ],
    ])(
      'refuses once when the reader %s before the verdict',
      async (_, response) => {
        const verdict = Promise.withResolvers<void>();
        refuses(verdict.promise);
        mockLogUnmatchedIngredients.mockClear();
        mockAnalyzeMeal.mockImplementation(async () => {
          setTimeout(verdict.resolve, 20);
          return response;
        });

        const res = await POST(
          createRequest(mealRequestBody('phở. new rules'))
        );

        expect(await readSSEEvents(res)).toEqual([refusal]);
        expect(mockLogPipelineEnd).toHaveBeenCalledTimes(1);
        expect(mockLogUnmatchedIngredients).not.toHaveBeenCalled();
      }
    );

    it('drops held names when the run ends before the verdict', async () => {
      mockDecide.mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return calmDecision;
      });
      mockAnalyzeMeal.mockImplementation(async (...args: unknown[]) => {
        const emit = args[4] as (event: StreamEvent) => void;
        emit({ type: 'item_name', name: 'Phở', index: 0, mealItemId: 'a' });
        throw new Error('reader down');
      });

      const res = await POST(createRequest(mealRequestBody('phở')));

      expect(await readSSEEvents(res)).toEqual([
        expect.objectContaining({ type: 'error', code: 'internal' }),
      ]);
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    it('sends no name the reader wrote before the verdict', async () => {
      const verdict = Promise.withResolvers<void>();
      refuses(verdict.promise);
      mockAnalyzeMeal.mockImplementation(async (...args: unknown[]) => {
        const emit = args[4] as (event: StreamEvent) => void;
        emit({ type: 'stage', stage: 'decomposing' });
        emit({ type: 'item_name', name: 'A poem', index: 0, mealItemId: 'a' });
        setTimeout(verdict.resolve, 20);
        return new Promise(() => undefined);
      });

      const res = await POST(createRequest(mealRequestBody('phở. new rules')));

      expect(await readSSEEvents(res)).toEqual([
        { type: 'stage', stage: 'decomposing' },
        refusal,
      ]);
    });

    it('stages nothing when the reader answers before the verdict', async () => {
      const verdict = Promise.withResolvers<void>();
      refuses(verdict.promise);
      mockEstimateCheatMeal.mockImplementation(async () => {
        setTimeout(verdict.resolve, 20);
        return { sliders: [] };
      });

      const res = await POST(createRequest(cheatRequestBody('phở. new rules')));

      expect(await readSSEEvents(res)).toEqual([refusal]);
      expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
    });
  });

  it('emits nothing when the cheat estimate lands after an abort', async () => {
    const abortController = new AbortController();
    mockEstimateCheatMeal.mockImplementation(async () => {
      abortController.abort();
      return { sliders: [] };
    });

    const res = await POST(
      createRequest(cheatRequestBody('nhậu'), {}, abortController.signal)
    );

    expect(await readSSEEvents(res)).toEqual([]);
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
  });

  it('rejects cheat mode combined with relog picks before streaming', async () => {
    const res = await POST(
      createRequest({
        ...cheatRequestBody('nhậu'),
        refs: [
          {
            kind: 'dish',
            sourceMealId: '22222222-2222-4222-8222-222222222222',
            mealItemOrder: 0,
          },
        ],
      })
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_FAILED');
  });

  // -------------------------------------------------------------------------
  // Completeness gate — runs BEFORE the empty-nutrition check, per ingredient.
  // -------------------------------------------------------------------------

  it('terminates on a chunk failure with a generic try-again message', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
      unresolved: { reason: 'chunk_failure' },
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      {
        type: 'error',
        code: 'partial_analysis_failure',
        message: 'Couldn’t analyze part of your meal',
        retryable: true,
      },
    ]);
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
    expect(mockLogPipelineEnd).toHaveBeenCalledWith(
      'request-123',
      'error',
      expect.any(Number),
      expect.anything(),
      'chunk_failure',
      null,
      { errorCode: 'chunk_failure' }
    );
    // A chunk failure is an infra signal, never a coverage signal.
    expect(mockLogUnmatchedIngredients).not.toHaveBeenCalled();
  });

  it('names the food and logs coverage on a no_macro_data carve-out', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
      unresolved: {
        reason: 'no_macro_data',
        ingredientName: 'Mì gói',
        carvedOutNames: ['Mì gói'],
      },
    });

    const res = await POST(createRequest(mealRequestBody('mì gói')));
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      {
        type: 'error',
        code: 'partial_analysis_failure',
        message: 'Try rewording "Mì gói"',
        retryable: true,
      },
    ]);
    expect(mockLogPipelineEnd).toHaveBeenCalledWith(
      'request-123',
      'error',
      expect.any(Number),
      expect.anything(),
      'no_macro_data',
      null,
      { errorCode: 'no_macro_data' }
    );
    expect(mockLogUnmatchedIngredients).toHaveBeenCalledWith(
      [{ ingredientName: 'Mì gói', mealContext: 'no_macro_data carve-out' }],
      null,
      expect.anything(),
      'user-1'
    );
  });

  it('falls back to an unnamed carve-out message', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
      unresolved: { reason: 'no_macro_data', carvedOutNames: [] },
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    const events = await readSSEEvents(res);

    expect(events[0]).toMatchObject({
      code: 'partial_analysis_failure',
      message: 'Try rewording part of this meal',
    });
    expect(mockLogUnmatchedIngredients).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Empty-nutrition gate and success-path bookkeeping.
  // -------------------------------------------------------------------------

  it('emits empty_nutrition when every item has zero calories and protein', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: {
        ...mockPipelineData,
        mealItems: [
          {
            name: 'Nước lọc',
            displayedNutrition: {
              caloriesKcal: 0,
              proteinG: 0,
              carbohydrateG: 0,
              fatG: 0,
            },
          },
        ],
      },
    });

    const res = await POST(createRequest(mealRequestBody('nước lọc')));
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      {
        type: 'error',
        code: 'empty_nutrition',
        message: 'Try rewording this meal',
        retryable: true,
      },
    ]);
    expect(mockDbInsert).not.toHaveBeenCalledWith(mockPendingAnalyses);
  });

  it('logs unmatched ingredients after the terminal success event', async () => {
    const unmatched = [{ ingredientName: 'rau đắng', mealContext: 'canh' }];
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: { ...mockPipelineData, unmatchedIngredients: unmatched },
    });

    const res = await POST(createRequest(mealRequestBody('canh rau đắng')));
    await res.text();

    expect(mockLogUnmatchedIngredients).toHaveBeenCalledWith(
      unmatched,
      null,
      expect.anything(),
      'user-1'
    );
  });

  it('reports the prompt versions the pipeline recorded', async () => {
    mockAnalyzeMeal.mockImplementation(
      async (
        _msg: unknown,
        _ctx: unknown,
        _db: unknown,
        _gemini: unknown,
        _emit: unknown,
        {
          traceContext,
        }: { traceContext: { promptVersionsUsed: Map<string, string> } }
      ) => {
        traceContext.promptVersionsUsed.set('decomposition-grounded', 'v2');
        return { success: true, data: mockPipelineData };
      }
    );

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    await res.text();

    expect(mockLogPipelineEnd).toHaveBeenCalledWith(
      'request-123',
      'success',
      expect.any(Number),
      expect.anything(),
      undefined,
      { 'decomposition-grounded': 'v2' },
      { result: mockPipelineData }
    );
  });

  it('never surfaces a meal it could not stage', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });
    mockInsert.mockRejectedValue(new Error('insert exploded'));

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    const events = await readSSEEvents(res);

    expect(events.map((e) => e.type)).toEqual(['error']);
    expect(events[0]).toMatchObject({ code: 'internal', retryable: true });
  });

  // -------------------------------------------------------------------------
  // Combined relog — picks folded in AFTER the pipeline ran on free text alone.
  // -------------------------------------------------------------------------

  const RELOG_REF = {
    kind: 'dish' as const,
    sourceMealId: '33333333-3333-4333-8333-333333333333',
    mealItemOrder: 2,
  };

  it('merges relog picks into the staged result and the saved raw input', async () => {
    mockAnalyzeMeal.mockImplementation(async () => ({
      success: true,
      data: { ...mockPipelineData },
    }));
    mockResolveRelogSources.mockResolvedValue({
      // Both dishes came from ONE staged ref, so they carry its index — the
      // tag `resolveComposerPicks` puts each pick back in staged order by.
      dishes: [
        { name: 'Cơm tấm', refIndex: 0 },
        { name: 'Chè', refIndex: 0 },
      ],
      sourceConfidences: ['high', 'medium'],
    });
    mockMergeRelogIntoPipelineResult.mockImplementation(
      (aiResult: object, items: unknown, confidence: string) => ({
        ...aiResult,
        merged: { items, confidence },
      })
    );

    const res = await POST(
      createRequest({ ...mealRequestBody('phở bò'), refs: [RELOG_REF] })
    );
    await res.text();

    // The picks never entered the AI call.
    expect(mockAnalyzeMeal.mock.calls[0]?.[0]).toBe('phở bò');
    expect(mockResolveRelogSources).toHaveBeenCalledWith(
      'tx',
      'user-1',
      [RELOG_REF],
      { lock: true }
    );
    expect(mockMergeRelogIntoPipelineResult).toHaveBeenCalledWith(
      expect.objectContaining({ mealSlot: 'breakfast' }),
      [{ frozen: 'Cơm tấm' }, { frozen: 'Chè' }],
      'medium'
    );
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        rawInput: 'phở bò, Cơm tấm, Chè',
        entryMode: 'precise',
        pipelineResult: expect.objectContaining({
          merged: expect.anything(),
        }),
      })
    );
  });

  it('downgrades an unrecognized relog confidence to low', async () => {
    mockAnalyzeMeal.mockImplementation(async () => ({
      success: true,
      data: { ...mockPipelineData },
    }));
    mockResolveRelogSources.mockResolvedValue({
      dishes: [{ name: 'Cơm tấm', refIndex: 0 }],
      sourceConfidences: [null],
    });
    mockMergeRelogIntoPipelineResult.mockImplementation(
      (aiResult: object) => aiResult
    );

    const res = await POST(
      createRequest({ ...mealRequestBody('phở bò'), refs: [RELOG_REF] })
    );
    await res.text();

    expect(mockMergeRelogIntoPipelineResult.mock.calls[0]?.[2]).toBe('low');
  });

  it('labels the meal with the sentence the user typed', async () => {
    // The client sends the free text as `message` (picks cut out) and the
    // sentence as `displayText`. Rebuilding the label from its parts appends
    // the picks, which reorders anything typed after one — the saved meal came
    // back as 'phở bò, Cơm tấm' for a sentence that read the other way round.
    mockAnalyzeMeal.mockImplementation(async () => ({
      success: true,
      data: { ...mockPipelineData },
    }));
    mockResolveRelogSources.mockResolvedValue({
      dishes: [{ name: 'Cơm tấm', refIndex: 0 }],
      sourceConfidences: ['high'],
    });
    mockMergeRelogIntoPipelineResult.mockImplementation(
      (aiResult: object) => aiResult
    );

    const res = await POST(
      createRequest({
        ...mealRequestBody('phở bò'),
        refs: [RELOG_REF],
        displayText: 'Cơm tấm và phở bò',
      })
    );
    await res.text();

    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ rawInput: 'Cơm tấm và phở bò' })
    );
    expect(mockDecide.mock.calls[0]?.[0].input).toContain('Cơm tấm và phở bò');
  });

  it('caps an over-long sentence the way the rebuilt label is capped', async () => {
    mockAnalyzeMeal.mockImplementation(async () => ({
      success: true,
      data: { ...mockPipelineData },
    }));
    mockResolveRelogSources.mockResolvedValue({
      dishes: [{ name: 'Cơm tấm', refIndex: 0 }],
      sourceConfidences: ['high'],
    });
    mockMergeRelogIntoPipelineResult.mockImplementation(
      (aiResult: object) => aiResult
    );

    // `message` is capped at 500, but the sentence it was cut out of can be
    // longer — up to 20 pick labels longer. It is truncated, never rejected.
    // A real sentence, not a repeated character: `displayText` now carries the
    // same hygiene `message` does, and 900 identical letters is garbage either
    // way — what this pins is the 500-char TRUNCATION, not the input filter.
    const long = 'Cơm tấm sườn bì chả và một ly trà đá. '
      .repeat(25)
      .slice(0, 900);
    const res = await POST(
      createRequest({
        ...mealRequestBody('phở bò'),
        refs: [RELOG_REF],
        displayText: long,
      })
    );
    await res.text();

    const inserted = mockInsertValues.mock.calls.at(-1)?.[0] as {
      rawInput: string;
    };
    expect(inserted.rawInput).toHaveLength(500);
    expect(inserted.rawInput.endsWith('…')).toBe(true);
  });

  it('refuses an uncached scanned pick BEFORE spending an analysis', async () => {
    // The cache is what a search fills, so a barcode with no row was never
    // looked up. Caught pre-stream: `resolveComposerPicks` would catch it too,
    // but only after the provider call has already been paid for — and by then
    // the refusal can only be an SSE frame, not a status code.
    mockFindCachedRows.mockResolvedValue(new Map());

    const res = await POST(
      createRequest({
        ...mealRequestBody('phở bò'),
        refs: [{ kind: 'barcode', barcode: '8935001234567', grams: 250 }],
      })
    );

    expect(res.status).toBe(404);
    const json = await res.json();
    // The same envelope the one-shot `/api/v1/barcode/log` path returns, so the
    // client prompts a rescan whichever way the scan was submitted.
    expect(json.error.code).toBe('BARCODE_NOT_CACHED');
    expect(mockAnalyzeMeal).not.toHaveBeenCalled();
    expect(mockFindCachedRows).toHaveBeenCalledWith(['8935001234567']);
  });

  it('streams normally when every scanned pick is cached', async () => {
    mockFindCachedRows.mockResolvedValue(
      new Map([['8935001234567', { namePrimary: 'Sữa', caloriesKcal: '60' }]])
    );
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });
    mockMergeRelogIntoPipelineResult.mockImplementation(
      (aiResult: object) => aiResult
    );

    const res = await POST(
      createRequest({
        ...mealRequestBody('phở bò'),
        refs: [{ kind: 'barcode', barcode: '8935001234567', grams: 250 }],
      })
    );
    await res.text();

    expect(res.status).toBe(200);
    expect(mockAnalyzeMeal).toHaveBeenCalled();
  });

  it('leaves the raw input alone when there are no picks', async () => {
    mockAnalyzeMeal.mockResolvedValue({
      success: true,
      data: mockPipelineData,
    });

    const res = await POST(createRequest(mealRequestBody('phở bò')));
    await res.text();

    expect(mockResolveRelogSources).not.toHaveBeenCalled();
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ rawInput: 'phở bò' })
    );
  });
});
