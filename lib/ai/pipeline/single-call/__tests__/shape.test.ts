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
    expect(estimates[0].parts.map((p) => p.grams)).toEqual([330]);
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
          grams: 330,
          kcal: 550,
          p: 22,
          c: 70,
          f: 19,
          parts: [
            { n: 'mì trứng', en: 'stir-fried egg noodles', g: 220 },
            { n: 'thịt bò', en: 'stir-fried beef', g: 80 },
            { n: 'dầu ăn', en: 'vegetable oil', g: 30 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].servedMassG).toBe(300);
    expect(
      estimates[0].parts.map((p) => p.grams).reduce((a, b) => a + b, 0)
    ).toBeCloseTo(300);
    expect(estimates[0].parts.map((p) => p.grams)[0]).toBeCloseTo(200);
    expect(estimates[0].kcal).toBeCloseTo(500);
  });

  it('does not force a typed weight on a dish the model sized far from it', () => {
    const { decomposition, estimates } = held(
      '100g beef hot dog on a white bun',
      [
        dish({
          n: 'Beef hot dog in bun',
          en: 'beef hot dog on a white bun',
          amt: '100g',
          grams: 185,
          kcal: 450,
          parts: [
            { n: 'beef hot dog', en: 'beef frankfurter', g: 100 },
            { n: 'bun', en: 'white hot dog bun', g: 85 },
          ],
        }),
      ]
    );
    expect(decomposition.mealItems[0].servedMassG).toBeUndefined();
    expect(estimates[0]).toMatchObject({
      grams: 185,
      kcal: 450,
      parts: [{ grams: 100 }, { grams: 85 }],
    });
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

  it('gives no soup bowl to a food whose name only contains a soup word', () => {
    const { decomposition } = held(
      'miếng thịt nướng, miến gà, bún chả',
      [
        dish({ n: 'Miếng thịt nướng', en: 'grilled pork', how: 'nướng' }),
        dish({ n: 'Miến gà', en: 'chicken glass noodle soup', how: 'nấu' }),
        dish({
          n: 'Bún chả',
          en: 'grilled pork with rice vermicelli',
          how: 'nướng',
          parts: [
            { n: 'bún', en: 'rice vermicelli', g: 180 },
            { n: 'nước dùng'.normalize('NFD'), en: 'broth', g: 120 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].vesselToken).toBeUndefined();
    expect(decomposition.mealItems[1].vesselToken).toBe('tô');
    expect(decomposition.mealItems[2].vesselToken).toBe('tô');
  });

  it('gives a soup named in the plural its bowl', () => {
    const { decomposition } = held(
      'had instant noodles for lunch, then noodle soups, chicken with broths',
      [
        dish({ n: 'Instant noodles', en: 'instant noodles', how: 'boiled' }),
        dish({ n: 'Noodle soups', en: 'noodle soups', how: 'boiled' }),
        dish({
          n: 'Chicken',
          en: 'chicken',
          how: 'boiled',
          parts: [
            { n: 'chicken', en: 'chicken', g: 120 },
            { n: 'broths', en: 'broths', g: 300 },
          ],
        }),
      ],
      'en'
    );
    expect(decomposition.mealItems.map((item) => item.vesselToken)).toEqual([
      'bowl',
      'bowl',
      'bowl',
    ]);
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
    expect(estimates[0].parts.map((p) => p.grams)).toEqual([100]);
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
    expect(
      short.parts.map((p) => p.grams).reduce((a, b) => a + b, 0)
    ).toBeCloseTo(400);
    const over = poke(360, [240, 120]);
    expect(over.grams).toBeCloseTo(400);
    expect(over.kcal).toBeCloseTo(410 * (400 / 360));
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
      parts: [{ grams: 200 }, { grams: 100 }],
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

  it('keeps a typed dish weight on the dish when the text names one of its parts beside it', () => {
    const { decomposition, estimates } = held(
      'vegetarian ramen bowl with egg 810g, 60g parmesan',
      [
        dish({
          n: 'Vegetarian ramen bowl with egg',
          en: 'vegetarian ramen noodle soup with egg',
          amt: '810g',
          grams: 810,
          kcal: 670,
          p: 28,
          c: 90,
          f: 20,
          parts: [
            { n: 'ramen noodles', en: 'cooked ramen noodles', g: 250 },
            { n: 'broth', en: 'vegetable broth', g: 400 },
            { n: 'egg', en: 'boiled egg', g: 50 },
            { n: 'vegetables', en: 'mixed vegetables', g: 110 },
          ],
        }),
        dish({
          n: 'Parmesan',
          en: 'grated parmesan cheese',
          amt: '60g',
          grams: 60,
          kcal: 240,
          p: 21,
          c: 2,
          f: 16,
        }),
      ]
    );
    const ramen = decomposition.mealItems[0];
    expect(ramen.servedMassG).toBe(810);
    expect(
      ramen.ingredients.every((part) => part.explicitMass === undefined)
    ).toBe(true);
    expect(estimates[0].grams).toBeCloseTo(810);
    expect(estimates[0].kcal).toBeCloseTo(670);
    expect(
      estimates[0].parts.map((p) => p.grams).reduce((a, b) => a + b, 0)
    ).toBeCloseTo(810);
  });

  it('gives no default bowl to a soup the person weighed or counted', () => {
    const soup = (amt: string, text: string) =>
      held(text, [
        dish({
          n: 'Chicken soup',
          en: 'chicken noodle soup',
          how: 'simmered',
          amt,
          grams: 500,
          parts: [
            { n: 'broth', en: 'chicken broth', g: 400 },
            { n: 'chicken', en: 'boiled chicken', g: 100 },
          ],
        }),
      ]).decomposition.mealItems[0].vesselToken;
    expect(soup('500g', '500g chicken soup')).toBeUndefined();
    expect(soup('2 servings', '2 servings chicken soup')).toBeUndefined();
    expect(soup('', 'chicken soup')).toBe('bowl');
  });
});

describe('counted single-food and soup vessels', () => {
  it.each([
    ['2 chén cơm', '2 chén', 2],
    ['1 bát rưỡi cơm', '1 bát rưỡi', 1.5],
  ] as const)('keeps the rice vessel in %s', (text, amt, count) => {
    const { decomposition } = held(
      text,
      [
        dish({
          n: 'Cơm',
          en: 'cooked white rice',
          amt,
          pieces: count,
          grams: count * 120,
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0].vesselToken).toBeDefined();
    expect(decomposition.mealItems[0].ingredients[0].count).toBe(count);
  });
  it('keeps a soup default and carries a bare count', () => {
    const { decomposition } = held(
      '2 canh chua cá',
      [
        dish({
          n: 'Canh chua cá',
          en: 'sour fish soup',
          amt: '2',
          pieces: 2,
          parts: [
            { n: 'cá', en: 'fish', g: 200 },
            { n: 'nước dùng', en: 'broth', g: 600 },
          ],
        }),
      ],
      'vi'
    );
    expect(decomposition.mealItems[0]).toMatchObject({
      vesselToken: 'tô',
      dishCount: { count: 2, unitToken: 'tô' },
    });
  });
  it('rescales every part number with the part grams when typed mass changes', () => {
    const { estimates } = held(
      '300g mì xào bò',
      [
        dish({
          n: 'Mì xào bò',
          en: 'beef noodles',
          amt: '300g',
          grams: 330,
          parts: [
            {
              n: 'mì',
              en: 'noodles',
              g: 220,
              k: 300,
              p: 10,
              c: 50,
              f: 5,
              adj: true,
            },
            { n: 'bò', en: 'beef', g: 110, k: 200, p: 20, c: 0, f: 10 },
          ],
        }),
      ],
      'vi'
    );
    expect(estimates[0].parts[0]).toMatchObject({ adjusted: true });
    expect(estimates[0].parts[0].grams).toBeCloseTo(200);
    expect(estimates[0].parts[0].kcal).toBeCloseTo((300 * 300) / 330);
    expect(estimates[0].parts[0].p).toBeCloseTo((10 * 300) / 330);
    expect(estimates[0].parts[0].c).toBeCloseTo((50 * 300) / 330);
    expect(estimates[0].parts[0].f).toBeCloseTo((5 * 300) / 330);
  });
});
