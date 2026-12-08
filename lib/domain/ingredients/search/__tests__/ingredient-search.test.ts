import { beforeEach, describe, expect, it, vi } from 'vitest';

const execute = vi.fn();
const resolveQueryEmbedding = vi.fn();
const cacheQueryEmbedding = vi.fn();
const generateEmbeddingBatch = vi.fn();
const cardIndexCatalog = vi.fn();
const searchCardIndex = vi.fn();
const getCardCatalog = vi.fn();
const lexicalCatalogSearch = vi.fn();

vi.mock('@/lib/infra/db/client', () => ({
  db: { execute },
}));

vi.mock('@/lib/ai/cache/embedding-cache', () => ({
  resolveQueryEmbedding,
  cacheQueryEmbedding,
}));

vi.mock('@/lib/ai/matching/cards/search-index/search-index', () => ({
  cardIndexCatalog,
  searchCardIndex,
}));

vi.mock('@/lib/ai/matching/cards/catalog', () => ({
  getCardCatalog,
}));

vi.mock('@/lib/ai/provider/provider', () => ({
  resolveGeminiProvider: () => ({ kind: 'test' }),
  createGeminiClient: () => ({ generateEmbeddingBatch }),
}));

vi.mock('../card-enrichment', () => ({
  attachCardDisplay: async <T>(results: T) => results,
}));

const { searchIngredients } = await import('../ingredient-search');

const riceDbRow = {
  id: 'fct-rice',
  name_primary: 'Cơm trắng',
  name_alt: ['cơm'],
  name_en: 'White rice',
  state: 'cooked',
  calories_kcal: '130',
  protein_g: '2.7',
  carbohydrate_g: '28',
  fat_g: null,
};

function sqlOfCall(index: number): string {
  return JSON.stringify(execute.mock.calls[index][0]);
}

beforeEach(() => {
  execute.mockReset();
  resolveQueryEmbedding.mockReset();
  cacheQueryEmbedding.mockReset();
  generateEmbeddingBatch.mockReset();
  cardIndexCatalog.mockReset();
  searchCardIndex.mockReset();
  getCardCatalog.mockReset();
  lexicalCatalogSearch.mockReset();

  cardIndexCatalog.mockResolvedValue({
    lexical: { search: lexicalCatalogSearch },
  });
  getCardCatalog.mockResolvedValue(null);
  lexicalCatalogSearch.mockReturnValue([]);
  searchCardIndex.mockResolvedValue([[]]);
  resolveQueryEmbedding.mockResolvedValue(null);
  generateEmbeddingBatch.mockResolvedValue([]);
});

describe('searchIngredients — row parsing', () => {
  it('maps a row, parsing the numeric strings the driver returns', async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `fct-${i}`);
    lexicalCatalogSearch.mockReturnValueOnce(ids);
    execute.mockResolvedValueOnce(ids.map((id) => ({ ...riceDbRow, id })));

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'com trang',
      limit: 10,
    });

    expect(results).toHaveLength(10);
    expect(results[0]).toEqual({
      id: 'fct-0',
      namePrimary: 'Cơm trắng',
      nameEn: 'White rice',
      nameAlt: ['cơm'],
      state: 'cooked',
      similarity: 1,
      per100g: {
        caloriesKcal: 130,
        proteinG: 2.7,
        carbohydrateG: 28,
        fatG: null,
      },
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(sqlOfCall(0)).toContain('WHERE v.id IN');
  });

  it('normalises a null or non-array name_alt to null', async () => {
    lexicalCatalogSearch.mockReturnValueOnce(['null-alt', 'string-alt']);
    execute
      .mockResolvedValueOnce([
        { ...riceDbRow, id: 'null-alt', name_alt: null },
        { ...riceDbRow, id: 'string-alt', name_alt: 'com' },
      ])
      .mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'com trang',
      limit: 10,
    });

    expect(results.map((r) => r.nameAlt)).toEqual([null, null]);
  });

  it('carries a null name_en and null macros through as null', async () => {
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute
      .mockResolvedValueOnce([
        {
          ...riceDbRow,
          name_en: null,
          calories_kcal: null,
          protein_g: null,
          carbohydrate_g: null,
        },
      ])
      .mockResolvedValueOnce([]);

    const [result] = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'com trang',
      limit: 10,
    });

    expect(result.nameEn).toBeNull();
    expect(result.per100g).toEqual({
      caloriesKcal: null,
      proteinG: null,
      carbohydrateG: null,
      fatG: null,
    });
  });
});

