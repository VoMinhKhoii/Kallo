import { describe, expect, it } from 'vitest';
import type { V2MatchCandidate } from '@/lib/ai/matching/candidate';
import {
  NUTRITION_KEYS,
  type NutritionValues,
} from '@/lib/ai/types/nutrition-values';
import { assembleSingleCall, previewMealItem, priceParts } from '../assemble';
import type { ChosenRow } from '../rows';
import { holdAnswerToText, shapeAnswer } from '../shape';
import { dish, row, user } from './fixtures';

function assemble(
  text: string,
  dishes: ReturnType<typeof dish>[],
  rows: Array<V2MatchCandidate | ChosenRow | null>,
  context = user()
) {
  const shaped = shapeAnswer(
    { isFood: true, mealSlot: 'lunch', dishes },
    text,
    context.outputLanguage
  );
  holdAnswerToText(shaped, text, context.outputLanguage);
  return assembleSingleCall({
    ...shaped,
    rows: rows.map((r) =>
      r === null
        ? { tier: 3, row: null }
        : 'tier' in r
          ? r
          : { tier: 1, row: r }
    ),
    rawInput: text,
    userContext: context,
    vesselEnabled: true,
  });
}

const pho = dish({
  n: 'Phở bò',
  en: 'beef noodle soup',
  how: 'nấu',
  amt: '1 tô',
  grams: 600,
  kcal: 480,
  p: 30,
  c: 60,
  f: 12,
  parts: [
    {
      n: 'bánh phở',
      en: 'cooked flat rice noodles',
      g: 200,
      k: 220,
      p: 4,
      c: 50,
      f: 0.6,
    },
    { n: 'thịt bò', en: 'lean beef', g: 70, k: 140, p: 19.6, c: 0, f: 6.3 },
    { n: 'nước dùng', en: 'beef broth', g: 330, k: 120, p: 6.4, c: 10, f: 5.1 },
  ],
});
const noodles = row('noodles', {
  caloriesKcal: 110,
  proteinG: 2,
  carbohydrateG: 25,
  fatG: 0.3,
  fiberG: 1,
  sodiumMg: 5,
});
const beef = row('beef', {
  caloriesKcal: 200,
  proteinG: 28,
  carbohydrateG: 0,
  fatG: 9,
  ironMg: 2.5,
});

describe('priceParts', () => {
  it('uses each tier’s own part numbers without redistributing dish macros', () => {
    const parts = priceParts(
      shapeAnswer({ isFood: true, mealSlot: null, dishes: [pho] }, '', 'vi')
        .estimates[0],
      [
        { tier: 1, row: noodles },
        { tier: 1, row: beef },
        { tier: 3, row: null },
      ]
    );
    const total = (key: 'kcal' | 'p' | 'c' | 'f') =>
      parts.reduce((sum, part) => sum + part[key], 0);
    expect(total('kcal')).toBeCloseTo(480);
    expect(total('p')).toBeCloseTo(30);
    expect(total('c')).toBeCloseTo(60);
    expect(total('f')).toBeCloseTo(12);
    expect(parts[1].p).toBeGreaterThan(parts[0].p);
    expect(parts[2].kcal).toBeGreaterThan(0);
  });

  it('keeps each part’s own numbers when no part has a row', () => {
    const parts = priceParts(
      shapeAnswer(
        {
          isFood: true,
          mealSlot: null,
          dishes: [
            dish({
              grams: 400,
              kcal: 400,
              p: 20,
              c: 40,
              f: 10,
              parts: [
                { n: 'a', en: 'a', g: 300 },
                { n: 'b', en: 'b', g: 100 },
              ],
            }),
          ],
        },
        '',
        'en'
      ).estimates[0],
      [
        { tier: 3, row: null },
        { tier: 3, row: null },
      ]
    );
    expect(parts.map((part) => part.kcal)).toEqual([300, 100]);
  });
});

