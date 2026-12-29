import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLexicalIndex } from '@/lib/ai/matching/cards/lexical-index';

const execute = vi.fn();
const resolveQueryEmbedding = vi.fn();
const cacheQueryEmbedding = vi.fn();
const generateEmbeddingBatch = vi.fn();
const cardIndexCatalog = vi.fn();
const cardIndexStatus = vi.fn();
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
  cardIndexStatus,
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
const { clearUncardedRowsCacheForTests } = await import('../uncarded-search');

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

function allSqlCalls(): string[] {
  return execute.mock.calls.map((call) => JSON.stringify(call[0]));
}

function scoredHits(ids: string[], score = 0.9) {
  return ids.map((id, i) => ({ id, score: Math.max(0.4, score - i * 0.01) }));
}

function routeExecute(routes: {
  byId?: Record<string, unknown>[];
  uncarded?: Record<string, unknown>[];
  backfill?: Record<string, unknown>[];
}) {
  execute.mockImplementation(async (query: unknown) => {
    const text = JSON.stringify(query);
    if (text.includes('NOT EXISTS')) return routes.uncarded ?? [];
    if (text.includes('search_text_ascii')) return routes.backfill ?? [];
    if (text.includes('WHERE v.id IN')) return routes.byId ?? [];
    return [];
  });
}

beforeEach(() => {
  clearUncardedRowsCacheForTests();
  execute.mockReset();
  resolveQueryEmbedding.mockReset();
  cacheQueryEmbedding.mockReset();
  generateEmbeddingBatch.mockReset();
  cardIndexCatalog.mockReset();
  cardIndexStatus.mockReset();
  searchCardIndex.mockReset();
  getCardCatalog.mockReset();
  lexicalCatalogSearchScored.mockReset();

  cardIndexCatalog.mockResolvedValue({
    lexical: { searchScored: lexicalCatalogSearchScored },
  });
  cardIndexStatus.mockReturnValue('ready');
  getCardCatalog.mockResolvedValue(null);
  lexicalCatalogSearchScored.mockReturnValue([]);
  searchCardIndex.mockResolvedValue([[]]);
  resolveQueryEmbedding.mockResolvedValue(null);
  generateEmbeddingBatch.mockResolvedValue([]);
  routeExecute({});
});

describe('searchIngredients — row parsing', () => {
  const query = {
    userId: 'user-123',
    allowLiveEmbedding: false,
    q: 'ức gà hầm',
    limit: 1,
  };

  it.each([
    ['CONNECT_TIMEOUT', 1, 2],
    ['CONNECT_TIMEOUT', 2, 2],
    ['42601', 1, 1],
  ] as const)(
    'handles %s on %i nutrition reads',
    async (code, failures, attempts) => {
      lexicalCatalogSearchScored.mockReturnValue(
        scoredHits(['usda_5746_cooked'])
      );
      const failure = new Error('query failed', {
        cause: Object.assign(new Error(), { code }),
      });
      let reads = 0;
      execute.mockImplementation(async (sql: unknown) => {
        if (!JSON.stringify(sql).includes('WHERE v.id IN')) return [];
        if (++reads <= failures) throw failure;
        return [
          { ...riceDbRow, id: 'usda_5746_cooked', name_primary: 'Ức gà hầm' },
        ];
      });
      const response = searchIngredients(query);
      if (failures < attempts) {
        expect((await response)[0].namePrimary).toBe('Ức gà hầm');
      } else {
        await expect(response).rejects.toBe(failure);
      }
      expect(reads).toBe(attempts);
      expect(lexicalCatalogSearchScored).toHaveBeenCalledTimes(1);
      expect(generateEmbeddingBatch).not.toHaveBeenCalled();
    }
  );

  it('maps a row, parsing the numeric strings the driver returns', async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `fct-${i}`);
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(ids, 1));
    routeExecute({ byId: ids.map((id) => ({ ...riceDbRow, id })) });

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
    expect(allSqlCalls().some((s) => s.includes('WHERE v.id IN'))).toBe(true);
    expect(allSqlCalls().some((s) => s.includes('NOT EXISTS'))).toBe(true);
  });

  it('normalises a null or non-array name_alt to null', async () => {
    lexicalCatalogSearchScored.mockReturnValueOnce(
      scoredHits(['null-alt', 'string-alt'])
    );
    routeExecute({
      byId: [
        { ...riceDbRow, id: 'null-alt', name_alt: null },
        { ...riceDbRow, id: 'string-alt', name_alt: 'com' },
      ],
    });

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
    routeExecute({
      byId: [
        {
          ...riceDbRow,
          name_en: null,
          calories_kcal: null,
          protein_g: null,
          carbohydrate_g: null,
        },
      ],
    });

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
    expect(allSqlCalls()[0]).toContain('meal_items');
    expect(allSqlCalls()[0]).toContain('user-123');
    expect(results[0].similarity).toBe(1);
  });
});

