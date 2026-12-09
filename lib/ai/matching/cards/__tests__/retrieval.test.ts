import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/ai/matching/candidate', () => ({
  attachCandidateNutrition: vi.fn(async () => {}),
}));

import type { DecomposedIngredientV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import type { AppDb } from '@/lib/infra/db/client';
import { __resetCardCatalogForTests, getCardCatalog } from '../catalog';
import { cardLabel } from '../label';
import { createCardEmbeddingPrewarm } from '../prewarm';
import { cardQueryStrings } from '../query-strings';
import { MATCH_EXPIRED, matchCardCandidates } from '../retrieval';

const ROWS = [
  {
    id: 'usda_brisket_choice',
    source_code: 'USDA_SR',
    state: 'raw',
    name_en: 'Beef, brisket, flat half, choice, raw',
    name_primary: 'Ức bò',
    food: 'beef brisket, flat half, raw',
    aliases_en: ['brisket'],
    names_vi: ['ức bò'],
    part_cut: 'brisket',
    form_processing: null,
    cooking_method: null,
    fat_level: null,
    brand: null,
  },
  {
    id: 'usda_brisket_select',
    source_code: 'USDA_SR',
    state: 'raw',
    name_en: 'Beef, brisket, flat half, select, raw',
    name_primary: 'Ức bò',
    food: 'beef brisket, flat half, raw',
    aliases_en: ['brisket'],
    names_vi: ['ức bò'],
    part_cut: 'brisket',
    form_processing: null,
    cooking_method: null,
    fat_level: null,
    brand: null,
  },
  {
    id: 'fao_beef',
    source_code: 'FAO_VN_2007',
    state: 'raw',
    name_en: 'Beef',
    name_primary: 'Thịt bò',
    food: 'beef, raw',
    aliases_en: ['beef'],
    names_vi: ['thịt bò'],
    part_cut: null,
    form_processing: null,
    cooking_method: null,
    fat_level: null,
    brand: null,
  },
  {
    id: 'usda_brisket_cooked',
    source_code: 'USDA_SR',
    state: 'cooked',
    name_en: 'Beef, brisket, flat half, braised',
    name_primary: 'Ức bò hầm',
    food: 'beef brisket, braised',
    aliases_en: [],
    names_vi: ['ức bò hầm'],
    part_cut: 'brisket',
    form_processing: null,
    cooking_method: 'braised',
    fat_level: null,
    brand: null,
  },
  {
    id: 'usda_chicken_skin',
    source_code: 'USDA_SR',
    state: 'raw',
    name_en: 'Chicken, broilers or fryers, skin only, raw',
    name_primary: 'Da gà',
    food: 'chicken skin, raw',
    aliases_en: ['chicken skin'],
    names_vi: ['da gà'],
    part_cut: 'skin',
    form_processing: null,
    cooking_method: null,
    fat_level: null,
    brand: null,
  },
  {
    id: 'usda_chicken_breast',
    source_code: 'USDA_SR',
    state: 'raw',
    name_en: 'Chicken, broilers or fryers, breast, meat only, raw',
    name_primary: 'Ức gà',
    food: 'chicken breast, raw',
    aliases_en: ['chicken breast'],
    names_vi: ['ức gà'],
    part_cut: 'breast',
    form_processing: null,
    cooking_method: null,
    fat_level: null,
    brand: null,
  },
];

function mockDb(
  ready: boolean,
  hits: {
    query_index: number;
    food_composition_id: string;
    similarity: number;
  }[],
  rows: readonly object[] = ROWS
) {
  const execute = vi.fn(async (q: unknown) => {
    const text = JSON.stringify(q);
    if (text.includes('to_regclass')) return [{ present: ready }];
    if (text.includes('embedding IS NULL')) return [{ ready }];
    if (text.includes('match_food_card_texts')) return hits;
    return rows;
  });
  // The catalog reads readiness and rows inside one transaction.
  const transaction = vi.fn(async (fn: (tx: unknown) => unknown) =>
    fn({ execute })
  );
  return { execute, transaction } as unknown as AppDb;
}

const gemini = {
  generateEmbeddingBatch: vi.fn(async (texts: string[]) =>
    texts.map(() => [0.1, 0.2])
  ),
} as unknown as GeminiClient;

const ing: DecomposedIngredientV2 = {
  rawName: 'Ức bò',
  canonicalName: 'Beef brisket',
  queryEn: 'beef brisket flat half raw',
  nameVi: 'ức bò',
};

/** The candidate lists of a call that must neither expire nor go legacy. */
async function cards(...args: Parameters<typeof matchCardCandidates>) {
  const outcome = await matchCardCandidates(...args);
  if (outcome === MATCH_EXPIRED) throw new Error('matching expired');
  return outcome ?? [];
}

beforeEach(() => {
  __resetCardCatalogForTests();
  vi.clearAllMocks();
});

describe('matchCardCandidates', () => {
  it('returns null while the card index is not ready', async () => {
    expect(
      await matchCardCandidates([ing], mockDb(false, []), gemini)
    ).toBeNull();
  });

  it('fuses the arms, keeps one row per concept and labels candidates', async () => {
    const hits = [0, 1, 2, 3].flatMap((q) => [
      {
        query_index: q + 1,
        food_composition_id: 'usda_brisket_choice',
        similarity: 0.91,
      },
      {
        query_index: q + 1,
        food_composition_id: 'usda_brisket_select',
        similarity: 0.9,
      },
      { query_index: q + 1, food_composition_id: 'fao_beef', similarity: 0.8 },
    ]);
    const [result] = await cards([ing], mockDb(true, hits), gemini);
    const ids = result.candidates.map((c) => c.info.foodCompositionId);
    expect(ids).toContain('usda_brisket_choice');
    expect(ids).not.toContain('usda_brisket_select'); // same concept as choice
    expect(ids).toContain('fao_beef'); // sources compete equally
    const top = result.candidates[0].info;
    expect(top.matchedName).toBe('Ức bò'); // the row's own name, not the label
    expect(result.candidates[0].prompt.name).toContain(
      '[row: Beef, brisket, flat half, choice, raw]'
    );
    expect(top.similarity).toBeCloseTo(0.91);
  });

  it('embeds the four query strings per ingredient in order', async () => {
    await matchCardCandidates([ing], mockDb(true, []), gemini);
    expect(gemini.generateEmbeddingBatch).toHaveBeenCalledWith(
      cardQueryStrings(ing)
    );
    expect(cardQueryStrings({ rawName: 'a', canonicalName: 'b' })).toEqual([
      'a',
      'b',
      'b',
      'a',
    ]);
  });

  it('never embeds an empty search text: an empty field takes its fallback', () => {
    expect(
      cardQueryStrings({
        rawName: 'a',
        canonicalName: 'b',
        queryEn: '',
        nameVi: '  ',
      })
    ).toEqual(['a', 'b', 'b', 'a']);
  });

  it('searches a repeated query string once and shares its hits', async () => {
    // queryEn and nameVi fall back to the other two fields, and the same food
    // is logged twice: eight query strings, two distinct.
    const sparse = { rawName: 'Ức bò', canonicalName: 'Beef' };
    const hits = [
      {
        query_index: 1,
        food_composition_id: 'usda_brisket_choice',
        similarity: 0.9,
      },
      { query_index: 2, food_composition_id: 'fao_beef', similarity: 0.85 },
    ];
    const db = mockDb(true, hits);
    const results = await cards([sparse, sparse], db, gemini);
    expect(gemini.generateEmbeddingBatch).toHaveBeenCalledWith([
      'Ức bò',
      'Beef',
    ]);
    const search = vi
      .mocked(db.execute)
      .mock.calls.map(([q]) => JSON.stringify(q))
      .find((text) => text.includes('match_food_card_texts'));
    expect(search?.match(/\[0\.1,0\.2\]/g)).toHaveLength(2);
    for (const result of results) {
      const vectorIds = result.candidates
        .filter((c) => c.info.matchType === 'vector')
        .map((c) => c.info.foodCompositionId);
      expect(vectorIds).toEqual(
        expect.arrayContaining(['usda_brisket_choice', 'fao_beef'])
      );
    }
  });

  it('keeps the lexical arms when the vector arm fails', async () => {
    const failing = {
      generateEmbeddingBatch: vi.fn(async () => {
        throw new Error('embedding API down');
      }),
    } as unknown as GeminiClient;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [result] = await cards([ing], mockDb(true, []), failing);
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('applies the legacy eligibility guards (no skin-only row for a meat query)', async () => {
    const chicken: DecomposedIngredientV2 = {
      rawName: 'Ức gà',
      canonicalName: 'Chicken breast',
    };
    const hits = [
      {
        query_index: 1,
        food_composition_id: 'usda_chicken_skin',
        similarity: 0.95,
      },
      {
        query_index: 1,
        food_composition_id: 'usda_chicken_breast',
        similarity: 0.9,
      },
    ];
    const [result] = await cards([chicken], mockDb(true, hits), gemini);
    const ids = result.candidates.map((c) => c.info.foodCompositionId);
    expect(ids).toContain('usda_chicken_breast');
    expect(ids).not.toContain('usda_chicken_skin');
  });

  it('falls back to the lexical arms when the vector arm stalls', async () => {
    vi.useFakeTimers();
    const stalled = {
      generateEmbeddingBatch: vi.fn(() => new Promise<number[][]>(() => {})),
    } as unknown as GeminiClient;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const pending = cards([ing], mockDb(true, []), stalled);
    await vi.advanceTimersByTimeAsync(8_000);
    const [result] = await pending;
    expect(result.candidates.length).toBeGreaterThan(0);
    errorSpy.mockRestore();
    vi.useRealTimers();
  });

  it('starts no vector query once the vector arm has timed out', async () => {
    vi.useFakeTimers();
    let land: (v: number[][]) => void = () => {};
    const late = {
      generateEmbeddingBatch: vi.fn(
        (texts: string[]) =>
          new Promise<number[][]>((resolve) => {
            land = () => resolve(texts.map(() => [0.1, 0.2]));
          })
      ),
    } as unknown as GeminiClient;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = mockDb(true, []);
    const pending = matchCardCandidates([ing], db, late);
    await vi.advanceTimersByTimeAsync(8_000);
    await pending;
    land([]);
    await vi.advanceTimersByTimeAsync(10);
    const vectorQueries = vi
      .mocked(db.execute)
      .mock.calls.filter(([q]) =>
        JSON.stringify(q).includes('match_food_card_texts')
      );
    expect(vectorQueries).toHaveLength(0);
    errorSpy.mockRestore();
    vi.useRealTimers();
  });

  it('keeps the salt variant the user asked for when siblings collapse', async () => {
    const peanut = (id: string, salt: string) => ({
      ...ROWS[0],
      id,
      name_en: `Peanuts, all types, dry-roasted, ${salt}`,
      name_primary: 'Đậu phộng rang',
      food: 'peanuts, dry-roasted',
      aliases_en: ['roasted peanuts'],
      names_vi: ['đậu phộng rang'],
      part_cut: null,
    });
    const rows = [
      peanut('usda_peanut_salt', 'with salt'),
      peanut('usda_peanut_nosalt', 'without salt'),
    ];
    // The salted row ranks first on every vector arm.
    const hits = [0, 1, 2, 3].flatMap((q) => [
      {
        query_index: q,
        food_composition_id: 'usda_peanut_salt',
        similarity: 0.92,
      },
      {
        query_index: q,
        food_composition_id: 'usda_peanut_nosalt',
        similarity: 0.9,
      },
    ]);
    const unsalted: DecomposedIngredientV2 = {
      rawName: 'Đậu phộng rang không muối',
      canonicalName: 'Peanuts, unsalted',
      queryEn: 'unsalted dry roasted peanuts',
      nameVi: 'đậu phộng rang không muối',
    };
    const [result] = await cards([unsalted], mockDb(true, hits, rows), gemini);
    const ids = result.candidates.map((c) => c.info.foodCompositionId);
    expect(ids).toContain('usda_peanut_nosalt');
    expect(ids).not.toContain('usda_peanut_salt');
  });

  it('probes for the card tables before any query that names them', async () => {
    const db = mockDb(false, []);
    expect(await getCardCatalog(db)).toBeNull();
    const texts = vi
      .mocked(db.execute)
      .mock.calls.map(([q]) => JSON.stringify(q));
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain('to_regclass');
  });

  it('shares one catalog load between separately bundled copies of the module', async () => {
    // Next bundles catalog.ts into the boot hook and into each route as
    // separate module instances; the boot warm must reach the route's copy.
    const db = mockDb(true, []);
    const first = await getCardCatalog(db);
    vi.resetModules();
    const copy = await import('../catalog');

    expect(await copy.getCardCatalog(db)).toBe(first);
    expect(copy.isCardCatalogReady()).toBe(true);
    expect(db.transaction).toHaveBeenCalledTimes(1);
  });

  it('re-reads a ready catalog after 30 minutes and hands back to legacy mid-backfill', async () => {
    vi.useFakeTimers();
    let ready = true;
    const execute = vi.fn(async (q: unknown) => {
      const text = JSON.stringify(q);
      if (text.includes('to_regclass')) return [{ present: true }];
      if (text.includes('embedding IS NULL')) return [{ ready }];
      return ROWS;
    });
    const db = {
      execute,
      transaction: vi.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ execute })
      ),
    } as unknown as AppDb;

    expect(await getCardCatalog(db)).not.toBeNull();
    // A card migration lands; its new strings are not embedded yet.
    ready = false;
    vi.advanceTimersByTime(29 * 60_000);
    expect(await getCardCatalog(db)).not.toBeNull(); // still fresh: no re-read
    vi.advanceTimersByTime(2 * 60_000);
    expect(await getCardCatalog(db)).not.toBeNull(); // serves while re-reading
    await vi.runAllTimersAsync();
    expect(await getCardCatalog(db)).toBeNull(); // legacy until the backfill ends
    vi.useRealTimers();
  });

  it('retries a failed refresh after a minute, keeping the loaded catalog meanwhile', async () => {
    vi.useFakeTimers();
    let failing = false;
    const execute = vi.fn(async (q: unknown) => {
      const text = JSON.stringify(q);
      if (failing) throw new Error('connection reset');
      if (text.includes('to_regclass')) return [{ present: true }];
      if (text.includes('embedding IS NULL')) return [{ ready: true }];
      return ROWS;
    });
    const db = {
      execute,
      transaction: vi.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ execute })
      ),
    } as unknown as AppDb;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await getCardCatalog(db)).not.toBeNull();
    failing = true;
    vi.advanceTimersByTime(31 * 60_000);
    expect(await getCardCatalog(db)).not.toBeNull(); // the refresh fails
    await vi.runAllTimersAsync();
    const callsAfterFailure = execute.mock.calls.length;
    failing = false;
    vi.advanceTimersByTime(61_000);
    expect(await getCardCatalog(db)).not.toBeNull(); // retried after a minute
    await vi.runAllTimersAsync();
    expect(execute.mock.calls.length).toBeGreaterThan(callsAfterFailure);
    errorSpy.mockRestore();
    vi.useRealTimers();
  });

  it('drops opposite-state rows when the user stated the weighing basis', async () => {
    const hits = [
      {
        query_index: 1,
        food_composition_id: 'usda_brisket_cooked',
        similarity: 0.95,
      },
      {
        query_index: 1,
        food_composition_id: 'usda_brisket_choice',
        similarity: 0.9,
      },
    ];
    const [result] = await cards(
      [{ ...ing, stateHint: 'raw_weight' }],
      mockDb(true, hits),
      gemini
    );
    expect(result.candidates.map((c) => c.info.state)).not.toContain('cooked');
  });

  it('fills the list with stated-state rows ranked below eight opposite-state ones', async () => {
    const cooked = Array.from({ length: 8 }, (_, i) => ({
      ...ROWS[3],
      id: `usda_cooked_${i}`,
      name_en: `Beef, brisket, cut ${i}, braised`,
    }));
    const rows = [...cooked, ROWS[0]];
    const hits = rows.map((r, i) => ({
      query_index: 1,
      food_composition_id: r.id,
      similarity: 0.95 - i * 0.01,
    }));
    // Names no row shares, so only the vector arm ranks (lexical arms stay empty).
    const vectorOnly: DecomposedIngredientV2 = {
      rawName: 'Zzq',
      canonicalName: 'Zzq',
      stateHint: 'raw_weight',
    };
    const [result] = await cards(
      [vectorOnly],
      mockDb(true, hits, rows),
      gemini
    );
    expect(result.candidates.map((c) => c.info.foodCompositionId)).toEqual([
      'usda_brisket_choice',
    ]);
  });
});