describe('assembleSingleCall', () => {
  it('shows the model’s dish totals and the parts add up to them', () => {
    const result = assemble(
      '1 tô phở bò',
      [pho],
      [noodles, beef, null],
      user({ outputLanguage: 'vi', inputLanguage: 'vi' })
    );
    const item = result.mealItems[0];
    expect(item.displayedNutrition.caloriesKcal).toBeCloseTo(480);
    expect(item.displayedNutrition.proteinG).toBeCloseTo(30);
    expect(item.ingredients.map((i) => i.estimatedGrams)).toEqual([
      200, 70, 330,
    ]);
    expect(result.displayedNutrition.fatG).toBeCloseTo(12);
    expect(result.mealSlot).toBe('lunch');
  });

  it('takes micronutrients and the source id from matched parts only', () => {
    const result = assemble(
      '1 tô phở bò',
      [pho],
      [noodles, beef, null],
      user({ outputLanguage: 'vi', inputLanguage: 'vi' })
    );
    const [a, b, c] = result.mealItems[0].ingredients;
    expect(a.foodCompositionId).toBe('noodles');
    expect(a.displayedNutrition.fiberG).toBeCloseTo(2);
    expect(b.displayedNutrition.ironMg).toBeCloseTo(1.75);
    expect(c.foodCompositionId).toBeNull();
    expect(c.displayedNutrition.fiberG).toBeNull();
    expect(c.matchConfidence).toBeNull();
    expect(result.mealItems[0].displayedNutrition.fiberG).toBeCloseTo(2);
    expect(result.unmatchedIngredients).toEqual([
      { ingredientName: 'Nước dùng', mealContext: '1 tô phở bò' },
    ]);
    expect(result.confidenceOverall).toBe('medium');
  });

  it('keeps protein and carbs flat and gives fat a tenth either way', () => {
    const result = assemble('grilled chicken breast', [dish()], [null]);
    const bounded = result.mealItems[0].boundedNutrition;
    expect(bounded.proteinG).toEqual({ low: 46, mid: 46, high: 46 });
    expect(bounded.carbohydrateG).toEqual({ low: 0, mid: 0, high: 0 });
    expect(bounded.fatG).toEqual({ low: 4.5, mid: 5, high: 5.5 });
    expect(bounded.caloriesKcal).toEqual({ low: 235.5, mid: 240, high: 244.5 });
  });

  it('moves a cutting user toward the high calories and the low protein only by the band', () => {
    const result = assemble(
      'grilled chicken breast',
      [dish()],
      [null],
      user({ goal: 'cutting', aggression: 0.5 })
    );
    const shown = result.displayedNutrition;
    expect(shown.caloriesKcal).toBeCloseTo(242.25);
    expect(shown.proteinG).toBe(46);
    expect(shown.fatG).toBeCloseTo(5.25);
  });

  it('reports alcohol from a matched alcoholic drink row', () => {
    const beer = row(
      'beer',
      { caloriesKcal: 43, proteinG: 0.5, carbohydrateG: 3.6, fatG: 0 },
      { foodGroupEn: 'Beverages' }
    );
    const result = assemble(
      'a 355 ml beer',
      [
        dish({
          n: 'Beer',
          en: 'regular lager beer',
          amt: '355 ml',
          grams: 355,
          kcal: 153,
          p: 1.6,
          c: 13,
          f: 0,
        }),
      ],
      [beer]
    );
    const alcoholG = result.mealItems[0].ingredients[0].alcoholG ?? 0;
    expect(alcoholG).toBeCloseTo(((43 - 2 - 14.4) * 3.55) / 7, 1);
    expect(result.displayedNutrition.caloriesKcal).toBeCloseTo(43 * 3.55);
  });

  it('sets a dish to the calories the person typed and marks it typed', () => {
    const result = assemble(
      'a 160 kcal yogurt cup',
      [
        dish({
          n: 'Yogurt cup',
          en: 'fruit yogurt cup',
          amt: '160 kcal',
          grams: 150,
          kcal: 190,
          p: 6,
          c: 30,
          f: 4,
        }),
      ],
      [null]
    );
    const item = result.mealItems[0];
    expect(item.displayedNutrition.caloriesKcal).toBeCloseTo(160);
    expect(item.typedWhole).toBe('kcal');
    expect(item.ingredients[0].typedAmount).toBe('kcal');
    expect(item.ingredients[0].estimatedGrams).toBe(150);
  });

  it('keeps typed grams and marks the part typed', () => {
    const result = assemble(
      '200g chicken breast',
      [dish({ amt: '200g', grams: 210, kcal: 336, p: 63, c: 0, f: 7.35 })],
      [null]
    );
    const part = result.mealItems[0].ingredients[0];
    expect(part.estimatedGrams).toBe(200);
    expect(part.typedAmount).toBe('grams');
    expect(part.displayedNutrition.caloriesKcal).toBeCloseTo(320);
  });

  it('attaches a typed container, the soup default and a piece vessel', () => {
    const typed = assemble(
      '1 tô phở bò',
      [pho],
      [noodles, beef, null],
      user({ outputLanguage: 'vi', inputLanguage: 'vi' })
    );
    expect(typed.mealItems[0].vessel).toMatchObject({ family: 'bowl' });
    const soup = assemble(
      'phở bò',
      [{ ...pho, amt: '' }],
      [noodles, beef, null],
      user({ outputLanguage: 'vi', inputLanguage: 'vi' })
    );
    expect(soup.mealItems[0].vessel).toMatchObject({ family: 'bowl' });
    const fish = row(
      'salmon',
      { caloriesKcal: 206 },
      { foodGroupEn: 'Finfish and Shellfish Products' }
    );
    const piece = assemble(
      '2 salmon fillets',
      [
        dish({
          n: 'Salmon fillets',
          en: 'baked salmon fillet',
          amt: '2',
          pieces: 2,
          gramsEach: 150,
          grams: 300,
          kcal: 620,
          p: 66,
          c: 0,
          f: 38,
        }),
      ],
      [fish]
    );
    expect(piece.mealItems[0].vessel).toMatchObject({
      family: 'piece',
      count: 2,
      kind: 'fish',
    });
    const none = assemble('grilled chicken breast', [dish()], [null]);
    expect(none.mealItems[0].vessel).toBeUndefined();
  });
});

