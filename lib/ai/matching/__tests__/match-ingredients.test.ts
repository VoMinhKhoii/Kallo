import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DecomposedIngredientV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { AppDb } from '@/lib/infra/db/client';

const { cardsMock, statusMock, prewarmFactoryMock, catalogMock } = vi.hoisted(
  () => ({
    cardsMock: vi.fn(),
    statusMock: vi.fn(() => 'disabled'),
    prewarmFactoryMock: vi.fn(() => vi.fn()),
    catalogMock: vi.fn().mockResolvedValue(null),
  })
);
vi.mock('@/lib/ai/matching/cards/catalog', () => ({
  getCardCatalog: catalogMock,
}));
vi.mock('@/lib/ai/matching/cards/prewarm', () => ({
  createCardEmbeddingPrewarm: prewarmFactoryMock,
}));
vi.mock('@/lib/ai/matching/cards/retrieval', () => ({
  MATCH_EXPIRED: 'expired',
  matchCardCandidates: cardsMock,
}));
vi.mock('@/lib/ai/matching/cards/search-index/search-index', () => ({
  cardIndexStatus: statusMock,
}));

const { createMatchingPrewarm, matchIngredients } = await import(
  '../match-ingredients'
);

const ings = [
  { rawName: 'Cơm', canonicalName: 'Cơm' },
  { rawName: 'Cá', canonicalName: 'Cá' },
] as DecomposedIngredientV2[];
const run = (opts?: { deadlineAt?: number }) =>
  matchIngredients(
    ings,
    [null, null],
    {} as AppDb,
    {} as GeminiClient,
    { k: 8, concurrency: 4 },
    opts
  );

beforeEach(() => vi.clearAllMocks());

describe('matchIngredients', () => {
  it('leaves ingredients unmatched when card matching expired', async () => {
    cardsMock.mockResolvedValue('expired');
    expect(await run({ deadlineAt: Date.now() + 5_000 })).toEqual([
      { ingredientIndex: 0, candidates: [] },
      { ingredientIndex: 1, candidates: [] },
    ]);
  });

  it('leaves ingredients unmatched when card retrieval is not ready', async () => {
    cardsMock.mockResolvedValue(null);
    expect(await run({ deadlineAt: Date.now() + 5_000 })).toEqual([
      { ingredientIndex: 0, candidates: [] },
      { ingredientIndex: 1, candidates: [] },
    ]);
    expect(cardsMock.mock.calls[0][3]).toEqual({
      deadlineAt: expect.any(Number),
    });
  });

  it('returns card matches when available', async () => {
    const matched = [
      { ingredientIndex: 0, candidates: [] },
      { ingredientIndex: 1, candidates: [] },
    ];
    cardsMock.mockResolvedValue(matched);
    expect(await run()).toBe(matched);
  });
});

describe('createMatchingPrewarm', () => {
  it('returns a no-op without embedding when card index is disabled or failed', () => {
    const signal = new AbortController().signal;
    for (const status of ['disabled', 'failed'] as const) {
      prewarmFactoryMock.mockClear();
      catalogMock.mockClear();
      statusMock.mockReturnValueOnce(status);

      const warm = createMatchingPrewarm(
        {} as AppDb,
        {} as GeminiClient,
        signal
      );
      warm('{"mealItems":[]}');

      expect(catalogMock).toHaveBeenCalledTimes(1);
      expect(prewarmFactoryMock).not.toHaveBeenCalled();
    }
  });

  it('creates card embedding prewarm when card index is loading or ready', () => {
    const signal = new AbortController().signal;
    for (const status of ['loading', 'ready'] as const) {
      prewarmFactoryMock.mockClear();
      statusMock.mockReturnValueOnce(status);

      createMatchingPrewarm({} as AppDb, {} as GeminiClient, signal);

      expect(prewarmFactoryMock).toHaveBeenCalledTimes(1);
    }
  });
});
