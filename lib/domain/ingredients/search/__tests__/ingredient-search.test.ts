import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLexicalIndex } from '@/lib/ai/matching/cards/lexical-index';

const execute = vi.fn();
const resolveQueryEmbedding = vi.fn();
const cacheQueryEmbedding = vi.fn();
const generateEmbeddingBatch = vi.fn();
const cardIndexCatalog = vi.fn();
const searchCardIndex = vi.fn();
const getCardCatalog = vi.fn();
const lexicalCatalogSearchScored = vi.fn();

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
const { MIN_LEXICAL_SCORE } = await import('../lexical-search');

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

function scoredHits(ids: string[], score = 0.9) {
  return ids.map((id, i) => ({ id, score: Math.max(0.3, score - i * 0.01) }));
}

beforeEach(() => {
  execute.mockReset();
  resolveQueryEmbedding.mockReset();
  cacheQueryEmbedding.mockReset();
  generateEmbeddingBatch.mockReset();
  cardIndexCatalog.mockReset();
  searchCardIndex.mockReset();
  getCardCatalog.mockReset();
  lexicalCatalogSearchScored.mockReset();

  cardIndexCatalog.mockResolvedValue({
    lexical: { searchScored: lexicalCatalogSearchScored },
  });
  getCardCatalog.mockResolvedValue(null);
  lexicalCatalogSearchScored.mockReturnValue([]);
  searchCardIndex.mockResolvedValue([[]]);
  resolveQueryEmbedding.mockResolvedValue(null);
  generateEmbeddingBatch.mockResolvedValue([]);
  execute.mockResolvedValue([]);
});