describe('searchIngredients — recent foods', () => {
  it('returns the recents list, scoped to the user, when q is empty', async () => {
    execute.mockResolvedValueOnce([
      { ...riceDbRow, similarity: undefined, last_used: new Date() },
    ]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: '',
      limit: 10,
    });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(sqlOfCall(0)).toContain('meal_items');
    expect(sqlOfCall(0)).toContain('user-123');
    expect(results[0].similarity).toBe(1);
  });
});

describe('searchIngredients — retrieval arms', () => {
  it('uses the in-container card lexical index instead of Postgres fuzzy_match', async () => {
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    await searchIngredients({
      userId: 'user-123',
      q: 'com trang',
      limit: 10,
      allowLiveEmbedding: true,
    });

    expect(lexicalCatalogSearch).toHaveBeenCalledWith('com trang', 10);
    expect(sqlOfCall(0)).not.toContain('fuzzy_match_ingredients');
    expect(sqlOfCall(0)).toContain('WHERE v.id IN');
  });

  it('falls back to DB card catalog when the artifact catalog is not loaded', async () => {
    cardIndexCatalog.mockResolvedValueOnce(null);
    getCardCatalog.mockResolvedValueOnce({
      lexical: { search: lexicalCatalogSearch },
    });
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'com trang',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(getCardCatalog).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r.id)).toEqual(['fct-rice']);
  });

  it('supplements lexical results with flagged semantic matches from the in-container worker', async () => {
    resolveQueryEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    searchCardIndex.mockResolvedValueOnce([
      [
        { id: 'fct-rice', similarity: 0.9 },
        { id: 'fct-breast', similarity: 0.85 },
        { id: 'fct-below', similarity: 0.5 },
      ],
    ]);
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([
        riceDbRow,
        { ...riceDbRow, id: 'fct-breast', name_primary: 'Ức gà' },
      ])
      .mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(searchCardIndex).toHaveBeenCalledWith([[0.1, 0.2, 0.3]], 3_000);
    expect(sqlOfCall(1)).not.toContain('match_ingredients');
    expect(results.map((r) => r.id)).toEqual(['fct-rice', 'fct-breast']);
    expect(results[0].semantic).toBeUndefined();
    expect(results[1].semantic).toBe(true);
  });

  it('live-embeds and caches when the query has no cached embedding', async () => {
    resolveQueryEmbedding.mockResolvedValue(null);
    generateEmbeddingBatch.mockResolvedValue([[0.5, 0.6]]);
    searchCardIndex.mockResolvedValueOnce([
      [{ id: 'fct-rice', similarity: 0.8 }],
    ]);
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(generateEmbeddingBatch).toHaveBeenCalledWith(['lườn gà']);
    expect(cacheQueryEmbedding).toHaveBeenCalled();
    expect(results[0].semantic).toBe(true);
  });

  describe('without AI-processing consent', () => {
    it('never live-embeds the query on a cache miss — lexical results only', async () => {
      resolveQueryEmbedding.mockResolvedValue(null);
      generateEmbeddingBatch.mockResolvedValue([[0.5, 0.6]]);
      lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
      execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

      const results = await searchIngredients({
        userId: 'user-123',
        allowLiveEmbedding: false,
        q: 'lườn gà',
        limit: 10,
      });

      expect(generateEmbeddingBatch).not.toHaveBeenCalled();
      expect(cacheQueryEmbedding).not.toHaveBeenCalled();
      expect(searchCardIndex).not.toHaveBeenCalled();
      expect(results.map((r) => r.id)).toEqual(['fct-rice']);
    });

    it('still uses an already-cached embedding, which sends nothing out', async () => {
      resolveQueryEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
      searchCardIndex.mockResolvedValueOnce([
        [{ id: 'fct-rice', similarity: 0.8 }],
      ]);
      execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

      const results = await searchIngredients({
        userId: 'user-123',
        allowLiveEmbedding: false,
        q: 'lườn gà',
        limit: 10,
      });

      expect(generateEmbeddingBatch).not.toHaveBeenCalled();
      expect(results[0].semantic).toBe(true);
    });
  });

  it('skips the embedding arm entirely for a 1-character query', async () => {
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    await searchIngredients({
      userId: 'user-123',
      q: 'g',
      limit: 10,
      allowLiveEmbedding: true,
    });

    expect(resolveQueryEmbedding).not.toHaveBeenCalled();
    expect(generateEmbeddingBatch).not.toHaveBeenCalled();
    expect(searchCardIndex).not.toHaveBeenCalled();
  });

  it('degrades to lexical-only when the embedding lookup fails', async () => {
    resolveQueryEmbedding.mockRejectedValue(new Error('embed infra down'));
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(results.map((r) => r.id)).toEqual(['fct-rice']);
  });

  it('degrades to lexical-only when the worker search throws', async () => {
    resolveQueryEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    searchCardIndex.mockRejectedValueOnce(new Error('worker unavailable'));
    execute.mockResolvedValueOnce([riceDbRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(results.map((r) => r.id)).toEqual(['fct-rice']);
  });
});

