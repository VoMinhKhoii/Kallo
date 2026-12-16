import { describe, expect, it } from 'vitest';
import {
  computeStreamingMealItem,
  extractMealItemNameOccurrences,
} from '../parsers';

describe('computeStreamingMealItem', () => {
  it('sums ingredient macros with goal adjustment', () => {
    const nutrition = {
      mealItemName: 'Cơm trắng',
      ingredients: [
        {
          ingredientName: 'Gạo tẻ',
          caloriesKcal: { low: 250, mid: 260, high: 270 },
          proteinG: { low: 4, mid: 5, high: 6 },
          carbohydrateG: { low: 55, mid: 57, high: 59 },
          fatG: { low: 0.5, mid: 1, high: 1.5 },
        },
      ],
    };

    const result = computeStreamingMealItem(nutrition, 200, 0, 'cutting', 0.5);

    expect(result.id).toBe('item-1');
    expect(result.name).toBe('Cơm trắng');
    expect(result.quantity).toBe(200);
    expect(result.unit).toBe('g');
    // Cutting: calories use high bound → 260 + 0.5*(270-260) = 265
    expect(result.macros.calories).toBe(265);
    // Cutting: protein uses low bound → 5 + 0.5*(4-5) = 4.5 → rounds to 5
    expect(result.macros.protein).toBe(5);
  });

  it('returns zero macros for maintaining (aggression=0)', () => {
    const nutrition = {
      mealItemName: 'Test',
      ingredients: [
        {
          ingredientName: 'Ing1',
          caloriesKcal: { low: 100, mid: 200, high: 300 },
          proteinG: { low: 5, mid: 10, high: 15 },
          carbohydrateG: { low: 20, mid: 30, high: 40 },
          fatG: { low: 3, mid: 6, high: 9 },
        },
      ],
    };

    const result = computeStreamingMealItem(
      nutrition,
      100,
      0,
      'maintaining',
      0
    );

    // With aggression=0, should use mid values
    expect(result.macros.calories).toBe(200);
    expect(result.macros.protein).toBe(10);
    expect(result.macros.carbs).toBe(30);
    expect(result.macros.fat).toBe(6);
  });

  it('sums across multiple ingredients', () => {
    const nutrition = {
      mealItemName: 'Phở bò',
      ingredients: [
        {
          ingredientName: 'Bún phở',
          caloriesKcal: { low: 200, mid: 200, high: 200 },
          proteinG: { low: 4, mid: 4, high: 4 },
          carbohydrateG: { low: 45, mid: 45, high: 45 },
          fatG: { low: 0.5, mid: 0.5, high: 0.5 },
        },
        {
          ingredientName: 'Thịt bò',
          caloriesKcal: { low: 150, mid: 150, high: 150 },
          proteinG: { low: 20, mid: 20, high: 20 },
          carbohydrateG: { low: 0, mid: 0, high: 0 },
          fatG: { low: 8, mid: 8, high: 8 },
        },
      ],
    };

    const result = computeStreamingMealItem(
      nutrition,
      400,
      1,
      'maintaining',
      0
    );

    expect(result.macros.calories).toBe(350);
    expect(result.macros.protein).toBe(24);
    expect(result.macros.carbs).toBe(45);
    expect(result.macros.fat).toBe(9);
  });
});

describe('extractMealItemNameOccurrences', () => {
  it('emits each duplicate-name occurrence as a distinct event', () => {
    const accumulated =
      '{"mealItems":[' +
      '{"name":"Cơm trắng","ingredients":[{"name":"Gạo tẻ"}]},' +
      '{"name":"Cơm trắng","ingredients":[{"name":"Gạo tẻ"}]}]}';
    const counts = new Map<string, number>();
    const occurrences = extractMealItemNameOccurrences(accumulated, counts);

    expect(occurrences).toEqual([
      { name: 'Cơm trắng', occurrence: 1 },
      { name: 'Cơm trắng', occurrence: 2 },
    ]);
    expect(counts.get('Cơm trắng')).toBe(2);
  });

  it('only emits new occurrences across chunks', () => {
    const counts = new Map<string, number>();
    const chunk1 =
      '{"mealItems":[{"name":"Cơm trắng","ingredients":[{"name":"Gạo tẻ"}]}';
    const first = extractMealItemNameOccurrences(chunk1, counts);
    expect(first).toEqual([{ name: 'Cơm trắng', occurrence: 1 }]);

    const chunk2 = `${chunk1},{"name":"Cơm trắng","ingredients":[`;
    const second = extractMealItemNameOccurrences(chunk2, counts);
    expect(second).toEqual([{ name: 'Cơm trắng', occurrence: 2 }]);
  });
});