describe('previewMealItem', () => {
  it('builds the streamed item from the model’s dish numbers', () => {
    expect(
      previewMealItem(
        1,
        'Phở bò',
        {
          grams: 600.4,
          kcal: 480.2,
          p: 30.4,
          c: 60,
          f: 12,
        },
        user()
      )
    ).toEqual({
      id: 'item-2',
      name: 'Phở bò',
      quantity: 600,
      unit: 'g',
      macros: { calories: 480, protein: 30, carbs: 60, fat: 12 },
    });
  });
});

describe('three-tier assembly', () => {
  const numbers = {
    caloriesKcal: 187,
    proteinG: 21,
    carbohydrateG: 13,
    fatG: 5,
  };
  const per100 = Object.fromEntries(
    NUTRITION_KEYS.map((key, at) => [
      key,
      numbers[key as keyof typeof numbers] ?? at + 0.25,
    ])
  ) as unknown as NutritionValues;
  const base = row('base', per100);
  it.each([1, 2, 3] as const)(
    'assembles tier %s with exact micronutrient and link semantics',
    (tier) => {
      const source = dish({ grams: 137, kcal: 400, p: 40, c: 25, f: 15 });
      const chosen: ChosenRow =
        tier === 3 ? { tier, row: null } : { tier, row: base };
      const result = assemble('grilled chicken breast', [source], [chosen]);
      const part = result.mealItems[0].ingredients[0];
      const macroKeys = ['caloriesKcal', 'proteinG', 'carbohydrateG', 'fatG'];
      for (const key of NUTRITION_KEYS) {
        if (macroKeys.includes(key)) continue;
        expect(part.displayedNutrition[key]).toBe(
          tier === 3 ? null : (per100[key]! * 137) / 100
        );
      }
      expect(part.foodCompositionId).toBe(tier === 1 ? 'base' : null);
      expect(part.displayedNutrition.caloriesKcal).toBe(
        tier === 1 ? (187 * 137) / 100 : 400
      );
      expect(part.displayedNutrition.proteinG).toBe(
        tier === 1 ? (21 * 137) / 100 : 40
      );
      expect(part.displayedNutrition.carbohydrateG).toBe(
        tier === 1 ? (13 * 137) / 100 : 25
      );
      expect(part.displayedNutrition.fatG).toBe(
        tier === 1 ? (5 * 137) / 100 : 15
      );
      expect(result.unmatchedIngredients).toHaveLength(tier === 3 ? 1 : 0);
    }
  );
  it('keeps tier 2 alcohol from its base row with no source link', () => {
    const beer = row(
      'beer',
      { caloriesKcal: 43, proteinG: 0.5, carbohydrateG: 3.6, fatG: 0 },
      { foodGroupEn: 'Beverages' }
    );
    const result = assemble(
      'beer',
      [dish({ n: 'Beer', en: 'beer', grams: 355, kcal: 200 })],
      [{ tier: 2, row: beer }]
    );
    const part = result.mealItems[0].ingredients[0];
    expect(part.foodCompositionId).toBeNull();
    expect(part.displayedNutrition.caloriesKcal).toBe(200);
    expect(part.alcoholG).toBeCloseTo(((43 - 2 - 14.4) * 355) / 100 / 7);
  });
});