describe('searchIngredients — substring backfill', () => {
  it('backfills a short-query result set, deduped against what ranked', async () => {
    lexicalCatalogSearch.mockReturnValueOnce(['fct-rice']);
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([
        riceDbRow,
        { ...riceDbRow, id: 'fct-rice-2', name_primary: 'Cơm gạo lứt' },
      ]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'cơm',
      limit: 10,
    });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(sqlOfCall(1)).toContain('search_text_ascii');
    expect(results.map((r) => r.id)).toEqual(['fct-rice', 'fct-rice-2']);
  });

  it('stops backfilling at the limit', async () => {
    const ids = Array.from({ length: 9 }, (_, i) => `lex-${i}`);
    lexicalCatalogSearch.mockReturnValueOnce(ids);
    execute
      .mockResolvedValueOnce(ids.map((id) => ({ ...riceDbRow, id })))
      .mockResolvedValueOnce([
        { ...riceDbRow, id: 'sub-0' },
        { ...riceDbRow, id: 'sub-1' },
        { ...riceDbRow, id: 'sub-2' },
      ]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'com trang',
      limit: 10,
    });

    expect(results).toHaveLength(10);
    expect(results.at(-1)?.id).toBe('sub-0');
  });

  it('does not fire when the ranked list already fills the limit', async () => {
    resolveQueryEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    lexicalCatalogSearch.mockReturnValueOnce(['lex-0', 'lex-1', 'lex-2']);
    searchCardIndex.mockResolvedValueOnce([[{ id: 'sem-0', similarity: 0.9 }]]);
    execute
      .mockResolvedValueOnce([
        { ...riceDbRow, id: 'lex-0' },
        { ...riceDbRow, id: 'lex-1' },
        { ...riceDbRow, id: 'lex-2' },
      ])
      .mockResolvedValueOnce([{ ...riceDbRow, id: 'sem-0' }]);

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'ức gà',
      limit: 2,
    });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(results.map((r) => r.id)).toEqual(['sem-0', 'lex-0']);
  });
});
