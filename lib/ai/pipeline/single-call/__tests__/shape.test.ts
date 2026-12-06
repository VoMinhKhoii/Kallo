import { describe, expect, it } from 'vitest';
import { holdAnswerToText, shapeAnswer } from '../shape';
import { dish } from './fixtures';

function held(
  text: string,
  dishes: ReturnType<typeof dish>[],
  language: 'en' | 'vi' = 'en'
) {
  const shaped = shapeAnswer(
    { isFood: true, mealSlot: null, dishes },
    text,
    language
  );
  holdAnswerToText(shaped, text, language);
  return shaped;
}

describe('shapeAnswer and holdAnswerToText', () => {
  it('puts a single food in Call 1’s shape with the row query strings', () => {
    const { decomposition } = held('grilled chicken breast', [dish()]);
    expect(decomposition.mealItems[0]).toMatchObject({
      name: 'Grilled chicken breast',
      cookingMethod: 'grilled',
      dishCount: null,
      ingredients: [
        {
          rawName: 'Grilled chicken breast',
          canonicalName: 'Grilled skinless chicken breast',
          queryEn: 'grilled skinless chicken breast',
        },
      ],
    });
  });

  it('locks a typed weight and scales the model’s macros to it', () => {
    const { decomposition, estimates } = held('330g cooked spinach', [
      dish({
        n: 'Cooked spinach',
        en: 'boiled spinach',
        amt: '330g',
        grams: 346,
        kcal: 86.5,
        p: 10,
        c: 12,
        f: 1,
      }),
    ]);
    expect(decomposition.mealItems[0].ingredients[0].explicitMass?.grams).toBe(
      330
    );
    expect(estimates[0].partGrams).toEqual([330]);
    expect(estimates[0].grams).toBeCloseTo(330);
    expect(estimates[0].kcal).toBeCloseTo(86.5 * (330 / 346));
  });

  it('drops a weight the person did not type', () => {
    const { decomposition, estimates } = held('a bowl of spinach', [
      dish({ n: 'Spinach', en: 'boiled spinach', amt: '330g', grams: 330 }),
    ]);
    expect(
      decomposition.mealItems[0].ingredients[0].explicitMass
    ).toBeUndefined();
    expect(estimates[0].grams).toBe(330);
  });

  it('fits the free parts of a mixed dish to its typed weight', () => {
    const { decomposition, estimates } = held(
      '300g mì xào bò',
      [
        dish({
          n: 'Mì xào bò',
          en: 'stir-fried egg noodles with beef',
          how: 'xào',
          amt: '300g',
          grams: 360,
          kcal: 600,
          p: 24,
          c: 78,
          f: 21,
          parts: [
            { n: 'mì trứng', en: 'stir-fried egg noodles', g: 240 },
            { n: 'thịt bò', en: 'stir-fried beef', g: 90 },
            { n: 'dầu ăn', en: 'vegetable oil', g: 30 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].servedMassG).toBe(300);
    expect(estimates[0].partGrams.reduce((a, b) => a + b, 0)).toBeCloseTo(300);
    expect(estimates[0].partGrams[0]).toBeCloseTo(200);
    expect(estimates[0].kcal).toBeCloseTo(500);
  });

  it('carries typed calories onto the dish', () => {
    const { decomposition } = held('a 160 kcal yogurt cup', [
      dish({
        n: 'Yogurt cup',
        en: 'sweetened fruit yogurt cup',
        amt: '160 kcal',
        kcal: 160,
      }),
    ]);
    expect(decomposition.mealItems[0].statedKcal).toBe(160);
  });

  it('never keeps calories the person did not type', () => {
    const { decomposition } = held('a yogurt cup', [
      dish({
        n: 'Yogurt cup',
        en: 'sweetened fruit yogurt cup',
        amt: '500 kcal',
      }),
    ]);
    expect(decomposition.mealItems[0].statedKcal).toBeUndefined();
  });

  it('counts a whole mixed dish on the dish and one food on the food', () => {
    const { decomposition } = held(
      '2 tô phở bò, 2 quả trứng luộc',
      [
        dish({
          n: 'Phở bò',
          en: 'beef noodle soup',
          how: 'nấu',
          amt: '2 tô',
          pieces: 2,
          parts: [
            { n: 'bánh phở', en: 'cooked flat rice noodles', g: 400 },
            { n: 'thịt bò', en: 'lean beef', g: 140 },
          ],
        }),
        dish({
          n: 'Trứng luộc',
          en: 'boiled chicken egg',
          how: 'luộc',
          amt: '2 quả',
          pieces: 2,
        }),
      ],
      'vi'
    );
    const [pho, eggs] = decomposition.mealItems;
    expect(pho).toMatchObject({
      vesselToken: 'tô',
      dishCount: { count: 2, unitToken: 'tô' },
    });
    expect(pho.ingredients.every((part) => part.count === undefined)).toBe(
      true
    );
    expect(eggs.ingredients[0]).toMatchObject({ count: 2, unitToken: 'quả' });
  });

  it('gives a named soup a bowl when no container was typed', () => {
    const { decomposition } = held(
      'bún mọc',
      [
        dish({
          n: 'Bún mọc',
          en: 'pork ball noodle soup',
          how: 'nấu',
          parts: [
            { n: 'bún', en: 'rice vermicelli', g: 180 },
            { n: 'nước dùng', en: 'pork broth', g: 330 },
          ],
        }),
        dish({ n: 'Phở xào', en: 'stir-fried pho noodles', how: 'xào' }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].vesselToken).toBe('tô');
    expect(decomposition.mealItems[1].vesselToken).toBeUndefined();
  });

  it('keeps a typed zero as a dish at zero grams', () => {
    const { decomposition, estimates } = held(
      '0 slices of pizza, 1 can of coke',
      [
        dish({
          n: 'Pizza',
          en: 'cheese pizza',
          amt: '0 slices',
          pieces: 0,
          grams: 0,
          kcal: 0,
          p: 0,
          c: 0,
          f: 0,
        }),
        dish({
          n: 'Coke',
          en: 'cola soft drink',
          amt: '1 can',
          grams: 330,
          kcal: 139,
          p: 0,
          c: 35,
          f: 0,
        }),
      ]
    );
    expect(decomposition.mealItems).toHaveLength(2);
    expect(estimates[0]).toMatchObject({ grams: 0, kcal: 0 });
  });

  it('marks a weight typed for a raw food as a raw weight', () => {
    const { decomposition } = held('150g salmon weighed raw, pan-fried', [
      dish({
        n: 'Pan-fried salmon',
        en: 'raw atlantic salmon fillet, weighed raw, then pan-fried',
        amt: '150g',
        grams: 150,
      }),
    ]);
    expect(decomposition.mealItems[0].ingredients[0].stateHint).toBe(
      'raw_weight'
    );
  });

  it('drops a dish or part without a name', () => {
    const { decomposition, estimates } = held('rice and beans', [
      dish({ n: '  ' }),
      dish({
        n: 'Rice and beans',
        en: 'rice with beans',
        parts: [
          { n: '', en: 'x', g: 10 },
          { n: 'rice', en: 'cooked white rice', g: 100 },
        ],
      }),
    ]);
    expect(decomposition.mealItems).toHaveLength(1);
    expect(decomposition.mealItems[0].ingredients).toHaveLength(1);
    expect(estimates[0].partGrams).toEqual([100]);
  });

  it('scales macros from the dish grams they were priced for, not from the parts’ sum', () => {
    const poke = (grams: number, partGrams: number[]) =>
      held('400g poke bowl', [
        dish({
          n: 'Poke bowl',
          en: 'salmon poke bowl with rice',
          amt: '400g',
          grams,
          kcal: 410,
          p: 25,
          c: 50,
          f: 12,
          parts: partGrams.map((g, at) => ({
            n: `part ${at}`,
            en: `part ${at}`,
            g,
          })),
        }),
      ]).estimates[0];
    const short = poke(400, [200, 100]);
    expect(short.grams).toBeCloseTo(400);
    expect(short.kcal).toBeCloseTo(410);
    expect(short.partGrams.reduce((a, b) => a + b, 0)).toBeCloseTo(400);
    const over = poke(300, [300, 100]);
    expect(over.grams).toBeCloseTo(400);
    expect(over.kcal).toBeCloseTo(410 * (400 / 300));
  });

  it('leaves a dish with no typed weight exactly as the model wrote it', () => {
    const { estimates } = held('poke bowl', [
      dish({
        n: 'Poke bowl',
        en: 'salmon poke bowl',
        grams: 400,
        kcal: 410,
        parts: [
          { n: 'rice', en: 'rice', g: 200 },
          { n: 'salmon', en: 'salmon', g: 100 },
        ],
      }),
    ]);
    expect(estimates[0]).toMatchObject({
      grams: 400,
      kcal: 410,
      partGrams: [200, 100],
    });
  });

  it('sets per-unit typed calories to the total the person ate', () => {
    const { decomposition } = held('2 cookies, 80 kcal each', [
      dish({
        n: 'Cookies',
        en: 'chocolate chip cookie',
        amt: '2, 80 kcal each',
        pieces: 2,
        gramsEach: 16,
        grams: 32,
        kcal: 160,
        p: 2,
        c: 22,
        f: 7,
      }),
    ]);
    expect(decomposition.mealItems[0].statedKcal).toBe(160);
  });

  it('does not multiply a per-serving figure by a count of something else', () => {
    const { decomposition } = held('15 potato chips 160 kcal per serving', [
      dish({
        n: 'Potato chips',
        en: 'salted potato chips',
        amt: '15, 160 kcal per serving',
        pieces: 15,
        gramsEach: 1.9,
        grams: 28,
        kcal: 160,
        p: 2,
        c: 15,
        f: 10,
      }),
    ]);
    expect(decomposition.mealItems[0].statedKcal).toBe(160);
  });

  it('locks typed calories when the model is a few calories off', () => {
    const { decomposition } = held(
      '1 bánh mì thịt, 500 kcal',
      [
        dish({
          n: 'Bánh mì thịt',
          en: 'vietnamese pork banh mi sandwich',
          amt: '1, 500 kcal',
          grams: 220,
          kcal: 492,
          p: 20,
          c: 60,
          f: 18,
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].statedKcal).toBe(500);
  });

  it('keeps the bowl and its count for an unaccented "2 to pho bo"', () => {
    const { decomposition } = held(
      '2 to pho bo',
      [
        dish({
          n: 'Phở bò',
          en: 'beef noodle soup',
          how: 'nấu',
          amt: '2 to',
          pieces: 2,
          gramsEach: 600,
          grams: 1200,
          parts: [
            { n: 'bánh phở', en: 'rice noodles', g: 400 },
            { n: 'nước dùng', en: 'beef broth', g: 800 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0]).toMatchObject({
      vesselToken: 'tô',
      dishCount: { count: 2, unitToken: 'tô' },
    });
    expect(decomposition.mealItems[0].vesselSize).toBeUndefined();
  });

  it('keeps two typed bowls when calories are typed beside them, without multiplying', () => {
    const { decomposition } = held(
      '2 tô phở bò, 500 kcal mỗi tô',
      [
        dish({
          n: 'Phở bò',
          en: 'beef noodle soup',
          how: 'nấu',
          amt: '2 tô, 500 kcal mỗi tô',
          pieces: 2,
          gramsEach: 600,
          grams: 1200,
          kcal: 1000,
          parts: [
            { n: 'bánh phở', en: 'rice noodles', g: 400 },
            { n: 'nước dùng', en: 'beef broth', g: 800 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0]).toMatchObject({
      statedKcal: 1000,
      vesselToken: 'tô',
      dishCount: { count: 2, unitToken: 'tô' },
    });
  });
});
