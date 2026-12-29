import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  clampParts,
  singleCallAnswerSchema,
  singleCallPartSchema,
} from '../schema';
import { dish } from './fixtures';

describe('single-call schema', () => {
  const answer = () => ({
    isFood: true,
    mealSlot: null,
    dishes: [
      dish({
        adj: true,
        parts: [
          {
            n: 'chicken',
            en: 'chicken',
            g: -1,
            k: -2,
            p: -3,
            c: -4,
            f: -5,
            adj: true,
          },
        ],
      }),
    ],
  });
  it('accepts negative finite part numbers, then clamps all five fields', () => {
    const parsed = singleCallAnswerSchema.parse(answer());
    expect(parsed.dishes[0].parts[0].g).toBe(-1);
    expect(clampParts(parsed).dishes[0].parts[0]).toEqual({
      n: 'chicken',
      en: 'chicken',
      g: 0,
      k: 0,
      p: 0,
      c: 0,
      f: 0,
      adj: true,
    });
    const grammar = z.toJSONSchema(singleCallPartSchema);
    for (const key of ['g', 'k', 'p', 'c', 'f'])
      expect(grammar.properties?.[key]).not.toHaveProperty('minimum');
  });
  it.each(['g', 'k', 'p', 'c', 'f'] as const)(
    'rejects nonfinite %s while keeping positive numbers',
    (key) => {
      const value = answer();
      for (const invalid of [Infinity, -Infinity, NaN]) {
        value.dishes[0].parts[0][key] = invalid;
        expect(singleCallAnswerSchema.safeParse(value).success).toBe(false);
      }
      value.dishes[0].parts[0][key] = 4;
      expect(
        clampParts(singleCallAnswerSchema.parse(value)).dishes[0].parts[0][key]
      ).toBe(4);
    }
  );
  it('retains nonnegative dish validation and requires every adjustment mark', () => {
    expect(
      singleCallAnswerSchema.safeParse({
        ...answer(),
        dishes: [dish({ kcal: -1 })],
      }).success
    ).toBe(false);
    const value = answer();
    const missing = { ...value.dishes[0] } as Record<string, unknown>;
    delete missing.adj;
    expect(
      singleCallAnswerSchema.safeParse({ ...value, dishes: [missing] }).success
    ).toBe(false);
  });
});