describe('eaten_state from the catalog to MatchInfo', () => {
  const DISH_ROWS = [
    {
      id: 'nin_cha_la_lot',
      source_code: 'NIN_WEB_2026',
      state: 'cooked',
      name_en: 'Fried pork rolls in betel leaves',
      name_primary: 'Chả lá lốt, rán',
      food: 'fried pork rolls in lolot leaves',
      aliases_en: ['betel leaf pork rolls'],
      names_vi: ['chả lá lốt'],
      part_cut: null,
      form_processing: null,
      cooking_method: 'fried',
      fat_level: null,
      brand: null,
      eaten_state: 'dish',
    },
    {
      id: 'fao_la_lot',
      source_code: 'FAO_VN_2007',
      state: 'raw',
      name_en: 'Lolot leaves',
      name_primary: 'Lá lốt',
      food: 'lolot leaves, raw',
      aliases_en: ['wild betel leaves'],
      names_vi: ['lá lốt'],
      part_cut: 'leaves',
      form_processing: null,
      cooking_method: null,
      fat_level: null,
      brand: null,
      eaten_state: 'ingredient',
    },
    // A search artifact built before the column existed: no eaten_state.
    {
      id: 'fao_la_lot_dried',
      source_code: 'FAO_VN_2007',
      state: 'raw',
      name_en: 'Lolot leaves, dried',
      name_primary: 'Lá lốt khô',
      food: 'lolot leaves, dried',
      aliases_en: [],
      names_vi: ['lá lốt khô'],
      part_cut: 'leaves',
      form_processing: 'dried',
      cooking_method: null,
      fat_level: null,
      brand: null,
    },
  ];
  const laLot = { rawName: 'Lá lốt', canonicalName: 'Lolot leaves' };

  it('carries eatenState, and a dish row its names, onto each candidate', async () => {
    const [result] = await cards([laLot], mockDb(true, [], DISH_ROWS), gemini);
    const byId = new Map(
      result.candidates.map((c) => [c.info.foodCompositionId, c.info])
    );
    const dish = byId.get('nin_cha_la_lot');
    expect(dish?.eatenState).toBe('dish');
    expect(dish?.rowNames).toEqual(
      expect.arrayContaining([
        'Chả lá lốt, rán',
        'Fried pork rolls in betel leaves',
        'fried pork rolls in lolot leaves',
        'betel leaf pork rolls',
        'chả lá lốt',
      ])
    );
    expect(byId.get('fao_la_lot')?.eatenState).toBe('ingredient');
    // Only a dish row carries its names (the stage log stores candidates).
    expect(byId.get('fao_la_lot')?.rowNames).toBeUndefined();
    // Missing column (old artifact) reads as an ingredient.
    expect(byId.get('fao_la_lot_dried')?.eatenState).toBe('ingredient');
  });
});