describe('searchIngredients — row parsing', () => {
  it('maps a row, parsing the numeric strings the driver returns', async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `fct-${i}`);
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(ids, 1));
    execute
      .mockResolvedValueOnce(ids.map((id) => ({ ...riceDbRow, id })))
      .mockResolvedValueOnce([]);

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
    expect(execute).toHaveBeenCalledTimes(2);
    expect(sqlOfCall(0)).toContain('WHERE v.id IN');
    expect(sqlOfCall(1)).toContain('NOT EXISTS');
  });

  it('normalises a null or non-array name_alt to null', async () => {
    lexicalCatalogSearchScored.mockReturnValueOnce(
      scoredHits(['null-alt', 'string-alt'])
    );
    execute
      .mockResolvedValueOnce([
        { ...riceDbRow, id: 'null-alt', name_alt: null },
        { ...riceDbRow, id: 'string-alt', name_alt: 'com' },
      ])
      .mockResolvedValueOnce([])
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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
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
      .mockResolvedValueOnce([])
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
  it('uses the in-container card lexical index with a score floor instead of Postgres fuzzy_match', async () => {
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await searchIngredients({
      userId: 'user-123',
      q: 'com trang',
      limit: 10,
      allowLiveEmbedding: true,
    });

    expect(lexicalCatalogSearchScored).toHaveBeenCalledWith(
      'com trang',
      10,
      MIN_LEXICAL_SCORE
    );
    expect(sqlOfCall(0)).not.toContain('fuzzy_match_ingredients');
    expect(sqlOfCall(0)).toContain('WHERE v.id IN');
  });

  it('finds uncarded barcode-scanned products even when the card index has no hits', async () => {
    const fairlifeRow = {
      ...riceDbRow,
      id: 'off_0811620021425',
      name_primary: 'Fairlife 2% Ultra-Filtered Milk',
      name_en: 'Fairlife 2% Ultra-Filtered Milk',
      name_alt: null,
      similarity: 0.9,
    };
    lexicalCatalogSearchScored.mockReturnValueOnce([]);
    execute.mockResolvedValueOnce([fairlifeRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'fairlife',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(results.map((r) => r.id)).toEqual(['off_0811620021425']);
    expect(sqlOfCall(0)).toContain('NOT EXISTS');
    expect(sqlOfCall(0)).toContain('extensions.unaccent');
  });

  it('preserves diacritics when querying uncarded products', async () => {
    const haoHaoRow = {
      ...riceDbRow,
      id: 'off_8934563138165',
      name_primary: 'Mì ăn liền Hảo Hảo tôm chua cay',
      name_en: null,
      name_alt: null,
      similarity: 0.7,
    };
    lexicalCatalogSearchScored.mockReturnValueOnce([]);
    execute.mockResolvedValueOnce([haoHaoRow]).mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'hảo hảo',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(results.map((r) => r.id)).toEqual(['off_8934563138165']);
    expect(sqlOfCall(0)).toContain('NOT EXISTS');
    expect(sqlOfCall(0)).not.toContain('extensions.unaccent');
  });

  it('merges matching uncarded products alongside card hits', async () => {
    const cardMilk = {
      ...riceDbRow,
      id: 'usda_milk',
      name_primary: 'Sữa tươi',
      name_en: 'Whole milk',
    };
    const scannedMilk = {
      ...riceDbRow,
      id: 'fdc_fairlife',
      name_primary: 'Fairlife Milk',
      name_en: 'Fairlife Milk',
      similarity: 0.9,
    };
    lexicalCatalogSearchScored.mockReturnValueOnce([
      { id: 'usda_milk', score: 0.8 },
    ]);
    execute
      .mockResolvedValueOnce([cardMilk])
      .mockResolvedValueOnce([scannedMilk])
      .mockResolvedValueOnce([]);

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'milk',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(results.map((r) => r.id)).toEqual(['fdc_fairlife', 'usda_milk']);
  });

  it('drops accidental single-trigram noise below MIN_LEXICAL_SCORE', () => {
    const index = buildLexicalIndex(
      new Map([
        ['kefir', new Set(['Lifeway kefir', 'Quaker Life cereal'])],
        ['ribs', new Set(['Beef short ribs', 'Sườn bò'])],
        ['rice', new Set(['Cơm trắng', 'White rice'])],
      ])
    );

    expect(index.searchScored('fairlife', 10, MIN_LEXICAL_SCORE)).toEqual([]);
    expect(index.searchScored('hảo hảo', 10, MIN_LEXICAL_SCORE)).toEqual([]);
    expect(index.searchScored('zzqx', 10, MIN_LEXICAL_SCORE)).toEqual([]);
    expect(
      index.searchScored('com trang', 10, MIN_LEXICAL_SCORE).map((h) => h.id)
    ).toEqual(['rice']);
  });

  it('falls back to DB card catalog when the artifact catalog is not loaded', async () => {
    cardIndexCatalog.mockResolvedValueOnce(null);
    getCardCatalog.mockResolvedValueOnce({
      lexical: { searchScored: lexicalCatalogSearchScored },
    });
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    searchCardIndex.mockResolvedValueOnce([
      [
        { id: 'fct-rice', similarity: 0.9 },
        { id: 'fct-breast', similarity: 0.85 },
        { id: 'fct-below', similarity: 0.5 },
      ],
    ]);
    execute.mockImplementation(async (query: unknown) => {
      const text = JSON.stringify(query);
      if (text.includes('fct-breast')) {
        return [
          riceDbRow,
          { ...riceDbRow, id: 'fct-breast', name_primary: 'Ức gà' },
        ];
      }
      if (text.includes('WHERE v.id IN')) return [riceDbRow];
      return [];
    });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(searchCardIndex).toHaveBeenCalledWith([[0.1, 0.2, 0.3]], 3_000);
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
    execute.mockImplementation(async (query: unknown) => {
      const text = JSON.stringify(query);
      if (text.includes('WHERE v.id IN')) return [riceDbRow];
      return [];
    });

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
      lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
      execute
        .mockResolvedValueOnce([riceDbRow])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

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
      execute.mockImplementation(async (query: unknown) => {
        const text = JSON.stringify(query);
        if (text.includes('WHERE v.id IN')) return [riceDbRow];
        return [];
      });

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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    searchCardIndex.mockRejectedValueOnce(new Error('worker unavailable'));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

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
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    execute
      .mockResolvedValueOnce([riceDbRow])
      .mockResolvedValueOnce([])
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

    expect(execute).toHaveBeenCalledTimes(3);
    expect(sqlOfCall(2)).toContain('search_text_ascii');
    expect(results.map((r) => r.id)).toEqual(['fct-rice', 'fct-rice-2']);
  });

  it('stops backfilling at the limit', async () => {
    const ids = Array.from({ length: 9 }, (_, i) => `lex-${i}`);
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(ids));
    execute
      .mockResolvedValueOnce(ids.map((id) => ({ ...riceDbRow, id })))
      .mockResolvedValueOnce([])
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
    lexicalCatalogSearchScored.mockReturnValueOnce(
      scoredHits(['lex-0', 'lex-1', 'lex-2'])
    );
    searchCardIndex.mockResolvedValueOnce([[{ id: 'sem-0', similarity: 0.9 }]]);
    execute.mockImplementation(async (query: unknown) => {
      const text = JSON.stringify(query);
      if (text.includes('sem-0')) return [{ ...riceDbRow, id: 'sem-0' }];
      if (text.includes('WHERE v.id IN')) {
        return [
          { ...riceDbRow, id: 'lex-0' },
          { ...riceDbRow, id: 'lex-1' },
          { ...riceDbRow, id: 'lex-2' },
        ];
      }
      return [];
    });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'ức gà',
      limit: 2,
    });

    expect(
      execute.mock.calls.some((call) =>
        JSON.stringify(call[0]).includes('search_text_ascii')
      )
    ).toBe(false);
    expect(results.map((r) => r.id)).toEqual(['sem-0', 'lex-0']);
  });
});