describe('searchIngredients — retrieval arms', () => {
  it('uses the in-container card lexical index with a score floor instead of Postgres fuzzy_match', async () => {
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    routeExecute({ byId: [riceDbRow] });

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
    expect(
      allSqlCalls().every((s) => !s.includes('fuzzy_match_ingredients'))
    ).toBe(true);
    expect(allSqlCalls().some((s) => s.includes('WHERE v.id IN'))).toBe(true);
  });

  it('finds bracketed [Brand] Name scanned products on brand + product and reordered queries', async () => {
    const fairlifeRow = {
      ...riceDbRow,
      id: 'off_0811620021425',
      name_primary: '[Fairlife] Milk',
      name_en: 'Milk',
      name_alt: null,
    };
    const vinamilkRow = {
      ...riceDbRow,
      id: 'off_8934673100112',
      name_primary: '[Vinamilk] Sữa tươi',
      name_en: 'Fresh milk',
      name_alt: null,
    };
    lexicalCatalogSearchScored.mockReturnValue([]);
    routeExecute({ uncarded: [fairlifeRow, vinamilkRow] });

    const brandProduct = await searchIngredients({
      userId: 'user-123',
      q: 'fairlife milk',
      limit: 10,
      allowLiveEmbedding: false,
    });
    expect(brandProduct[0].id).toBe('off_0811620021425');
    expect(brandProduct[0].similarity).toBe(1);

    const reordered = await searchIngredients({
      userId: 'user-123',
      q: 'milk fairlife',
      limit: 10,
      allowLiveEmbedding: false,
    });
    expect(reordered[0].id).toBe('off_0811620021425');
    expect(reordered[0].similarity).toBe(1);

    const asciiVi = await searchIngredients({
      userId: 'user-123',
      q: 'vinamilk sua tuoi',
      limit: 10,
      allowLiveEmbedding: false,
    });
    expect(asciiVi.map((r) => r.id)).toEqual(['off_8934673100112']);
    expect(asciiVi[0].similarity).toBe(1);
  });

  it('preserves diacritics when scoring uncarded scanned products', async () => {
    const beefNoodle = {
      ...riceDbRow,
      id: 'off_bo',
      name_primary: '[Hảo Hảo] Mì bò',
      name_en: null,
      name_alt: null,
    };
    const butterCookie = {
      ...riceDbRow,
      id: 'off_bo_butter',
      name_primary: '[Danisa] Bánh bơ',
      name_en: null,
      name_alt: null,
    };
    lexicalCatalogSearchScored.mockReturnValue([]);
    routeExecute({ uncarded: [beefNoodle, butterCookie] });

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'mì bò',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(results.map((r) => r.id)).toEqual(['off_bo']);
  });

  it('caches the uncarded lexical index across searches and shares in-flight loads', async () => {
    const fairlifeRow = {
      ...riceDbRow,
      id: 'off_fairlife',
      name_primary: '[Fairlife] Milk',
      name_en: 'Milk',
      name_alt: null,
    };
    let uncardedLoads = 0;
    execute.mockImplementation(async (query: unknown) => {
      if (JSON.stringify(query).includes('NOT EXISTS')) {
        uncardedLoads += 1;
        await Promise.resolve();
        return [fairlifeRow];
      }
      return [];
    });

    const [a, b] = await Promise.all([
      searchIngredients({
        userId: 'user-123',
        q: 'fairlife',
        limit: 10,
        allowLiveEmbedding: false,
      }),
      searchIngredients({
        userId: 'user-123',
        q: 'fairlife milk',
        limit: 10,
        allowLiveEmbedding: false,
      }),
    ]);
    const c = await searchIngredients({
      userId: 'user-123',
      q: 'milk fairlife',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(uncardedLoads).toBe(1);
    expect(a[0].id).toBe('off_fairlife');
    expect(b[0].id).toBe('off_fairlife');
    expect(c[0].id).toBe('off_fairlife');
  });

  it('keeps scanned products visible even when 10 semantic card hits fill the limit', async () => {
    const semIds = Array.from({ length: 10 }, (_, i) => `sem-${i}`);
    const scannedFairlife = {
      ...riceDbRow,
      id: 'off_fairlife',
      name_primary: '[Fairlife] Milk',
      name_en: 'Milk',
      name_alt: null,
    };
    resolveQueryEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    searchCardIndex.mockResolvedValue([
      semIds.map((id, i) => ({ id, similarity: 0.9 - i * 0.01 })),
    ]);
    execute.mockImplementation(async (query: unknown) => {
      const text = JSON.stringify(query);
      if (text.includes('NOT EXISTS')) return [scannedFairlife];
      if (text.includes('sem-0')) {
        return semIds.map((id) => ({ ...riceDbRow, id, name_primary: 'Sữa' }));
      }
      if (text.includes('usda-milk')) {
        return [{ ...riceDbRow, id: 'usda-milk', name_primary: 'Whole milk' }];
      }
      return [];
    });

    lexicalCatalogSearchScored.mockReturnValueOnce([]);
    const brandQuery = await searchIngredients({
      userId: 'user-123',
      q: 'fairlife milk',
      limit: 10,
      allowLiveEmbedding: true,
    });
    expect(brandQuery).toHaveLength(10);
    expect(brandQuery[0].id).toBe('off_fairlife');

    lexicalCatalogSearchScored.mockReturnValueOnce([
      { id: 'usda-milk', score: 1 },
    ]);
    const genericQuery = await searchIngredients({
      userId: 'user-123',
      q: 'milk',
      limit: 10,
      allowLiveEmbedding: true,
    });
    expect(genericQuery).toHaveLength(10);
    expect(genericQuery.map((r) => r.id)).toContain('off_fairlife');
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

  it('ranks the boiled chicken breast card first for "ức gà luộc", above other boiled chicken parts', async () => {
    const names = new Map([
      [
        'usda_5065_cooked',
        new Set([
          'Thịt gà, gà công nghiệp hoặc gà rán, phần ức, chỉ lấy thịt, đã nấu chín, hầm',
          'Chicken, broilers or fryers, breast, meat only, cooked, stewed',
          'skinless chicken breast, stewed',
          'ức gà luộc',
          'lườn gà luộc',
        ]),
      ],
      [
        'usda_5335_cooked',
        new Set(['Chân gà luộc', 'Chicken, feet, boiled', 'chân gà']),
      ],
      [
        'nin_web_7040002',
        new Set(['Gan gà, luộc', 'Liver, chicken, boiled', 'gan gà luộc']),
      ],
      [
        'nin_web_7056002',
        new Set(['Tim gà, luộc', 'Heart, chicken, boiled', 'tim gà luộc']),
      ],
    ]);
    cardIndexCatalog.mockResolvedValue({ lexical: buildLexicalIndex(names) });
    routeExecute({
      byId: [...names.keys()].map((id) => ({ ...riceDbRow, id })),
    });

    const results = await searchIngredients({
      userId: 'user-123',
      q: 'ức gà luộc',
      limit: 10,
      allowLiveEmbedding: false,
    });

    expect(results).toHaveLength(4);
    expect(results[0]?.id).toBe('usda_5065_cooked');
  });

  it('falls back to DB card catalog when the artifact catalog is not loaded', async () => {
    cardIndexCatalog.mockResolvedValueOnce(null);
    getCardCatalog.mockResolvedValueOnce({
      lexical: { searchScored: lexicalCatalogSearchScored },
    });
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
    routeExecute({ byId: [riceDbRow] });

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
    routeExecute({
      byId: [
        riceDbRow,
        { ...riceDbRow, id: 'fct-breast', name_primary: 'Ức gà' },
      ],
    });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(searchCardIndex).toHaveBeenCalledWith(
      [[0.1, 0.2, 0.3]],
      expect.any(Number)
    );
    expect(results.map((r) => r.id)).toEqual(['fct-rice', 'fct-breast']);
    expect(results[0].semantic).toBeUndefined();
    expect(results[1].semantic).toBe(true);
  });

  it('skips live embedding when the card index is disabled or failed', async () => {
    for (const status of ['disabled', 'failed'] as const) {
      generateEmbeddingBatch.mockClear();
      searchCardIndex.mockClear();
      cardIndexStatus.mockReturnValueOnce(status);
      lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(['fct-rice']));
      routeExecute({ byId: [riceDbRow] });

      const results = await searchIngredients({
        userId: 'user-123',
        allowLiveEmbedding: true,
        q: 'lườn gà',
        limit: 10,
      });

      expect(generateEmbeddingBatch).not.toHaveBeenCalled();
      expect(searchCardIndex).not.toHaveBeenCalled();
      expect(results.map((r) => r.id)).toEqual(['fct-rice']);
    }
  });

  it('waits for cardIndexCatalog before searching while the card index is loading', async () => {
    cardIndexStatus.mockReturnValueOnce('loading');
    resolveQueryEmbedding.mockResolvedValueOnce([0.1, 0.2, 0.3]);
    searchCardIndex.mockResolvedValueOnce([
      [{ id: 'fct-rice', similarity: 0.85 }],
    ]);
    routeExecute({ byId: [riceDbRow] });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'lườn gà',
      limit: 10,
    });

    expect(cardIndexCatalog).toHaveBeenCalledWith(3_000);
    expect(searchCardIndex).toHaveBeenCalledTimes(1);
    expect(results[0].id).toBe('fct-rice');
  });

  it('live-embeds and caches when the query has no cached embedding', async () => {
    resolveQueryEmbedding.mockResolvedValue(null);
    generateEmbeddingBatch.mockResolvedValue([[0.5, 0.6]]);
    searchCardIndex.mockResolvedValueOnce([
      [{ id: 'fct-rice', similarity: 0.8 }],
    ]);
    routeExecute({ byId: [riceDbRow] });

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
      routeExecute({ byId: [riceDbRow] });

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
      routeExecute({ byId: [riceDbRow] });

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
    routeExecute({ byId: [riceDbRow] });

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
    routeExecute({ byId: [riceDbRow] });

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
    routeExecute({ byId: [riceDbRow] });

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
    routeExecute({
      byId: [riceDbRow],
      backfill: [
        riceDbRow,
        { ...riceDbRow, id: 'fct-rice-2', name_primary: 'Cơm gạo lứt' },
      ],
    });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'cơm',
      limit: 10,
    });

    expect(allSqlCalls().some((s) => s.includes('search_text_ascii'))).toBe(
      true
    );
    expect(results.map((r) => r.id)).toEqual(['fct-rice', 'fct-rice-2']);
  });

  it('stops backfilling at the limit', async () => {
    const ids = Array.from({ length: 9 }, (_, i) => `lex-${i}`);
    lexicalCatalogSearchScored.mockReturnValueOnce(scoredHits(ids));
    routeExecute({
      byId: ids.map((id) => ({ ...riceDbRow, id })),
      backfill: [
        { ...riceDbRow, id: 'sub-0' },
        { ...riceDbRow, id: 'sub-1' },
        { ...riceDbRow, id: 'sub-2' },
      ],
    });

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
    routeExecute({
      byId: [
        { ...riceDbRow, id: 'lex-0' },
        { ...riceDbRow, id: 'lex-1' },
        { ...riceDbRow, id: 'lex-2' },
        { ...riceDbRow, id: 'sem-0' },
      ],
    });

    const results = await searchIngredients({
      userId: 'user-123',
      allowLiveEmbedding: true,
      q: 'ức gà',
      limit: 2,
    });

    expect(allSqlCalls().some((s) => s.includes('search_text_ascii'))).toBe(
      false
    );
    expect(results.map((r) => r.id)).toEqual(['sem-0', 'lex-0']);
  });
});