describe('cardLabel', () => {
  it('shows food, facets, VI name and the row name', () => {
    expect(
      cardLabel({
        id: 'x',
        source: 'usda',
        state: 'raw',
        nameEn: 'Peppers, serrano, raw',
        namePrimary: 'Ớt',
        concept: '',
        card: {
          food: 'serrano pepper, raw',
          namesVi: ['ớt serrano'],
          facets: ['fresh'],
          eatenState: 'ingredient',
        },
        names: [],
      })
    ).toBe(
      'serrano pepper, raw, fresh / ớt serrano [row: Peppers, serrano, raw]'
    );
  });
});

describe('createCardEmbeddingPrewarm', () => {
  it('embeds completed query strings once, capitalized like the decomposition', () => {
    const embed = vi.fn(async (t: string[]) => t.map(() => [0]));
    const prewarm = createCardEmbeddingPrewarm({
      generateEmbeddingBatch: embed,
    } as unknown as GeminiClient);
    prewarm(
      '{"mealItems":[{"ingredients":[{"rawName":"ức bò","canonicalName":"beef brisket","queryEn":"beef bri'
    );
    expect(embed).toHaveBeenLastCalledWith(['Ức bò', 'Beef brisket']);
    prewarm(
      '{"mealItems":[{"ingredients":[{"rawName":"ức bò","canonicalName":"beef brisket","queryEn":"beef brisket raw","nameVi":"ức bò"}'
    );
    expect(embed).toHaveBeenLastCalledWith(['beef brisket raw', 'ức bò']);
    expect(embed).toHaveBeenCalledTimes(2);
  });
});

describe('candidate limits', () => {
  it('retrieves ten distinct rows for the single-call path and retains the eight-row default', async () => {
    const rows = Array.from({ length: 12 }, (_, at) => ({
      ...ROWS[0],
      id: `beef_${at}`,
      name_en: `Beef brisket variant ${at}, raw`,
    }));
    const hits = [0, 1, 2, 3].flatMap((query_index) =>
      rows.map((row, at) => ({
        query_index,
        food_composition_id: row.id,
        similarity: 0.99 - at * 0.01,
      }))
    );
    const db = mockDb(true, hits, rows);
    expect((await cards([ing], db, gemini))[0].candidates).toHaveLength(8);
    expect(
      (await cards([ing], db, gemini, { candidateLimit: 10 }))[0].candidates
    ).toHaveLength(10);
  });
});
